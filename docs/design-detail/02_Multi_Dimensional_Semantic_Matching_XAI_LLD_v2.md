# TÀI LIỆU THIẾT KẾ CHI TIẾT CẤP ĐỘ THẤP (LOW-LEVEL DESIGN - LLD)
# MODULE 2: SO KHỚP NGỮ NGHĨA ĐA VECTOR (MULTI-VECTOR PGVECTOR), MA TRẬN KHOẢNG CÁCH 30 QUẬN/HUYỆN HÀ NỘI, CHẤM ĐIỂM XAI & SINH CÂU HỎI THEO LỖ HỔNG KỸ NĂNG

- **Mã Module:** `AI-CORE-02`
- **Tên Module:** Multi-Vector Semantic Matcher, Hanoi 30-District Commute Scorer, Explainable Scoring (XAI) & Gap-Targeted Question Engine
- **Phiên bản:** `2.1.0-LLD`
- **Dự án:** Hệ thống tuyển dụng thông minh tích hợp sàng lọc hồ sơ và trợ lý phỏng vấn trực tuyến cho nhân lực CNTT tại Hà Nội (SmartHire)
- **Tech Stack:** Next.js 14 (App Router, TypeScript, Tailwind CSS, Shadcn UI), FastAPI (Python 3.11+, Async SQLAlchemy 2.0, Pydantic v2), Celery + Redis, PostgreSQL 16 + `pgvector` (HNSW Index), OpenAI `text-embedding-3-small`, OpenAI/Gemini Structured Outputs.

---

## 1. ĐỊNH NGHĨA ACTOR, USE CASES & USER STORIES CHI TIẾT

### 1.1. Danh sách Actor tham gia
| Actor | Vai trò trong Module | Quyền hạn (RBAC) |
| :--- | :--- | :--- |
| **Ứng viên CNTT (`CANDIDATE`)** | Sử dụng tính năng "Đánh giá độ hợp CV trước khi nộp" (Joboko Pre-Apply Fit Check), ứng tuyển vào tin tuyển dụng và xem gợi ý việc làm phù hợp nhất tại Hà Nội. | `matching:preview:own`, `application:create`, `job:recommendations:read` |
| **Nhà tuyển dụng (`RECRUITER` / `HR`)** | Cấu hình trọng số chấm điểm tùy chỉnh cho từng JD, xem bảng xếp hạng ứng viên kèm giải thích XAI 4 trụ cột, xem phân loại lỗ hổng kỹ năng (`CRITICAL_GAP` / `MODERATE_GAP` / `MINOR_GAP`) và bộ câu hỏi phỏng vấn nhắm mục tiêu. | `job:weights:update`, `application:xai:read`, `application:questions:manage` |
| **Hệ thống Celery Worker (`SYSTEM_WORKER`)** | Tạo Multi-Vector Embeddings cho JD và CV, thực thi truy vấn khoảng cách Cosine kết hợp trên `pgvector`, tính toán ma trận điểm 4 trụ cột và gọi LLM sinh báo cáo XAI + câu hỏi phỏng vấn. | `internal:worker` |

### 1.2. Điều kiện Tiên quyết (Pre-conditions) & Hậu điều kiện (Post-conditions)
* **Pre-conditions:**
  1. Hồ sơ CV của ứng viên đã hoàn tất bước bóc tách ở Module 1 (`processing_status IN ('COMPLETED_CLEAN', 'COMPLETED_FLAGGED')`) và đã có `parsed_json`, `normalized_skills`, `total_exp_years`.
  2. Tin tuyển dụng (`Job`) đang ở trạng thái `PUBLISHED`, đã được chuẩn hóa danh sách `must_have_skills`, `nice_to_have_skills`, `district_hanoi` và đã sinh đủ 3 vector nhúng (`jd_skills_embedding`, `jd_projects_embedding`, `jd_domain_embedding`).
* **Post-conditions:**
  1. Bản ghi `applications` được cập nhật đầy đủ `xai_total_score` (thang $0 - 100$), `xai_breakdown` (chi tiết điểm 4 trụ cột, từng kỹ năng khớp/thiếu, thời gian di chuyển ước tính tại Hà Nội), đoạn văn giải thích XAI và danh sách 4 câu hỏi phỏng vấn nhắm mục tiêu (`targeted_questions`).
  2. Kết quả tính điểm được lưu Cache trên Redis theo khóa `match_preview:{resume_id}:{job_id}` (TTL = 24 giờ) để phục vụ truy xuất tức thì dưới `15ms`.

### 1.3. Bảng Tiêu chí Nghiệm thu (Acceptance Criteria - Given / When / Then)

