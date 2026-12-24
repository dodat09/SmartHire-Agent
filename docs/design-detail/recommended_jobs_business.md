# TÀI LIỆU PHÂN TÍCH NGHIỆP VỤ & KIẾN TRÚC GIẢI PHÁP
## Tính năng: Công việc phù hợp (Recommended Jobs) — Nền tảng Tuyển dụng Thông minh SmartHire

- **Vai trò biên soạn:** Senior Business Analyst & Solution Architect
- **Phạm vi tài liệu:** Đặc tả nghiệp vụ, luồng dữ liệu AI Agent, mô hình đối sánh & tính điểm, ràng buộc kỹ thuật và phương án tích hợp trước triển khai.
- **Đối chiếu hệ thống hiện tại:** Khai thác trực tiếp trên nền tảng dữ liệu [resume.py](file:///d:/Do%20An/backend/app/models/resume.py), [job.py](file:///d:/Do%20An/backend/app/models/job.py), [matching_service.py](file:///d:/Do%20An/backend/app/services/matching_service.py), [job_search_service.py](file:///d:/Do%20An/backend/app/services/job_search_service.py) và giao diện [CandidateJobBoard.tsx](file:///d:/Do%20An/frontend/src/components/CandidateJobBoard.tsx).

---

## 1. Tóm tắt Tính năng

Tính năng **"Công việc phù hợp" (Recommended Jobs)** là công cụ đề xuất việc làm cá nhân hóa theo thời gian thực dành cho ứng viên đã đăng nhập tại tab `/jobs?tab=recommended`. Thay vì để ứng viên phải tự nhập từ khóa và dò từng bộ lọc thủ công, hệ thống sử dụng **AI Agent** để phân tích ngữ nghĩa toàn diện hồ sơ/CV chính của ứng viên, kết hợp đối sánh đa chiều với kho tin tuyển dụng đang hoạt động và xếp hạng theo mức độ tương quan tổng hợp (`Match Score 0–100%`) kèm giải thích minh bạch (Explainable AI — XAI).

### Đối chiếu nhanh Hiện trạng SmartHire & Khoảng trống cần hoàn thiện
- **Đã có sẵn:** Cấu trúc `Resume` lưu `parsed_json`, `normalized_skills`, `total_exp_years`, `is_primary`, `is_tampered` và 3 vector (`cv_skills_embedding`, `cv_projects_embedding`, `cv_domain_embedding`); bảng `Job` lưu đủ yêu cầu và 3 vector tương ứng; bộ chấm điểm 4 trụ cột trong `matching_service.py`; route `/jobs?tab=recommended` đã được bảo vệ bằng đăng nhập (`AuthRequiredModal`).
- **Khoảng trống cần xử lý khi triển khai:** Hiện tab `recommended` mới gọi `GET /api/v1/jobs/search` với 1 vector đơn (`cv_skills_embedding` ↔ `jd_skills_embedding`), chưa lọc tin hết hạn `deadline`, chưa tính đủ 7 tiêu chí đối sánh ở quy mô danh sách hàng loạt và chưa có cơ chế phản hồi người dùng (`Feedback Loop`) để tinh chỉnh gợi ý.

---

## 2. Mục tiêu Nghiệp vụ

### 2.1. Giá trị mang lại cho Ứng viên
- **Giảm thời gian tìm việc (Time-to-Discovery):** Loại bỏ thao tác lọc lặp đi lặp lại; hiển thị ngay các vị trí khớp thực chất với năng lực, kinh nghiệm và vị trí địa lý.
- **Tăng tính chính xác & minh bạch (Trust & XAI):** Hiển thị rõ *tỷ lệ phù hợp* và *những kỹ năng khớp nổi bật*, giúp ứng viên tự tin bấm ứng tuyển hoặc biết mình còn thiếu kỹ năng gì để bổ sung CV.
- **Khám phá cơ hội mở rộng:** Nhờ đối sánh ngữ nghĩa (Semantic Matching) và kỹ năng họ hàng (Sibling Skills, ví dụ PostgreSQL ↔ MySQL, FastAPI ↔ Django), ứng viên không bỏ lỡ các job phù hợp dù từ khóa viết hơi khác nhau.

### 2.2. Giá trị mang lại cho Nền tảng & Nhà tuyển dụng
- **Tăng tỷ lệ chuyển đổi ứng tuyển (Application Conversion Rate):** Đẩy đúng ứng viên có tỷ lệ tương thích cao tới tin đăng, nâng chất lượng hồ sơ đầu vào cho Nhà tuyển dụng và giảm tỷ lệ hồ sơ rác.
- **Tăng mức độ gắn kết & giữ chân người dùng (Retention / Stickiness):** Tạo lý do để ứng viên quay lại cập nhật CV chính và kiểm tra việc làm đề xuất mới mỗi ngày.
- **Tối ưu hiệu quả hệ sinh thái AI:** Dữ liệu tương tác từ tab đề xuất là nguồn tín hiệu thực tế để tinh chỉnh mô hình matching và chuẩn hóa thị trường tuyển dụng.

### 2.3. Chỉ số Đo lường Thành công (KPIs Đề xuất)
| Chỉ số (Metric) | Ý nghĩa nghiệp vụ | Mục tiêu tham chiếu |
| :--- | :--- | :--- |
| **CTR trên tab Đề xuất** | Tỷ lệ ứng viên bấm xem chi tiết JD từ danh sách gợi ý | >= 25% phiên truy cập tab |
| **Apply-through Rate** | Tỷ lệ ứng viên bấm *Ứng tuyển* từ các job trong top 10 gợi ý | Cao hơn >= 1.5x so với tìm kiếm thường |
| **Negative Feedback Rate** | Tỷ lệ ứng viên bấm *"Không quan tâm"* / *"Không phù hợp"* ở top 5 | < 10% |
| **P95 Latency** | Thời gian từ khi chọn tab đến khi hiển thị kết quả trên UI | < 800 ms |

---

## 3. Luồng Nghiệp vụ Chi tiết

### 3.1. Sơ đồ Tổng quan Luồng Xử lý (End-to-End Flow)

```mermaid
flowchart TD
    A["Ứng viên chọn tab Công việc phù hợp"] --> B{"Đã đăng nhập?"}
    B -- "Chưa" --> C["Mở AuthRequiredModal yêu cầu đăng nhập"]
    C -->|"Đăng nhập xong"| D["Truy xuất CV chính / CV mới nhất của ứng viên"]
    B -- "Rồi" --> D
    D --> E{"CV hợp lệ & có dữ liệu?"}
    E -- "Không có CV" --> F["Hiển thị Empty State: Gợi ý Tải lên / Tạo CV + Fallback việc làm phổ biến"]
    E -- "CV thiếu thông tin / gian lận" --> G["Cảnh báo hoàn thiện CV hoặc xử lý ngoại lệ"]
    E -- "Có hồ sơ chuẩn hóa" --> H["Nạp JSON thực thể CV + Multi-Vector Embeddings"]
    H --> I["Giai đoạn 1: Hard Filter việc làm hợp lệ + Vector ANN Top-K Retrieval"]
    I --> J{"Tìm thấy ứng viên job?"}
    J -- "Không" --> K["Nới lỏng tiêu chí mềm / Thông báo mở rộng hồ sơ"]
    J -- "Có" --> L["Giai đoạn 2: AI Re-ranking theo 7 tiêu chí & Trọng số"]
    L --> M["Loại bỏ tin dưới ngưỡng tối thiểu + Trừ tin user đã ẩn/bỏ qua"]
    M --> N["Sắp xếp giảm dần theo Fit Score + Chuẩn bị XAI Highlights"]
    N --> O["Hiển thị danh sách Job Card + Thu thập Feedback"]
```

### 3.2. Mô tả Chi tiết Từng Bước & Vai trò AI Agent

#### Bước 1: Kích hoạt (Trigger & Auth Guard)
- Người dùng chọn mục **"Việc làm phù hợp"** trên Navbar (`/jobs?tab=recommended`) hoặc chuyển tab tương ứng trên bảng việc làm.
- Hệ thống kiểm tra phiên xác thực (JWT Access Token). Nếu chưa đăng nhập, chặn truy cập dữ liệu cá nhân và mở `AuthRequiredModal`; ngay khi đăng nhập thành công sẽ tự động chuyển tiếp vào luồng gợi ý.

#### Bước 2: Thu thập Dữ liệu Ứng viên (Candidate Profile Retrieval)
- Hệ thống truy vấn theo thứ tự ưu tiên để chọn **1 hồ sơ đại diện tốt nhất**:
  1. `Resume` có `is_primary = True` và `is_deleted = False` và `is_tampered = False`.
  2. Nếu chưa đánh dấu CV chính: lấy `Resume` tải lên gần nhất hợp lệ, hoặc bản `CVBuilderDocument` mới nhất đã xuất bản.
  3. Bổ sung thông tin định hướng từ hồ sơ ứng viên (`CandidateProfile`: quận cư trú tại Hà Nội, chức danh mục tiêu `headline_title`, trạng thái tìm việc).
- Loại trừ dữ liệu danh sách công ty ứng viên đã chặn (`blocked_company_ids`) nếu người dùng thiết lập quyền riêng tư.

#### Bước 3: Phân tích CV (AI Agent — Tiền xử lý & Bất đồng bộ)
> **Lưu ý kiến trúc quan trọng:** Để đảm bảo tốc độ dưới 1 giây khi bấm tab, quá trình AI Parsing & Embedding **không chạy lúc mở tab**, mà được thực thi **ngay tại thời điểm ứng viên tải CV lên / lưu CV mới** (Asynchronous Worker) và lưu sẵn vào DB (`parsed_json`, `normalized_skills`, embeddings). Khi bấm tab, hệ thống chỉ đọc kết quả đã chuẩn hóa (hoặc kích hoạt phân tích bổ sung nếu hồ sơ cũ chưa có embedding).

**8 nhóm thực thể AI Agent (NLP/LLM Structured Extraction) bắt buộc chiết xuất và chuẩn hóa:**
1. **Kỹ năng (Skills):** Tách biệt **Kỹ năng cứng** (ngôn ngữ lập trình, framework, CSDL, Cloud/DevOps, công cụ) và **Kỹ năng mềm** (giao tiếp, làm việc nhóm, giải quyết vấn đề, thuyết trình). Chuẩn hóa đồng nghĩa về từ điển chuẩn (VD: `React.js`/`ReactJS` → `React`, `Postgres` → `PostgreSQL`).
2. **Kinh nghiệm làm việc (Work Experience):** Tên vị trí (`title`), tên công ty (`company`), khoảng thời gian (`start_date`, `end_date` để suy ra số tháng/năm thực tế tránh cộng trùng các công việc song song), mô tả trách nhiệm, **thành tựu định lượng** (metrics như *giảm 30% latency*, *xử lý 10k req/s*).
3. **Học vấn (Education):** Trình độ bằng cấp (Cao đẳng, Đại học, Thạc sĩ, Tiến sĩ), chuyên ngành (CNTT, Khoa học Dữ liệu, Hệ thống Thông tin...), tên trường, năm tốt nghiệp / trạng thái đang học.
4. **Chứng chỉ (Certifications):** Các chứng chỉ chuyên môn uy tín (AWS SAA, CKA, TOEIC/IELTS, ISTQB, PMP, Scrum Master...).
5. **Ngành nghề (Industry/Domain):** Lĩnh vực ứng viên từng làm hoặc định hướng (Fintech, E-commerce, EdTech, Outsourcing, AI/Data, Telecom, Banking...).
6. **Cấp bậc (Seniority Level):** Phân loại chuẩn vào hệ quy chiếu hệ thống (`INTERN`, `FRESHER`, `JUNIOR`, `MIDDLE`, `SENIOR`, `LEAD`, `MANAGER`) dựa trên tổng số năm kinh nghiệm + phạm vi trách nhiệm trong mô tả công việc (VD: *lead team 5 người*, *thiết kế kiến trúc*...).
7. **Từ khóa chuyên môn (Domain Keywords):** Thuật ngữ đặc thù theo nghiệp vụ & kiến trúc (VD: *Microservices, Event-Driven, RAG, Vector Search, High Concurrency, CI/CD, Payment Gateway*).
8. **Ngôn ngữ (Languages):** Tiếng Việt, Tiếng Anh (kèm mức độ đọc hiểu/giao tiếp hoặc chứng chỉ), Tiếng Nhật (N3/N2/N1)...

#### Bước 4: Thu thập & Lọc Việc làm Hợp lệ (Job Pool & Hard Eligibility Filtering)
Hệ thống truy vấn kho tin tuyển dụng (`jobs` JOIN `companies`) và áp dụng bộ lọc hợp lệ bắt buộc trước khi chấm điểm:
- **Trạng thái tin:** Chỉ lấy `status = 'PUBLISHED'`.
- **Hạn nộp hồ sơ (`deadline`):** Loại bỏ mọi tin có ngày hết hạn nhỏ hơn ngày hiện tại (`deadline < current_date`). *(Chuẩn hóa định dạng ngày sang cột `deadline_at DATE/TIMESTAMP` thay vì chuỗi tự do để SQL lọc bằng index chính xác).*
- **Chỉ tiêu & Trạng thái chiến dịch:** Loại bỏ tin đã đủ chỉ tiêu đóng sớm (`PAUSED`, `CLOSED`, `EXPIRED`).
- **Bộ lọc loại trừ cá nhân hóa:** Loại trừ các job ứng viên **đã ứng tuyển** (tùy cấu hình có thể ẩn hoặc gắn nhãn *"Đã ứng tuyển"*), job thuộc công ty nằm trong danh sách chặn của ứng viên, và job ứng viên đã bấm *"Không quan tâm"*.

#### Bước 5: Đối sánh CV và Việc làm (AI Agent — Hybrid Two-Stage Pipeline)
- **Giai đoạn 1 — Candidate Retrieval (Rút gọn tập ứng viên):** Sử dụng **Vector ANN Search** (`pgvector` HNSW trên `jd_skills_embedding` + `jd_projects_embedding`) kết hợp lọc sơ bộ (Hard Filter nếu ứng viên chọn lọc thêm trên UI) để rút nhanh từ hàng trăm nghìn job xuống **Top 50–100 job tiềm năng nhất** trong < 50ms.
- **Giai đoạn 2 — Multi-Criteria Re-ranking (Chấm điểm 7 tiêu chí):** AI Agent / Scoring Engine chạy đối sánh chi tiết 7 tiêu chí (chi tiết ở Mục 4) cho Top 50–100 job để tính `Total_Match_Score` chuẩn hóa `0–100%` và trích xuất danh sách kỹ năng khớp nổi bật (`matched_skills`) cùng lý do gợi ý ngắn gọn.

#### Bước 6: Xếp hạng và Hiển thị Kết quả
- Sắp xếp danh sách công việc theo `Total_Match_Score` **giảm dần**.
- **Quy tắc phân định khi bằng điểm (Tie-breaking):** Ưu tiên tin đăng mới hơn (`created_at DESC`) → công ty đã xác thực (`is_verified = True`) → hạn nộp gần nhưng còn hợp lệ.
- **Thông tin bắt buộc trên mỗi Job Card & Chi tiết:**
  - Tiêu đề công việc (`title`)
  - Tên công ty (`company_name`, badge xác thực)
  - Địa điểm làm việc (`district_hanoi` + `work_mode`: `ONSITE` / `HYBRID` / `REMOTE`)
  - Các kỹ năng nổi bật phù hợp (`matched_skills` tô sáng khác màu so với kỹ năng còn thiếu)
  - Hạn nộp hồ sơ (`deadline`)
  - Điểm phù hợp (`match_percentage%`) + 1 dòng giải thích XAI ngắn + nút hành động phản hồi (*Lưu*, *Ứng tuyển*, *Không quan tâm*).

---

## 4. Các Tiêu chí Đối sánh và Cơ chế Tính điểm

### 4.1. Định nghĩa 7 Tiêu chí Tương quan và Phù hợp

| STT | Tiêu chí | Trọng số cơ sở | Cách thức AI Agent đánh giá & tính điểm thành phần (`0 – 100`) |
| :---: | :--- | :---: | :--- |
| **1** | **Kỹ năng (Skills)** | **30%** | So khớp kỹ năng cứng trong CV (và mô tả kinh nghiệm thực tế) với `must_have_skills` (trọng số `1.0`/kỹ năng) và `nice_to_have_skills` (trọng số `0.35`/kỹ năng). Có cơ chế nhận diện **đồng nghĩa** (100% điểm) và **họ hàng công nghệ gần** (*Sibling Skills*, cộng một phần điểm ~`35–40%` như `matching_service.py`), cộng thưởng nhỏ cho kỹ năng mềm khớp yêu cầu. |
| **2** | **Từ khóa & Ngữ nghĩa (Semantic & Keywords)** | **20%** | Tính Cosine Similarity đa vector giữa CV và JD: `0.50 * sim(skills) + 0.35 * sim(projects/experience ↔ description/requirements) + 0.15 * sim(domain)`, kết hợp điểm khớp từ khóa chuyên môn BM25/TSVector để bắt đúng ngữ cảnh bài toán (VD: *Fintech high-throughput*, *LLM RAG*). |
| **3** | **Kinh nghiệm (Experience)** | **20%** | Đối chiếu `total_exp_years` và **số năm kinh nghiệm ở vị trí/stack liên quan** với `min_experience_years` của JD. Đủ/vượt yêu cầu đạt `90–100`; thiếu nhẹ (đạt 70–99%) giảm mượt theo tỷ lệ thay vì đánh rớt đột ngột; thiếu nặng (< 40%) giới hạn điểm thành phần. |
| **4** | **Cấp bậc (Seniority Level)** | **10%** | So sánh cấp bậc ứng viên (`INTERN` → `LEAD`/`MANAGER`) với `job.level` theo khoảng cách bậc thang (`0` bậc = `100`, lệch `1` bậc liền kề = `70–80`, lệch `>= 2` bậc giảm mạnh xuống `20–40`). |
| **5** | **Ngành nghề (Industry/Category)** | **8%** | Khớp `category` & lĩnh vực hoạt động của công ty (`Fintech`, `Banking`, `AI`, `E-commerce`...) với kinh nghiệm ngành nghề đã làm của ứng viên (`100` nếu trùng khớp trực tiếp, `65` nếu ngành gần, `40` nếu khác ngành nhưng cùng tech stack). |
| **6** | **Địa điểm (Location & Work Mode)** | **7%** | Nếu `work_mode == 'REMOTE'`: mặc định `100`. Nếu `ONSITE` hoặc `HYBRID`: tính điểm theo khoảng cách di chuyển giữa quận của ứng viên và quận làm việc (`evaluate_hanoi_commute_score`); cộng hệ số bù `40%` khoảng cách thiếu nếu là `HYBRID`. Nếu ứng viên chưa khai báo quận ưu tiên: trung lập `75–80`. |
| **7** | **Học vấn (Education)** | **5%** | Kiểm tra mức độ đáp ứng `education_level` (Đại học/Cao đẳng/Không yêu cầu) và mức độ liên quan của chuyên ngành (CNTT/Toán-Tin/Kỹ thuật phần mềm đạt cao nhất) kèm điểm cộng cho chứng chỉ chuyên môn liên quan trực tiếp (AWS, CKA, ISTQB...). |

> **Lưu ý về Trọng số Động (Adaptive Weights):** Nếu tin tuyển dụng có cấu hình `job.scoring_weights` hợp lệ từ Nhà tuyển dụng (hoặc người dùng là Sinh viên thực tập `INTERN` chưa có nhiều kinh nghiệm), hệ thống tự động chuẩn hóa tổng trọng số về `1.0` và điều chỉnh tỷ trọng (VD: với `INTERN`/`FRESHER`, giảm trọng số Kinh nghiệm và tăng trọng số Kỹ năng nền tảng & Học vấn).

### 4.2. Công thức Tổng hợp & Cơ chế Chống Sai sót (Guardrails)

$$\text{Raw\_Score} = \sum_{i=1}^{7} w_i \cdot S_i \quad \left(\text{với } \sum_{i=1}^{7} w_i = 1.0,\; S_i \in [0, 100]\right)$$

Để ngăn chặn **False Positives** (ứng viên điểm ngữ nghĩa/địa điểm cao nhưng hoàn toàn sai nghề), áp dụng 2 luật kiểm soát hậu kỳ:
1. **Core Skill Gate (Cổng kỹ năng cốt lõi):** Nếu job có `must_have_skills` và ứng viên đạt **0% trùng khớp kể cả đồng nghĩa/sibling** (tức là `S_skill` quá thấp < `30`), tổng điểm bị áp trần tối đa `<= 45%` (không thể lọt vào nhóm *"Phù hợp cao"*).
2. **Minimum Display Threshold (Ngưỡng hiển thị):** Mặc định chỉ đưa vào tab *"Công việc phù hợp"* các công việc đạt `Total_Match_Score >= 50%` (trừ trường hợp fallback khi kết quả quá ít — xem Mục 6).

---

## 5. Các Yếu tố Kỹ thuật và Ràng buộc Cần lưu ý

### 5.1. Ngăn xếp Công nghệ AI/ML cho Từng Bước
| Bước trong Luồng | Thành phần AI/ML | Công nghệ / Mô hình Đề xuất |
| :--- | :--- | :--- |
| **Phân tích & Trích xuất CV** | Document Parsing + NLP/LLM Structured Extraction | `PyMuPDF`/`pdfplumber` (đọc bố cục đa cột) + LLM Structured JSON Schema (Gemini / OpenAI) ép kiểu Pydantic + Từ điển Skill Ontology (chuẩn hóa tên công nghệ). |
| **Biểu diễn Ngữ nghĩa** | Bi-Encoder Dense Embeddings | Mô hình Embedding đa ngôn ngữ (`gemini-embedding-001` 768 chiều hoặc `text-embedding-3-small`) tạo Multi-Vector (`skills`, `projects`, `domain`). |
| **Truy hồi Nhanh (Stage 1)** | Semantic Search + Hybrid FTS | `PostgreSQL + pgvector` (HNSW Index với `vector_cosine_ops`) kết hợp `GIN tsvector` cho từ khóa kỹ thuật chính xác (RRF). |
| **Xếp hạng & Đề xuất (Stage 2)** | Two-Stage Re-ranker & Recommendation System | Giai đoạn đầu: Rule-based Weighted Scoring + Cross-Encoder/Cosine. Giai đoạn trưởng thành: Learning-to-Rank (`LightGBM`/`XGBoost` kết hợp Collaborative Filtering từ lịch sử Apply/Save). |
| **Giải thích Kết quả (XAI)** | Rule-based Template + LLM Async Summary | Template deterministic ghép từ `matched_skills` + `commute_km` cho tốc độ tức thì ở màn danh sách; chỉ gọi LLM XAI khi ứng viên bấm xem phân tích sâu hoặc ứng tuyển. |

### 5.2. Hiệu năng (Performance — SLA < 1–2 giây)
- **Không chạy LLM đồng bộ trên màn danh sách:** Tuyệt đối không gọi LLM để parse CV hay chấm điểm cho từng job mỗi lần người dùng bấm tab (vì 20 job × 1.5s = 30s). Toàn bộ CV parsing & embeddings phải được **pre-compute** khi tạo/cập nhật CV hoặc Job.
- **Chiến lược Caching (Redis):** Cache danh sách kết quả đã xếp hạng theo khóa `rec:jobs:{candidate_id}:{cv_updated_hash}:{filter_hash}` với TTL ngắn (5–15 phút). Tự động **Invalidate Cache** khi ứng viên đổi CV chính, chỉnh sửa CV, hoặc lưu/ẩn một công việc.
- **Database Indexing:** Tạo B-Tree Composite Index cho `(status, deadline_at, district_hanoi, level)`, GIN Index cho `must_have_skills` (JSONB), và **HNSW Index** trên `pgvector` cho các cột embedding để truy vấn `LIMIT 100` đạt < 30ms.

### 5.3. Độ chính xác (Giảm False Positives & False Negatives)
- **Giảm False Positives (Gợi ý sai nghề):** Áp dụng *Core Skill Gate*, kiểm tra chéo tên chức danh (`Backend` không bị lẫn với `Tester` dù cùng ghi `Python` trong mô tả công ty), và kiểm tra lệch cấp bậc quá 2 bậc (không gợi ý `INTERN` vào vị trí `LEAD`/`MANAGER`).
- **Giảm False Negatives (Bỏ sót job phù hợp):** Dùng Skill Synonym Dictionary (`Node.js` = `NodeJS`, `Golang` = `Go`), cơ chế *Sibling Skills* (`Spring Boot` ↔ `Java`, `Next.js` ↔ `React`), và Multi-Vector `cv_projects_embedding` để phát hiện kinh nghiệm thực tế ngay cả khi ứng viên quên liệt kê kỹ năng đó ở mục "Skills".

### 5.4. Bảo mật & Quyền riêng tư (GDPR, KVKK, Nghị định 13/2023/NĐ-CP)
- **Kiểm soát truy cập Zero-Trust:** Mọi API đề xuất đều bắt buộc xác thực JWT (`CANDIDATE`), chỉ truy xuất CV thuộc sở hữu `current_user.id`. Không bao giờ trả về dữ liệu CV của người khác hay dữ liệu demo fallback khi chưa đăng nhập.
- **Ẩn danh PII trước khi gọi AI bên thứ ba (PII Masking):** Trước khi đẩy `raw_text` CV lên LLM API bên ngoài để trích xuất kỹ năng/kinh nghiệm, sử dụng Regex/NER loại bỏ hoặc thay thế số CCCD, số điện thoại, địa chỉ nhà riêng, email cá nhân bằng token giả (`[PHONE]`, `[EMAIL]`).
- **Quyền kiểm soát của chủ thể dữ liệu (Consent & Right to Erasure):** Tôn trọng cờ `allow_recruiter_search`, hỗ trợ xóa mềm/xóa vĩnh viễn (`is_deleted` + xóa vector embedding & cache Redis) và ghi nhận Consent Log rõ ràng khi người dùng kích hoạt phân tích CV bằng AI.

### 5.5. Khả năng Mở rộng (Scalability — Hàng triệu CV & Hàng ngàn req/s)
- **Tách luồng Đọc/Ghi (CQRS nhẹ & Async Workers):** Upload CV, tính embedding và cập nhật vector index đẩy qua Hàng đợi (`Celery + Redis` hoặc `Kafka`) để API upload trả về ngay lập tức và worker scale ngang độc lập theo tải GPU/API LLM.
- **Phân tầng Vector Index:** Khi số lượng tin tuyển dụng vượt ngưỡng > 500.000 tin hoạt động đồng thời, có thể tách Vector Search ra **Read Replicas** chuyên biệt của PostgreSQL (`pgvector` HNSW với `ef_search` tối ưu) hoặc Vector DB phân tán (Qdrant / Milvus) phân vùng (`partition`) theo `status = 'PUBLISHED'` và ngành nghề.
- **Pre-warming cho User tích cực:** Có thể chạy batch job ban đêm tính trước Top 50 job đề xuất cho các ứng viên đang bật *"Đang tìm việc"* (`is_job_searching = True`).

### 5.6. Nguồn Dữ liệu & Đặc tả API Contracts
- **Nguồn dữ liệu CV:**
  - `GET /api/v1/candidate/resumes/for-apply` hoặc truy vấn nội bộ bảng `resumes` (lọc `candidate_id = :uid AND is_deleted = FALSE`, ưu tiên `is_primary DESC, created_at DESC`) và `cv_builder_documents`.
- **Nguồn dữ liệu Việc làm & Tương tác:**
  - Bảng `jobs` + `companies` (`status = 'PUBLISHED'`, `deadline` còn hạn), đối chiếu `applications` (job đã nộp) và `saved_jobs` (job đã lưu) + `recommendation_feedback` (job đã ẩn).
- **API Đề xuất Mới / Nâng cấp (Đề xuất):**
  - `GET /api/v1/jobs/recommended`: Hỗ trợ đầy đủ các bộ lọc UI hiện có (`keyword`, `districts_hanoi`, `levels`, `work_modes`, `min_salary_million`... kèm `page`, `page_size`) để người dùng vừa xem gợi ý vừa lọc thêm ngay trên tab. Trả về: `items[]` (gồm `match_percentage`, `matched_skills[]`, `match_reason`, `deadline`, thông tin job/company) và `meta` (`source_cv_id`, `cv_title`, `fallback_mode`).
  - `POST /api/v1/recommendations/feedback`: Nhận `{ job_id, feedback_type: "THUMBS_UP" | "DISMISS", reason?: "WRONG_LEVEL" | "WRONG_SKILL" | "SALARY_LOW" | "FAR_LOCATION" | "OTHER" }`.

### 5.7. Cơ chế Thu thập Phản hồi Người dùng (Continuous Feedback Loop)
1. **Tín hiệu Tường minh (Explicit Feedback):**
   - Trên mỗi Job Card ở tab *"Công việc phù hợp"*, bổ sung nút nhẹ nhàng **"Không quan tâm"** (kèm chọn nhanh lý do: *Sai kỹ năng*, *Không đúng cấp bậc*, *Lương chưa phù hợp*, *Quá xa*) và nút đánh giá **"Hữu ích?"**.
   - **Tác động tức thì:** Ẩn ngay job đó khỏi feed của ứng viên và lưu vào bảng `recommendation_feedback`. Nếu ứng viên chọn *"Quá xa"* 2 lần liên tiếp, tạm giảm ưu tiên tin `ONSITE` ở quận đó.
2. **Tín hiệu Ngầm định (Implicit Feedback):**
   - Ghi nhận sự kiện click xem chi tiết JD, thời gian đọc JD (`dwell_time > 20s`), hành động **Lưu việc (`SavedJob`)**, và **Ứng tuyển (`Application`)**.
   - Định kỳ sử dụng tập cặp `(CV, Job, Outcome)` này để hiệu chỉnh trọng số `w_1..w_7` hoặc huấn luyện mô hình Learning-to-Rank ở Giai đoạn 3.

### 5.8. Khả năng Tích hợp UI/UX & Nguyên tắc Clean Code (SOLID, DRY)
- **Tích hợp mượt mà vào UI hiện có:** Không làm rối giao diện split-view hiện tại của `CandidateJobBoard.tsx`; chỉ bổ sung thanh sub-tab hoặc đồng bộ URL `/jobs?tab=recommended` sẵn có từ `Navbar`, hiển thị **Banner CV nguồn** nhỏ ở đầu danh sách (VD: *"Đang gợi ý dựa trên CV chính: CV Kỹ sư Python & AI — [Đổi CV]"*), Badge `% Phù hợp` + pill kỹ năng khớp màu xanh ngọc trên từng thẻ.
- **Áp dụng Clean Code / SOLID / DRY khi thiết kế Backend:**
  - **SRP (Single Responsibility Principle):** Tách rõ `CandidateProfileResolver` (chọn CV nguồn), `JobEligibilityFilter` (lọc hạn nộp/trạng thái/đã ẩn), `RecommendationRetriever` (Stage 1 pgvector), `MatchScoringEngine` (Stage 2 chấm 7 tiêu chí) và `RecommendationOrchestrator` (điều phối & cache).
  - **OCP (Open/Closed Principle) & Strategy Pattern:** Mỗi tiêu chí đối sánh cài đặt chung một Protocol `ScoringCriterion` (`evaluate(cv, job) -> CriterionResult`); muốn thêm tiêu chí mới (ví dụ *Phù hợp dải lương mong muốn*) chỉ cần thêm class mới mà không sửa lõi Orchestrator.
  - **DIP (Dependency Inversion Principle):** Orchestrator phụ thuộc vào abstraction (`VectorRetriever`, `CacheStore`, `FeedbackRepository`), dễ viết unit test giả lập (mock) không cần chạm DB/LLM thật.
  - **DRY (Don't Repeat Yourself):** Tái sử dụng chung hàm chuẩn hóa kỹ năng (`extract_all_cv_skills`, `find_tech_family`), tính khoảng cách Hà Nội (`evaluate_hanoi_commute_score`) từ `matching_service.py` và bộ lọc cơ bản từ `job_search_service.py`, tuyệt đối không copy-paste lại logic chấm điểm hay truy vấn job.

---

## 6. Các Trường hợp Ngoại lệ và Đề xuất Xử lý

| # | Trường hợp Ngoại lệ (Edge Case) | Dấu hiệu nhận biết | Cách hệ thống xử lý chuẩn |
| :- | :--- | :--- | :--- |
| **1** | **Ứng viên chưa có CV hoặc CV trống / thiếu thông tin** | Không có `Resume`/`CVBuilderDocument` hợp lệ, hoặc `normalized_skills` rỗng & mô tả < 50 ký tự. | Không trả danh sách rỗng trắng tinh. Hiển thị card nhắc nhở **Hoàn thiện hoặc Tải lên CV** + cho phép chọn lọc nhanh theo vai trò mong muốn; bên dưới fallback hiển thị các tin tuyển dụng mới/phổ biến kèm nhãn *"Đề xuất phổ biến (chưa có dữ liệu CV)"*. |
| **2** | **CV định dạng không hỗ trợ hoặc file lỗi / Scan ảnh không OCR** | Không phải `.pdf`/`.docx`, file hỏng, mật khẩu bảo vệ, hoặc trích xuất được `raw_text` rỗng. | Phát hiện ngay ở bước Upload CV (`Module 1`), trả thông báo lỗi rõ ràng hướng dẫn xuất PDF chuẩn text hoặc dùng **Trình tạo CV trực tuyến**; nếu lỡ tồn tại bản ghi rỗng trong DB thì bỏ qua bản ghi lỗi đó để lùi về CV hợp lệ kế tiếp hoặc xử lý như Case 1. |
| **3** | **CV bị gắn cờ gian lận (`is_tampered = True`)** | Hệ thống Sentinel phát hiện chữ trắng ẩn từ khóa hoặc Prompt Injection trong PDF. | **Không sử dụng** CV gian lận đó làm nguồn tính gợi ý (tránh bị hack từ khóa đẩy điểm ảo lên 100%). Lùi về CV sạch khác nếu có, hoặc thông báo yêu cầu tải lên CV hợp lệ không chứa nội dung ẩn. |
| **4** | **Không tìm thấy bất kỳ công việc nào phù hợp** | Tổng số tin đạt ngưỡng `>= 50%` bằng `0` (thường do thị trường chưa có tin đúng stack/quận tại thời điểm đó). | Tự động kích hoạt **Relaxation Strategy (Nới lỏng có kiểm soát)**: (1) Hạ ngưỡng điểm tối thiểu xuống `30%`, (2) Mở rộng sang *Sibling Skills* & các quận lân cận / `HYBRID`, (3) Gắn rõ nhãn *"Gợi ý mở rộng tương đồng"* + nút chuyển về *"Xem tất cả việc làm"* để ứng viên không bị cụt luồng. |
| **5** | **CV quá chung chung hoặc quá chuyên biệt (ít kết quả)** | CV viết quá chung (chỉ ghi *"biết tin học văn phòng, lập trình"*) hoặc stack quá hẹp (VD: *COBOL, Fortran*) dẫn tới chỉ ra 1–2 tin hoặc điểm rất thấp. | Với CV chung chung: đề xuất ứng viên bổ sung kỹ năng cụ thể để tăng độ chính xác; kết hợp `cv_domain_embedding` & `headline_title`. Với CV quá chuyên biệt: tận dụng **Vector Semantic Similarity** tìm các job cùng bài toán nền tảng (VD: *Mainframe / Core Banking / Backend Java*) và hiển thị dưới 5 kết quả chất lượng cao thay vì nhồi tin rác. |
| **6** | **Tin tuyển dụng (JD) thiếu thông tin hoặc mô tả mơ hồ** | `must_have_skills` rỗng, `min_experience_years = 0`, hoặc `deadline` sai định dạng chuỗi không parse được. | Nếu `must_have_skills` rỗng: tự động suy diễn kỹ năng từ `description`/`requirements` lúc đăng tin (hoặc fallback sang trọng số `Semantic + Title`). Với `deadline`: chuẩn hóa lưu thêm `deadline_at` kiểu `DATE`; nếu tin cũ thiếu `deadline_at`, coi là còn hạn theo `created_at + 30 ngày` để không làm rơi hoặc giữ nhầm tin hết hạn quá lâu. |
| **7** | **Người dùng chọn thêm bộ lọc UI trên tab Đề xuất xung đột với hồ sơ** | VD: CV ghi 0 năm kinh nghiệm (`FRESHER`), nhưng trên thanh lọc của tab Đề xuất ứng viên chọn `SENIOR` + `Trên 30 triệu`. | **Ưu tiên tuyệt đối bộ lọc chủ động của người dùng** như một Hard Filter trên tập kết quả, sau đó mới xếp hạng các job thỏa mãn bộ lọc theo độ phù hợp giảm dần với CV (giúp người dùng vẫn chủ động khám phá phân khúc mục tiêu). |

---

## 7. Đề xuất Cải tiến và Lộ trình Phát triển

### Giai đoạn 1: Nền tảng Chuẩn hóa & Tích hợp Tức thì (Quick Win — 1–2 tuần)
- **Chuẩn hóa dữ liệu đầu vào:** Thêm cột `deadline_at` (`DATE`) trên bảng `jobs` để lọc tin hết hạn chính xác bằng SQL; đảm bảo cả `Resume` lẫn `CVBuilderDocument` đều tự động sinh đủ 3 vector embeddings & `parsed_json` khi lưu.
- **API `GET /api/v1/jobs/recommended` (Rule + Multi-Vector Two-Stage):** Kết hợp HNSW Vector Retrieval (Stage 1) + bộ chấm điểm 7 tiêu chí tái sử dụng từ `matching_service.py` (Stage 2) + Redis Cache theo `(user_id, cv_id)`.
- **Cập nhật UI `/jobs?tab=recommended`:** Hiển thị Banner *"Gợi ý dựa trên CV: ..."*, cho phép **chuyển đổi nhanh giữa các CV** nếu ứng viên có nhiều CV (VD: CV Backend Java vs CV Fullstack), hiển thị Badge `% Phù hợp`, `matched_skills` tô sáng và `deadline`.

### Giai đoạn 2: Vòng lặp Phản hồi & Cá nhân hóa Hành vi (3–4 tuần)
- Bổ sung bảng `recommendation_feedback` & `job_interaction_events` (click, save, dismiss + lý do).
- Thêm nút **"Không quan tâm"** trên thẻ việc làm ở tab Đề xuất và áp dụng lọc trừ ngay lập tức.
- Tự động điều chỉnh hồ sơ sở thích ngầm (Implicit Preferences: dải lương hay xem, quận hay click, `work_mode` ưa thích) làm tín hiệu cộng thêm bên cạnh nội dung tĩnh của CV.

### Giai đoạn 3: Mô hình Xếp hạng Học máy & AI Agent Chủ động (Dài hạn)
- Huấn luyện mô hình **Learning-to-Rank (LightGBM Ranker)** dựa trên dữ liệu lịch sử `(Match Features + Implicit Signals + HR Shortlist Outcome)` để tối ưu xác suất không chỉ *ứng viên bấm nộp*, mà còn *HR mời phỏng vấn*.
- **Collaborative Filtering ("Ứng viên tương đồng cũng quan tâm"):** Kết hợp tín hiệu hành vi của nhóm ứng viên có hồ sơ tương tự để giải quyết bài toán CV ít chữ.
- **Proactive Job Alerts (Thông báo việc làm phù hợp realtime):** Khi có tin mới đăng đạt `Match Score >= 80%` với CV chính của ứng viên đang bật *"Tìm việc"*, AI Agent tự động đẩy thông báo qua chuông `Notifications` / Email kèm tóm tắt lý do phù hợp.