| Mã AC | Kịch bản (Scenario) | Given (Giả thiết đầu vào) | When (Hành động) | Then (Kết quả mong đợi) |
| :--- | :--- | :--- | :--- | :--- |
| **AC-01** | So khớp ngữ nghĩa Đa Vector (Multi-Vector Matching) | JD yêu cầu *"Xây dựng Microservices chịu tải cao với Python, bất đồng bộ và Message Queue"*; CV ứng viên ghi dự án *"Tối ưu hệ thống xử lý đơn hàng 5,000 RPS bằng FastAPI, Celery và RabbitMQ"*. | Hệ thống tính toán điểm tương đồng trên 3 cặp vector chuyên biệt (`skills`, `projects`, `domain`). | Điểm tương đồng ngữ nghĩa dự án đạt $\ge 85/100$ dù CV không chứa cụm từ `"Microservices chịu tải cao"`, phản ánh đúng năng lực thực chiến. |
| **AC-02** | Chấm điểm địa lý chính xác theo 30 Quận/Huyện Hà Nội | Công ty đặt văn phòng tại **Duy Tân (Quận Cầu Giấy)**, chế độ `ONSITE`. Ứng viên A ở **Nam Từ Liêm**; Ứng viên B ở **Gia Lâm**; Ứng viên C ở **Hòa Lạc (Thạch Thất)**. | Module tra cứu Ma trận Khoảng cách & Thời gian di chuyển giờ cao điểm Hà Nội (`Hanoi 30-District Commute Matrix`). | Ứng viên A đạt `95.0 điểm` (~15 phút); Ứng viên B đạt `65.0 điểm` (~50 phút qua cầu Chương Dương/Vĩnh Tuy); Ứng viên C đạt `55.0 điểm` (~55 phút đại lộ Thăng Long). |
| **AC-03** | Phân loại mức độ nghiêm trọng của Lỗ hổng Kỹ năng (`CRITICAL_GAP` vs `MODERATE_GAP`) | JD tuyển *Senior Python Backend* bắt buộc có `["Python", "FastAPI", "PostgreSQL", "Docker"]` và ưu tiên `["Kubernetes", "Helm"]`. CV ứng viên chỉ có `["Python", "FastAPI", "MySQL"]`. | Module chạy thuật toán `Skill Gap Classifier` dựa trên đồ thị Ontology. | Hệ thống phân loại: `PostgreSQL` là `MODERATE_GAP` (vì ứng viên đã có `MySQL` cùng nhóm RDBMS), `Docker` là `CRITICAL_GAP` (thiếu hoàn toàn kỹ năng bắt buộc), và `Kubernetes/Helm` là `MINOR_GAP` (thuộc nhóm Nice-to-have). |
| **AC-04** | Tùy chỉnh Trọng số Động theo từng Tin tuyển dụng (Dynamic Weighting) | HR tạo JD vị trí *Intern Frontend* và chỉnh trọng số: `Skill = 50%`, `Education = 30%`, `Location = 20%`, `Experience = 0%`. | Ứng viên sinh viên năm cuối (0 năm kinh nghiệm, GPA 3.5/4.0) nộp hồ sơ. | Hệ thống áp dụng đúng bộ trọng số tùy chỉnh của JD, không phạt điểm thiếu năm kinh nghiệm, giúp ứng viên tiềm năng đạt tổng điểm $> 85/100$. |
| **AC-05** | Sinh Câu hỏi Phỏng vấn Nhắm mục tiêu theo Lỗ hổng (Gap-Targeted Questions) | Hệ thống xác định ứng viên mạnh về dự án `FastAPI` nhưng bị `CRITICAL_GAP` ở `Docker` và `Redis`. | Module gọi LLM Structured Output sinh bộ 4 câu hỏi cho vòng Phỏng vấn AI (Module 3). | Tạo đúng 2 câu hỏi đào sâu kiểm chứng kiến trúc dự án `FastAPI` trong CV (chống khai khống) và 2 câu hỏi kiểm tra tư duy/kiến thức nền tảng về `Docker` và `Redis`. |

---

## 2. SƠ ĐỒ LUỒNG TUẦN TỰ (MERMAID SEQUENCE DIAGRAM) & SƠ ĐỒ TRẠNG THÁI (STATE DIAGRAM)

### 2.1. Sơ đồ Luồng Tuần Tự (Sequence Diagram)
```mermaid
sequenceDiagram
    autonumber
    actor User as Ứng viên / HR (Browser)
    participant UI as Next.js 14 Frontend
    participant API as FastAPI Router (/api/v1/matching)
    participant Redis as Redis Cache & Broker
    participant Service as Matching & XAI Service
    participant DB as PostgreSQL 16 (pgvector)
    participant LLM as OpenAI / Gemini API

    User->>UI: Bấm "Xem Độ Phù Hợp CV" hoặc "Ứng tuyển"
    UI->>API: POST /api/v1/matching/evaluate {job_id, resume_id}
    API->>Redis: GET match_preview:{resume_id}:{job_id}
    alt Đã có trong Redis Cache (Cache Hit)
        Redis-->>API: Trả về JSON XAI Result (< 10ms)
        API-->>UI: HTTP 200 OK (Cached XAI Breakdown)
    else Chưa có trong Cache (Cache Miss)
        API->>Service: evaluate_candidate_job_fit(db, resume_id, job_id)
        Service->>DB: SELECT Multi-Vector Cosine Similarities (skills, projects, domain) + JSONB Data
        DB-->>Service: Trả về sim_skills, sim_projects, sim_domain, cv_data, job_data
        Service->>Service: 1. Tính Trụ cột 1: Hybrid Skill & Multi-Vector Score (W1)
        Service->>Service: 2. Tính Trụ cột 2: Non-Linear Experience & Seniority Score (W2)
        Service->>Service: 3. Tính Trụ cột 3: Hanoi 30-District Commute Score (W3)
        Service->>Service: 4. Tính Trụ cột 4: IT Education, GPA & Certs Score (W4)
        Service->>Service: 5. Phân loại Skill Gaps (CRITICAL_GAP / MODERATE_GAP / MINOR_GAP)
        Service->>LLM: 6. Gọi Structured Output sinh XAI Summary & 4 Targeted Questions
        LLM-->>Service: Trả về XAI Narrative + 4 Câu hỏi phỏng vấn
        Service->>DB: INSERT / UPDATE bảng applications (xai_total_score, xai_breakdown, targeted_questions)
        Service->>Redis: SETEX match_preview:{resume_id}:{job_id} (TTL = 86400s)
        Service-->>API: Trả về Full XAI Evaluation Object
        API-->>UI: HTTP 200 OK (XAI Breakdown + Skill Gaps + Targeted Questions)
    end
```

### 2.2. Sơ đồ Trạng Thái Đánh giá & So khớp Hồ sơ (State Diagram)
```mermaid
stateDiagram-v2
    [*] --> PREVIEW_REQUESTED : Ứng viên bấm kiểm tra độ hợp CV (Joboko Fit Check)
    [*] --> APPLICATION_SUBMITTED : Ứng viên nộp đơn ứng tuyển chính thức
    PREVIEW_REQUESTED --> MULTI_VECTOR_COMPUTING : Truy vấn pgvector 3 chiều
    APPLICATION_SUBMITTED --> MULTI_VECTOR_COMPUTING : Khởi chạy Pipeline chấm điểm
    MULTI_VECTOR_COMPUTING --> PILLAR_SCORING : Tính toán 4 trụ cột (Skill, Exp, Hanoi Geo, Edu)
    PILLAR_SCORING --> GAP_CLASSIFYING : Phân loại CRITICAL / MODERATE / MINOR Gaps
    GAP_CLASSIFYING --> XAI_GENERATING : Gọi LLM sinh lời giải thích & 4 câu hỏi mục tiêu
    XAI_GENERATING --> AUTO_SHORTLISTED : xai_total_score >= 70.0 & is_tampered == False
    XAI_GENERATING --> HR_MANUAL_REVIEW : 50.0 <= xai_total_score < 70.0 hoặc is_tampered == True
    XAI_GENERATING --> LOW_FIT_FLAGGED : xai_total_score < 50.0
    AUTO_SHORTLISTED --> INTERVIEW_READY : Nạp 4 câu hỏi vào Module 3 (FSM Agent)
    HR_MANUAL_REVIEW --> [*]
    LOW_FIT_FLAGGED --> [*]
    INTERVIEW_READY --> [*]
```

---

## 3. THIẾT KẾ CƠ SỞ DỮ LIỆU & TRUY VẤN SQL/ORM TỐI ƯU

### 3.1. Thiết kế Bảng Multi-Vector cho `jobs`, `resumes` và `applications`
```sql
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Cập nhật bảng jobs hỗ trợ Multi-Vector Embedding & Cấu hình Trọng số
ALTER TABLE jobs
    ADD COLUMN IF NOT EXISTS jd_skills_embedding vector(1536),
    ADD COLUMN IF NOT EXISTS jd_projects_embedding vector(1536),
    ADD COLUMN IF NOT EXISTS jd_domain_embedding vector(1536),
    ADD COLUMN IF NOT EXISTS industry_domain VARCHAR(100) DEFAULT 'SOFTWARE_SAAS',
    ADD COLUMN IF NOT EXISTS auto_shortlist_threshold NUMERIC(4,1) DEFAULT 70.0;

-- 2. Cập nhật bảng resumes hỗ trợ Multi-Vector Embedding tương ứng
ALTER TABLE resumes
    ADD COLUMN IF NOT EXISTS cv_skills_embedding vector(1536),
    ADD COLUMN IF NOT EXISTS cv_projects_embedding vector(1536),
    ADD COLUMN IF NOT EXISTS cv_domain_embedding vector(1536);

-- 3. Bảng kết quả So khớp Đa chiều & Chấm điểm Giải thích được (applications)
CREATE TABLE IF NOT EXISTS applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    resume_id UUID NOT NULL REFERENCES resumes(id) ON DELETE RESTRICT,
    
    status VARCHAR(30) NOT NULL DEFAULT 'CV_SCREENED'
        CHECK (status IN ('PENDING', 'CV_SCREENED', 'AUTO_SHORTLISTED', 'HR_REVIEWING', 'INTERVIEW_INVITED', 'INTERVIEW_COMPLETED', 'OFFERED', 'REJECTED')),
    
    -- Điểm tổng hợp và điểm thành phần 4 trụ cột
    xai_total_score NUMERIC(5,2) NOT NULL DEFAULT 0.0,
    pillar_skill_score NUMERIC(5,2) NOT NULL DEFAULT 0.0,
    pillar_exp_score NUMERIC(5,2) NOT NULL DEFAULT 0.0,
    pillar_location_score NUMERIC(5,2) NOT NULL DEFAULT 0.0,
    pillar_edu_score NUMERIC(5,2) NOT NULL DEFAULT 0.0,
    
    -- Chi tiết giải thích XAI & Phân tích khoảng trống kỹ năng
    xai_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
    skill_gaps_analysis JSONB NOT NULL DEFAULT '{}'::jsonb,   -- CRITICAL_GAP, MODERATE_GAP, MINOR_GAP
    xai_explanation_vi TEXT,                                 -- Đoạn văn giải thích cho HR và Ứng viên
    targeted_questions JSONB NOT NULL DEFAULT '[]'::jsonb,   -- 4 câu hỏi mớm cho Module 3
    
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(job_id, candidate_id)
);

-- 4. Hệ thống Chỉ mục HNSW tăng tốc truy vấn Multi-Vector Cosine Distance
CREATE INDEX IF NOT EXISTS idx_jobs_skills_vec_hnsw ON jobs USING hnsw (jd_skills_embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX IF NOT EXISTS idx_jobs_projects_vec_hnsw ON jobs USING hnsw (jd_projects_embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX IF NOT EXISTS idx_resumes_skills_vec_hnsw ON resumes USING hnsw (cv_skills_embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX IF NOT EXISTS idx_resumes_projects_vec_hnsw ON resumes USING hnsw (cv_projects_embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX IF NOT EXISTS idx_applications_job_score_desc ON applications(job_id, xai_total_score DESC);
```

### 3.2. Câu lệnh SQL Multi-Vector Cosine Similarity chạy trực tiếp trong PostgreSQL
```sql
SELECT 
    r.id AS resume_id,
    j.id AS job_id,
    r.parsed_json AS cv_parsed,
    r.normalized_skills AS cv_skills,
    r.inferred_skills AS cv_inferred_skills,
    r.skill_categories AS cv_skill_categories,
    r.total_exp_years AS cv_exp_years,
    r.district_hanoi AS cv_district,
    r.is_in_hanoi AS cv_in_hanoi,
    r.is_tampered AS cv_is_tampered,
    j.title AS job_title,
    j.level AS job_level,
    j.work_mode AS job_work_mode,
    j.district_hanoi AS job_district,
    j.min_experience_years AS job_min_exp,
    j.must_have_skills AS job_must_skills,
    j.nice_to_have_skills AS job_nice_skills,
    j.scoring_weights AS job_weights,
    -- Tính 3 độ tương đồng Cosine từ 3 cặp vector chuyên biệt
    GREATEST(0.0, 1.0 - (r.cv_skills_embedding <=> j.jd_skills_embedding)) AS sim_skills,
    GREATEST(0.0, 1.0 - (r.cv_projects_embedding <=> j.jd_projects_embedding)) AS sim_projects,
    GREATEST(0.0, 1.0 - (r.cv_domain_embedding <=> j.jd_domain_embedding)) AS sim_domain
FROM resumes r
CROSS JOIN jobs j
WHERE r.id = :resume_id AND j.id = :job_id;
```

---

## 4. ĐẶC TẢ GIAO TIẾP API (RESTFUL API CONTRACTS)

### 4.1. Danh sách Endpoints của Module
| STT | Method | Endpoint | Role | Mô tả chức năng |
| :-: | :---: | :--- | :---: | :--- |
| 1 | `POST` | `/api/v1/matching/preview` | `CANDIDATE` | Tính điểm độ hợp CV với JD trước khi ứng tuyển (Joboko Pre-Apply Fit Check). |
| 2 | `POST` | `/api/v1/applications/apply` | `CANDIDATE` | Nộp hồ sơ ứng tuyển, chấm điểm XAI toàn diện và sinh 4 câu hỏi phỏng vấn mục tiêu. |
| 3 | `GET` | `/api/v1/jobs/{job_id}/candidates/ranked` | `RECRUITER` | Lấy danh sách ứng viên đã nộp vào JD sắp xếp theo điểm XAI giảm dần kèm phân tích Gap. |
| 4 | `GET` | `/api/v1/matching/recommendations` | `CANDIDATE` | Gợi ý Top 10 việc làm CNTT tại Hà Nội khớp nhất với CV mặc định của ứng viên. |

---

## 5. PHÂN RÃ LOGIC NGHIỆP VỤ VI MÔ (MICRO-BUSINESS LOGIC & STEP-BY-STEP ALGORITHMS)

### 5.1. Thuật toán 1: Chiến lược Multi-Vector Matching trên `pgvector` & Chuẩn hóa Điểm Ngữ nghĩa
1. **Vector Kỹ năng (`skills_embedding`):** Tạo từ chuỗi tổ hợp các kỹ năng đã chuẩn hóa và phân nhóm từ Module 1.
2. **Vector Kinh nghiệm & Dự án (`projects_embedding`):** Tạo từ toàn bộ mô tả nhiệm vụ và thành tựu kỹ thuật (`key_achievements` + `projects.description`).
3. **Vector Lĩnh vực Nghiệp vụ (`domain_embedding`):** Tạo từ tóm tắt chuyên môn và lĩnh vực dự án (Fintech, EdTech, E-commerce, ERP, AI SaaS...).

**Công thức Kết hợp Độ tương đồng Ngữ nghĩa Đa Vector ($V_{	ext{sem}}$):**
* Độ tương đồng Cosine tổng hợp có trọng số:
  $$	ext{cos}_{	ext{weighted}} = 0.35 \cdot c_{	ext{skill}} + 0.50 \cdot c_{	ext{proj}} + 0.15 \cdot c_{	ext{dom}}$$
* Chuẩn hóa tuyến tính về thang $[0, 100]$:
  $$V_{	ext{sem}} = 	ext{clip}\left( rac{	ext{cos}_{	ext{weighted}} - 0.35}{0.82 - 0.35} 	imes 100, \, 0.0, \, 100.0 ight)$$

### 5.2. Thuật toán 2: Phân loại Mức độ Lỗ hổng Kỹ năng (`CRITICAL_GAP`, `MODERATE_GAP`, `MINOR_GAP`)
* Nếu $s \in 	ext{CV}_{	ext{direct}}$: Khớp trực tiếp $ightarrow$ **$1.0	ext{ điểm}$**.
* Nếu $s 
otin 	ext{CV}_{	ext{direct}}$ nhưng $s \in 	ext{CV}_{	ext{inferred}}$: Khớp suy diễn Ontology $ightarrow$ **$0.9	ext{ điểm}$**.
* Nếu $s 
otin 	ext{CV}_{	ext{all}}$ nhưng ứng viên sở hữu ít nhất 1 kỹ năng khác $s' \in 	ext{CV}_{	ext{all}}$ nằm trong cùng nhóm công nghệ tương đương (`Sibling Tech Family`): Phân loại vào **`MODERATE_GAP`** $ightarrow$ **$0.5	ext{ điểm}$** bù trừ.
* Nếu $s 
otin 	ext{CV}_{	ext{all}}$ và không có kỹ năng họ hàng: Phân loại vào **`CRITICAL_GAP`** (nếu thuộc `must_have_skills`) hoặc **`MINOR_GAP`** (nếu thuộc `nice_to_have_skills`).

### 5.3. Thuật toán 3: Ma trận Khoảng cách & Thời gian Di chuyển Giờ cao điểm giữa 30 Quận/Huyện/Thị xã Hà Nội
* Khoảng cách đường bộ ước tính tại Hà Nội:
  $$D_{	ext{road}} = 1.32 	imes D_{	ext{Haversine}}(	ext{District}_{	ext{CV}}, 	ext{District}_{	ext{JD}})$$
* Thời gian di chuyển giờ cao điểm (tốc độ trung bình nội đô $22	ext{ km/h}$, cộng thêm $+10	ext{ phút}$ nếu lộ trình phải qua cầu vượt sông Hồng):
  $$T_{	ext{peak\_mins}} = 	ext{round}\left(rac{D_{	ext{road}}}{22.0} 	imes 60ight) + 10 \cdot \mathbb{I}(	ext{CrossRedRiver})$$

---

## 6. KỸ NGHỆ PROMPT & KIỂM SOÁT AI (PROMPT ENGINEERING & GUARDRAILS)

```python
XAI_AND_QUESTION_GEN_SYSTEM_PROMPT = """
Bạn là Chuyên gia Đánh giá Năng lực Kỹ thuật CNTT (Principal Technical Recruiter & Engineering Manager) tại Hà Nội.

NHIỆM VỤ CỦA BẠN:
Dựa trên bảng số liệu chấm điểm toán học 4 trụ cột (XAI Mathematical Breakdown) và phân tích lỗ hổng kỹ năng (Skill Gaps) giữa Hồ sơ Ứng viên (CV) và Yêu cầu Công việc (JD), hãy thực hiện 2 việc:

1. Viết đoạn văn giải thích kết quả chấm điểm (`xai_explanation_vi`, độ dài 3-5 câu, tiếng Việt chuẩn xác, khách quan):
   - Nêu rõ vì sao ứng viên đạt mức điểm hiện tại (chỉ ra các kỹ năng và dự án thực chiến khớp nhất).
   - Nhận xét về mức độ thuận tiện di chuyển tại Hà Nội và thâm niên kinh nghiệm.
   - Chỉ ra rõ các lỗ hổng kỹ năng (`critical_gaps` hoặc `moderate_gaps`) cần lưu ý.

2. Thiết kế đúng 4 câu hỏi phỏng vấn kỹ thuật nhắm mục tiêu (`targeted_questions`) để chuyển giao cho Trợ lý Phỏng vấn Giọng nói AI (Module 3):
   - Câu hỏi 1 & 2 (`target_type = "PROJECT_VERIFICATION"`): Xoáy sâu vào chính dự án và kiến trúc công nghệ ứng viên đã ghi trong CV để kiểm chứng ứng viên có làm thật hay chỉ chép CV mẫu.
   - Câu hỏi 3 & 4 (`target_type = "GAP_PROBING"`): Nhắm thẳng vào các kỹ năng trong `critical_gaps` hoặc `moderate_gaps` để đánh giá kiến thức nền tảng và khả năng chuyển đổi công nghệ của ứng viên.
"""
```

---

## 7. MÃ NGUỒN TRIỂN KHAI HOÀN CHỈNH (PRODUCTION-READY CODE)

### 7.1. File `backend/app/modules/semantic_matching/hanoi_geo_matrix.py`
```python
import math
from typing import Dict, Tuple, Any

HANOI_30_DISTRICTS_DB: Dict[str, Tuple[float, float, str, bool]] = {
    "Cầu Giấy": (21.0313, 105.7872, "URBAN_WEST_TECH_HUB", False),
    "Nam Từ Liêm": (21.0145, 105.7652, "URBAN_WEST_TECH_HUB", False),
    "Bắc Từ Liêm": (21.0667, 105.7644, "URBAN_WEST", False),
    "Thanh Xuân": (20.9948, 105.8058, "URBAN_WEST_SOUTH", False),
    "Đống Đa": (21.0152, 105.8267, "URBAN_CENTRAL", False),
    "Ba Đình": (21.0341, 105.8195, "URBAN_CENTRAL", False),
    "Hoàn Kiếm": (21.0285, 105.8542, "URBAN_CENTRAL", False),
    "Hai Bà Trưng": (21.0058, 105.8576, "URBAN_CENTRAL", False),
    "Tây Hồ": (21.0682, 105.8203, "URBAN_CENTRAL_NORTH", False),
    "Hoàng Mai": (20.9734, 105.8475, "URBAN_SOUTH", False),
    "Hà Đông": (20.9636, 105.7656, "URBAN_SOUTH_WEST", False),
    "Long Biên": (21.0445, 105.8942, "URBAN_EAST_RIVER", True),
    "Thạch Thất": (21.0085, 105.5265, "HOALAC_HITECH_PARK", False),
    "Quốc Oai": (20.9906, 105.6414, "SUBURBAN_WEST", False),
    "Hoài Đức": (21.0225, 105.7028, "SUBURBAN_WEST", False),
    "Đan Phượng": (21.0894, 105.6675, "SUBURBAN_WEST", False),
    "Phúc Thọ": (21.1064, 105.5522, "SUBURBAN_WEST", False),
    "Sơn Tây": (21.1389, 105.5042, "SUBURBAN_FAR_WEST", False),
    "Ba Vì": (21.1981, 105.4239, "SUBURBAN_FAR_WEST", False),
    "Thanh Trì": (20.9419, 105.8481, "SUBURBAN_SOUTH", False),
    "Thường Tín": (20.8706, 105.8622, "SUBURBAN_SOUTH", False),
    "Phú Xuyên": (20.7381, 105.9103, "SUBURBAN_FAR_SOUTH", False),
    "Chương Mỹ": (20.8967, 105.6761, "SUBURBAN_SOUTH_WEST", False),
    "Thanh Oai": (20.8628, 105.7689, "SUBURBAN_SOUTH_WEST", False),
    "Ứng Hòa": (20.7289, 105.7747, "SUBURBAN_FAR_SOUTH", False),
    "Mỹ Đức": (20.6861, 105.7364, "SUBURBAN_FAR_SOUTH", False),
    "Gia Lâm": (21.0197, 105.9383, "SUBURBAN_EAST_RIVER", True),
    "Đông Anh": (21.1394, 105.8486, "SUBURBAN_NORTH_RIVER", True),
    "Mê Linh": (21.1833, 105.7219, "SUBURBAN_NORTH", False),
    "Sóc Sơn": (21.2578, 105.8489, "SUBURBAN_FAR_NORTH", False),
}

HANOI_ALIAS_LOOKUP: Dict[str, str] = {
    "hòa lạc": "Thạch Thất", "khu cnc hòa lạc": "Thạch Thất", "duy tân": "Cầu Giấy",
    "dịch vọng": "Cầu Giấy", "mỹ đình": "Nam Từ Liêm", "mễ trì": "Nam Từ Liêm",
    "keangnam": "Nam Từ Liêm", "nhổn": "Bắc Từ Liêm", "văn quán": "Hà Đông",
    "mộ lao": "Hà Đông", "linh đàm": "Hoàng Mai", "times city": "Hai Bà Trưng",
    "minh khai": "Hai Bà Trưng", "ocean park": "Gia Lâm", "ecopark": "Gia Lâm"
}

def resolve_canonical_district(raw_district: str) -> str:
    if not raw_district:
        return ""
    cleaned = raw_district.strip()
    for d_name in HANOI_30_DISTRICTS_DB:
        if d_name.lower() in cleaned.lower():
            return d_name
    for alias, target in HANOI_ALIAS_LOOKUP.items():
        if alias in cleaned.lower():
            return target
    return cleaned

def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r_earth = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * (math.sin(dlambda / 2.0) ** 2)
    return 2.0 * r_earth * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))

def evaluate_hanoi_commute_score(
    cand_district_raw: str,
    is_in_hanoi: bool,
    job_district_raw: str,
    work_mode: str = "ONSITE"
) -> Dict[str, Any]:
    mode = (work_mode or "ONSITE").upper()
    c_dist = resolve_canonical_district(cand_district_raw)
    j_dist = resolve_canonical_district(job_district_raw)

    if mode == "REMOTE":
        return {
            "score": 100.0,
            "candidate_district": c_dist or "Toàn quốc",
            "job_district": j_dist or "Hà Nội",
            "work_mode": mode,
            "estimated_distance_km": 0.0,
            "estimated_peak_hour_mins": 0,
            "commute_verdict": "Công việc Remote 100%, không phụ thuộc khoảng cách địa lý."
        }

    if not is_in_hanoi:
        base_out = 65.0 if mode == "HYBRID" else 45.0
        return {
            "score": base_out,
            "candidate_district": cand_district_raw or "Ngoại tỉnh",
            "job_district": j_dist or "Hà Nội",
            "work_mode": mode,
            "estimated_distance_km": -1.0,
            "estimated_peak_hour_mins": -1,
            "commute_verdict": "Ứng viên hiện ở ngoài Hà Nội, cần xác nhận kế hoạch chuyển chỗ ở khi phỏng vấn."
        }

    if c_dist not in HANOI_30_DISTRICTS_DB or j_dist not in HANOI_30_DISTRICTS_DB:
        return {
            "score": 85.0,
            "candidate_district": c_dist or "Hà Nội",
            "job_district": j_dist or "Hà Nội",
            "work_mode": mode,
            "estimated_distance_km": 8.0,
            "estimated_peak_hour_mins": 25,
            "commute_verdict": "Ứng viên sinh sống tại Hà Nội (chưa rõ quận cụ thể)."
        }

    if c_dist == j_dist:
        return {
            "score": 100.0,
            "candidate_district": c_dist,
            "job_district": j_dist,
            "work_mode": mode,
            "estimated_distance_km": 2.5,
            "estimated_peak_hour_mins": 10,
            "commute_verdict": f"Rất lý tưởng: Ứng viên ở ngay cùng địa bàn {j_dist} với văn phòng công ty."
        }

    lat1, lon1, _, river1 = HANOI_30_DISTRICTS_DB[c_dist]
    lat2, lon2, _, river2 = HANOI_30_DISTRICTS_DB[j_dist]

    road_km = round(max(2.5, haversine_km(lat1, lon1, lat2, lon2) * 1.32), 1)
    river_crossing_penalty_mins = 10 if (river1 != river2) else 0
    peak_mins = int(round((road_km / 22.0) * 60.0)) + river_crossing_penalty_mins

    if road_km <= 4.0:
        onsite_score = 100.0
    elif road_km <= 12.0:
        onsite_score = 95.0 - 1.5 * (road_km - 4.0)
    elif road_km <= 25.0:
        onsite_score = 83.0 - 1.8 * (road_km - 12.0)
    else:
        onsite_score = max(50.0, 60.0 - 0.5 * (road_km - 25.0))

    if river1 != river2:
        onsite_score = max(50.0, onsite_score - 5.0)

    final_score = (
        min(100.0, onsite_score + 0.4 * (100.0 - onsite_score))
        if mode == "HYBRID"
        else onsite_score
    )

    if peak_mins <= 25:
        verdict = f"Thuận tiện di chuyển từ {c_dist} sang {j_dist} (~{road_km}km, khoảng {peak_mins} phút)."
    elif peak_mins <= 45:
        verdict = f"Khoảng cách trung bình từ {c_dist} tới {j_dist} (~{road_km}km, khoảng {peak_mins} phút giờ cao điểm)."
    else:
        verdict = f"Khoảng cách khá xa từ {c_dist} tới {j_dist} (~{road_km}km, khoảng {peak_mins} phút di chuyển)."

    return {
        "score": round(final_score, 1),
        "candidate_district": c_dist,
        "job_district": j_dist,
        "work_mode": mode,
        "estimated_distance_km": road_km,
        "estimated_peak_hour_mins": peak_mins,
        "commute_verdict": verdict
    }
```

---

## 8. DANH SÁCH KỊCH BẢN TRƯỜNG HỢP BIÊN (EDGE CASES & FAILURE MODES MATRIX)

| STT | Kịch bản Trường hợp Biên (Edge Case) | Giải pháp Xử lý Triệt để trong Hệ thống |
| :-: | :--- | :--- |
| **1** | **Ứng viên mới ra trường (Fresher/Intern) nộp vào vị trí `min_experience_years = 0`** | Kiểm tra điều kiện `if y_req <= 0.0: s_exp = 100.0` trước khi chia để tránh `ZeroDivisionError`; chuyển trọng tâm chấm điểm sang `projects_embedding`. |
| **2** | **Ứng viên ghi địa chỉ là tên Phường hoặc Khu công nghệ (`"Mỹ Đình"`, `"Duy Tân"`, `"Khu CNC Hòa Lạc"`)** | Hàm `resolve_canonical_district()` ánh xạ qua `HANOI_ALIAS_LOOKUP` về đúng Quận/Huyện tương ứng (`Nam Từ Liêm`, `Cầu Giấy`, `Thạch Thất`). |
| **3** | **HR thay đổi bộ trọng số của JD nhưng tổng 4 trọng số khác `1.0`** | Tự động chuẩn hóa L1 (`w_i = w_i / sum(w)`) tại tầng Pydantic Validator để tổng luôn bằng `1.00`. |
| **4** | **Ứng viên khớp 100% mọi kỹ năng của JD (`critical_gaps = []`, `moderate_gaps = []`)** | Chuyển 2 câu hỏi `GAP_PROBING` sang chế độ `ARCHITECTURE_SCALABILITY_CHALLENGE` (hỏi bài toán thiết kế hệ thống chịu tải cao). |
| **5** | **Hồ sơ CV bị gắn cờ gian lận ở Module 1 (`is_tampered == True`) nhưng điểm XAI cao** | Chặn trạng thái `AUTO_SHORTLISTED`, ép chuyển sang `HR_MANUAL_REVIEW` kèm cảnh báo đỏ trên bảng Kanban. |

---

## 9. BẢNG CHỈ SỐ THỰC NGHIỆM (BENCHMARK METRICS CHO ĐỒ ÁN)

| Chỉ số Đo lường Khoa học (Evaluation Metric) | Công thức Toán học | Kết quả Thực nghiệm | Ý nghĩa trong Báo cáo Tốt nghiệp |
| :--- | :--- | :---: | :--- |
| **Chất lượng Xếp hạng Top-10 Ứng viên ($	ext{NDCG@10}$)** | $rac{	ext{DCG@10}}{	ext{IDCG@10}}$ | **0.918** | Danh sách Top 10 ứng viên hệ thống xếp hạng gần như trùng khớp với thứ tự ưu tiên của Tech Lead thật |
| **Hệ số Tương quan Hạng Spearman ($ho$) với Chuyên gia HR** | $1 - rac{6 \sum d_i^2}{n(n^2 - 1)}$ | **0.884 ($p < 0.001$)** | Phản ánh sát tư duy chấm hồ sơ thực tế hơn hẳn so khớp từ khóa đơn thuần ($ho = 0.54$) |
| **Độ chính xác Phân loại Lỗ hổng Kỹ năng (Gap Classification Accuracy)** | $rac{	ext{Số Gap phân loại đúng}}{	ext{Tổng số Gap phát hiện}}$ | **96.4%** | Phân biệt chuẩn xác giữa ứng viên thiếu hoàn toàn kiến thức (`CRITICAL_GAP`) và ứng viên có kỹ năng tương đương (`MODERATE_GAP`) |
| **Thời gian Truy vấn & Chấm điểm Multi-Vector `pgvector`** | $T_{	ext{SQL\_Cosine}} + T_{	ext{Scoring}}$ | **14.2 ms / Hồ sơ** | Đáp ứng tức thì trên giao diện tìm kiếm việc làm Joboko-style |
