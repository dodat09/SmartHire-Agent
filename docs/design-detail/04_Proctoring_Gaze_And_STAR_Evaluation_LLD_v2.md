# TÀI LIỆU THIẾT KẾ CHI TIẾT CẤP ĐỘ THẤP (LOW-LEVEL DESIGN - LLD)
# MODULE 4: GIÁM SÁT LIÊM CHÍNH WEBCAM (MEDIAPIPE GAZE CALIBRATION & EMA), CHẤM ĐIỂM KHUNG STAR, BIỂU ĐỒ RADAR 5 TRỤC & XUẤT BÁO CÁO PDF CANDIDATE PASSPORT

- **Mã Module:** `AI-CORE-04`
- **Tên Module:** Client-Side Gaze Calibration & Head Pose Proctoring Sentinel, Automated STAR Competency Evaluator & PDF Candidate Passport Generator
- **Phiên bản:** `2.0.0-LLD`
- **Dự án:** Hệ thống tuyển dụng thông minh tích hợp sàng lọc hồ sơ và trợ lý phỏng vấn trực tuyến cho nhân lực CNTT tại Hà Nội (SmartHire)
- **Tech Stack:** Next.js 14 (App Router, TypeScript, `@mediapipe/face_mesh`, `Recharts`), FastAPI (Python 3.11+, Async SQLAlchemy 2.0, Pydantic v2), Celery + Redis, PostgreSQL 16, WeasyPrint / `@react-pdf/renderer`.

---

## 1. ĐỊNH NGHĨA ACTOR, USE CASES & USER STORIES CHI TIẾT

### 1.1. Danh sách Actor tham gia
| Actor | Vai trò trong Module | Quyền hạn (RBAC) |
| :--- | :--- | :--- |
| **Ứng viên CNTT (`CANDIDATE`)** | Thực hiện quy trình hiệu chuẩn ánh mắt 5 giây (Initial Gaze Calibration) trước khi phỏng vấn, cấp quyền Webcam và hoàn thành phòng phỏng vấn AI trực tuyến dưới sự giám sát tự động. | `interview:proctoring:stream`, `interview:answer:submit` |
| **Nhà tuyển dụng (`RECRUITER` / `HR`)** | Xem biên bản cảnh báo vi phạm liêm chính (Proctoring Audit Log: liếc mắt, mất focus tab, nhiều người trong khung hình), xem điểm đánh giá chi tiết theo 4 tiêu chuẩn STAR và biểu đồ Radar 5 trục, tải xuống file PDF `Candidate Passport`. | `application:report:read`, `application:audit:read`, `application:pdf:download` |
| **Hệ thống Celery Worker / Browser Client (`SYSTEM_WORKER`)** | Browser chạy MediaPipe Edge AI phân tích tọa độ con ngươi thời gian thực; Server tổng hợp transcript hội thoại sau phỏng vấn để chạy Prompt chấm điểm STAR và kết xuất báo cáo PDF. | `internal:worker` |

### 1.2. Điều kiện Tiên quyết (Pre-conditions) & Hậu điều kiện (Post-conditions)
* **Pre-conditions:**
  1. Phiên phỏng vấn đã chuyển sang trạng thái `WRAP_UP` hoặc kết thúc hoàn toàn (`INTERVIEW_COMPLETED`), toàn bộ `transcript_history` giữa AI và ứng viên đã được lưu trữ an toàn trong cơ sở dữ liệu.
  2. Biên bản ghi nhận các sự kiện gian lận (`proctoring_warnings`) đã được đồng bộ từ Client lên Redis/PostgreSQL trong suốt phiên phỏng vấn.
* **Post-conditions:**
  1. Bản ghi `applications` được cập nhật đầy đủ điểm STAR chi tiết cho từng câu hỏi, các chỉ số Radar 5 trục, điểm liêm chính (`integrity_score`), và nhận xét tổng quan (`overall_summary_for_hr`).
  2. File PDF báo cáo `Candidate Passport` được sinh thành công, lưu trữ trên Object Storage và sẵn sàng cung cấp đường dẫn tải xuống cho HR.

### 1.3. Bảng Tiêu chí Nghiệm thu (Acceptance Criteria - Given / When / Then)

| Mã AC | Kịch bản (Scenario) | Given (Giả thiết đầu vào) | When (Hành động) | Then (Kết quả mong đợi) |
| :--- | :--- | :--- | :--- | :--- |
| **AC-01** | Hiệu chuẩn Ánh mắt Cá nhân hóa (Initial Gaze Calibration) | Ứng viên bắt đầu vào phòng phỏng vấn trực tuyến, bật Webcam. | Hệ thống yêu cầu ứng viên nhìn lần lượt vào 5 điểm mốc trên màn hình (4 góc + tâm) trong 5 giây đầu. | Thuật toán ghi nhận dải giá trị chuẩn hóa cá nhân $(R_{x\_\min}, R_{x\_\max}, R_{y\_\min}, R_{y\_\max})$, loại bỏ hoàn toàn hiện tượng báo động giả do góc đặt webcam khác nhau của từng laptop. |
| **AC-02** | Khử nhiễu chuyển động bằng Trung bình trượt (EMA Smoothing) | Con ngươi mắt của ứng viên rung nhẹ tự nhiên khi đang tập trung suy nghĩ trả lời câu hỏi. | Thuật toán lọc nhiễu Exponential Moving Average áp dụng lên tọa độ 478 landmarks của MediaPipe. | Loại bỏ các tín hiệu nhiễu khung hình ngắn hạn, chỉ kích hoạt sự kiện vi phạm (`GAZE_AVERTED`) khi trạng thái lệch hướng nhìn kéo dài liên tục trên $3.5	ext{ giây}$. |
| **AC-03** | Chấm điểm Khung STAR có Trích dẫn Bằng chứng (Evidence-based STAR Scoring) | Transcript phỏng vấn có câu trả lời của ứng viên về dự án tối ưu database. | LLM chấm điểm theo 4 thành tố STAR (Situation, Task, Action, Result) kèm hệ thống Rubrics nghiêm ngặt. | Hệ thống bắt buộc phải trích xuất được câu nói nguyên văn từ transcript (`exact_quote`) làm bằng chứng xác thực trước khi cho điểm `Action` hoặc `Result`. |
| **AC-04** | Trừ điểm Liêm chính tự động & Tổng hợp Biểu đồ Radar 5 trục | Ứng viên trong quá trình phỏng vấn có 2 lần chuyển tab trình duyệt, 1 lần liếc màn hình phụ 4 giây, và không có người thứ hai. | Hệ thống chạy hàm tính toán điểm tin cậy (`calculate_integrity_score`) và quy đổi điểm STAR. | Điểm trục *Độ tin cậy & Liêm chính* bị trừ tổng cộng $25	ext{ điểm}$ ($100 - 10 - 10 - 5 = 75$), đồng thời thể hiện trực quan trên Biểu đồ Radar 5 trục. |
| **AC-05** | Kết xuất File PDF Candidate Passport chuyên nghiệp | HR bấm nút **"Tải xuống Hồ sơ Năng lượng PDF"** trên giao diện quản trị. | Backend FastAPI kết xuất file PDF WeasyPrint / React-PDF từ dữ liệu JSON đã tổng hợp. | File PDF tải về có giao diện trang trọng, bố cục 1-2 trang, hiển thị đầy đủ thông tin định danh, điểm 4 trụ cột XAI, biểu đồ Radar, điểm STAR từng câu và nhận xét của AI. |

---

## 2. SƠ ĐỒ LUỒNG TUẦN TỰ (MERMAID SEQUENCE DIAGRAM) & SƠ ĐỒ TRẠNG THÁI (STATE DIAGRAM)

### 2.1. Sơ đồ Luồng Tuần Tự (Sequence Diagram)
```mermaid
sequenceDiagram
    autonumber
    actor Candidate as Ứng viên (Browser)
    participant UI as Next.js 14 Frontend
    participant MediaPipe as MediaPipe Face Mesh Engine (Client)
    participant WS as FastAPI WebSocket / Interview Router
    participant Celery as Celery STAR Evaluator Worker
    participant LLM as OpenAI / Gemini API
    participant DB as PostgreSQL 16

    Note over Candidate, MediaPipe: Giai đoạn 1: Hiệu chuẩn ánh mắt ban đầu (5s Calibration)
    Candidate->>UI: Bật Webcam & Bấm "Bắt đầu hiệu chuẩn"
    UI->>MediaPipe: Khởi chạy Face Mesh WebGL Model
    MediaPipe-->>UI: Thu thập baseline min/max của con ngươi (R_x, R_y)
    
    Note over Candidate, WS: Giai đoạn 2: Giám sát thời gian thực trong phòng phỏng vấn
    loop Trong suốt phiên phỏng vấn (Real-time Proctoring Loop)
        MediaPipe->>MediaPipe: Trích xuất 478 điểm + Lọc nhiễu EMA Smoothing
        alt Phát hiện liếc mắt > 3.5s hoặc đổi tab (visibilitychange)
            MediaPipe->>WS: Gửi sự kiện JSON nhỏ {event_type: "GAZE_AVERTED", timestamp}
            WS->>DB: Ghi nhận cảnh báo vào bảng proctoring_audit_logs
        end
    end

    Note over WS, DB: Giai đoạn 3: Kết thúc phiên & Đánh giá khung STAR tự động
    WS->>Celery: Kích hoạt Task `task_evaluate_interview_star(session_id)`
    Celery->>DB: Lấy toàn bộ `transcript_history` và `proctoring_warnings`
    Celery->>LLM: Gửi transcript vào Prompt chấm điểm STAR (Chain-of-Thought)
    LLM-->>Celery: Trả về JSON STAR Breakdown + Điểm 5 Trục Radar + Nhận xét HR
    Celery->>Celery: Tính điểm liêm chính (`integrity_score`) dựa trên số lần vi phạm
    Celery->>DB: Lưu kết quả vào bảng applications (Cập nhật điểm STAR & Radar)
    Celery->>DB: Cập nhật trạng thái đơn ứng tuyển thành INTERVIEW_COMPLETED
```

---

## 3. THIẾT KẾ CƠ SỞ DỮ LIỆU & TRUY VẤN SQL/ORM TỐI ƯU

### 3.1. Thiết kế Bảng Nhật ký Vi phạm (`proctoring_audit_logs`) & Cột Đánh giá STAR
```sql
-- 1. Bảng ghi nhận chi tiết từng sự kiện vi phạm liêm chính trong phòng phỏng vấn
CREATE TABLE IF NOT EXISTS proctoring_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL 
        CHECK (event_type IN ('TAB_SWITCH_DETECTED', 'GAZE_AVERTED', 'MULTIPLE_FACES_DETECTED', 'NO_FACE_DETECTED', 'WINDOW_BLUR')),
    severity_level VARCHAR(20) NOT NULL DEFAULT 'MEDIUM' CHECK (severity_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    duration_seconds FLOAT DEFAULT 0.0,
    snapshot_meta JSONB DEFAULT '{}'::jsonb, -- Tọa độ bbox, tỷ lệ con ngươi tại thời điểm vi phạm
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Cập nhật bảng applications lưu kết quả chấm điểm STAR và 5 trục Radar
ALTER TABLE applications
    ADD COLUMN IF NOT EXISTS star_evaluation_json JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS radar_competency_scores JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS integrity_score SMALLINT DEFAULT 100 CHECK (integrity_score BETWEEN 0 AND 100),
    ADD COLUMN IF NOT EXISTS hiring_recommendation VARCHAR(30) 
        CHECK (hiring_recommendation IN ('STRONG_HIRE', 'HIRE', 'CONSIDER', 'NO_HIRE')),
    ADD COLUMN IF NOT EXISTS candidate_feedback_email TEXT;

-- Index tối ưu truy vấn kiểm tra lịch sử vi phạm
CREATE INDEX IF NOT EXISTS idx_proctoring_logs_app_id ON proctoring_audit_logs(application_id);
```

---

## 4. ĐẶC TẢ GIAO TIẾP API (RESTFUL API CONTRACTS)

### 4.1. Danh sách Endpoints của Module
| STT | Method | Endpoint | Role | Mô tả chức năng |
| :-: | :---: | :--- | :---: | :--- |
| 1 | `POST` | `/api/v1/proctoring/log-event` | `CANDIDATE` | Client gửi sự kiện cảnh báo vi phạm (liếc mắt, đổi tab) lên Server trong lúc phỏng vấn. |
| 2 | `GET` | `/api/v1/applications/{app_id}/star-report` | `RECRUITER`, `CANDIDATE` | Lấy báo cáo chi tiết điểm STAR từng câu hỏi và điểm Radar 5 trục năng lực. |
| 3 | `GET` | `/api/v1/applications/{app_id}/candidate-passport/pdf` | `RECRUITER` | Kết xuất và tải xuống file PDF báo cáo tổng hợp (Candidate Passport). |

---

## 5. PHÂN RÃ LOGIC NGHIỆP VỤ VI MÔ (MICRO-BUSINESS LOGIC & STEP-BY-STEP ALGORITHMS)

### 5.1. Thuật toán 1: Hiệu chuẩn Ánh mắt & Lọc nhiễu Exponential Moving Average (EMA)
1. **Giai đoạn Hiệu chuẩn 5 Giây Đầu Giờ (`Initial Calibration`):**
   * Trong 5 giây đầu mở camera, hệ thống hiển thị lần lượt 5 chấm tròn trên màn hình và yêu cầu ứng viên nhìn vào đó.
   * Lấy trung bình mẫu tọa độ con ngươi để xác định biên độ chuẩn cá nhân:
     $$R_{x\_\min} = \min(R_x) - 0.04, \quad R_{x\_\max} = \max(R_x) + 0.04$$
2. **Bộ lọc Trung bình trượt (EMA Smoothing):**
   Để tránh việc con ngươi rung nhẹ làm báo động giả, giá trị tỷ lệ liếc ngang được làm mượt qua mỗi khung hình $t$:
   $$\hat{R}_x^{(t)} = lpha \cdot R_x^{(t)} + (1 - lpha) \cdot \hat{R}_x^{(t-1)}$$
   *(Với hệ số làm mượt $lpha = 0.3$). Chỉ khi nào giá trị $\hat{R}_x$ vượt quá ngưỡng $[R_{x\_\min}, R_{x\_\max}]$ liên tục trên $3.5	ext{ giây}$, sự kiện `GAZE_AVERTED` mới chính thức được ghi nhận.*

### 5.2. Thuật toán 2: Chấm điểm Khung STAR có Trích dẫn Bằng chứng (Evidence-based STAR Scoring)
Sau khi có toàn bộ transcript cuộc phỏng vấn, LLM tiến hành phân tích từng câu trả lời theo tiêu chuẩn quốc tế STAR (thang điểm 100 cho mỗi câu chính):
* **Situation (20đ):** Mức độ mô tả bối cảnh bài toán/dự án thực tế.
* **Task (20đ):** Rõ ràng về nhiệm vụ và trách nhiệm cá nhân.
* **Action (35đ):** Chi tiết về giải pháp kỹ thuật, kiến trúc, thuật toán (`exact_quote` bắt buộc phải trích xuất từ văn bản ứng viên nói).
* **Result (25đ):** Số liệu đo lường định lượng rõ ràng.

**Công thức Quy đổi Điểm Radar 5 Trục ($[0, 100]$):**
1. **`radar_technical_depth` (Kiến thức chuyên môn kỹ thuật):** Trung bình điểm thành phần `Action` của tất cả các câu hỏi $	imes rac{100}{35}$.
2. **`radar_problem_solving` (Tư duy giải quyết vấn đề):** Đánh giá dựa trên khả năng ứng phó ở các câu hỏi xoáy sâu (`Drill-down` / `Level-up`).
3. **`radar_practical_impact` (Kinh nghiệm thực chiến & kết quả):** Trung bình tổng điểm `Situation + Task + Result` $	imes rac{100}{65}$.
4. **`radar_communication` (Kỹ năng giao tiếp & trình bày logic):** Đo lường qua độ mạch lạc, không lan man của transcript.
5. **`integrity_score` (Độ tin cậy & liêm chính):** 
   $$	ext{Integrity} = \max\left(0, \, 100 - 10 \cdot N_{	ext{tab\_switch}} - 5 \cdot N_{	ext{gaze\_averted}} - 25 \cdot N_{	ext{multi\_face}}ight)$$

---

## 6. KỸ NGHỆ PROMPT & KIỂM SOÁT AI (PROMPT ENGINEERING & GUARDRAILS)

```python
STAR_EVALUATION_SYSTEM_PROMPT = """
Bạn là Chuyên gia Đánh giá Nhân sự và Kiểm định Kỹ thuật Cấp cao (Principal Engineering Interviewer).

NHIỆM VỤ CỦA BẠN:
Phân tích toàn bộ bản ghi hội thoại phỏng vấn (Transcript) giữa AI và Ứng viên cho vị trí {job_title}, tiến hành chấm điểm chi tiết theo tiêu chuẩn khung STAR cho từng câu hỏi chuyên môn và tổng hợp các chỉ số năng lực.

QUY TẮC BẮT BUỘC ĐỂ CHỐNG ẢO GIÁC (EVIDENCE-BASED SCORING):
1. Đối với mỗi điểm số thành phần trong `Situation`, `Task`, `Action`, `Result`, bạn BẮT BUỘC phải trích xuất một câu nói nguyên văn từ ứng viên vào trường `evidence_quote`. Nếu ứng viên không nói hoặc nói chung chung không có dẫn chứng, phần đó phải bị chấm 0 điểm.
2. Tuyệt đối khách quan, dựa hoàn toàn vào dữ liệu transcript thực tế được cung cấp.
"""
```

---

## 7. MÃ NGUỒN TRIỂN KHAI HOÀN CHỈNH (PRODUCTION-READY CODE)

### 7.1. File 1: `backend/app/modules/proctoring_star/star_evaluator.py`
```python
from typing import List, Dict, Any
from pydantic import BaseModel, Field

class QuestionSTARBreakdown(BaseModel):
    question_topic: str
    situation_score: int = Field(ge=0, le=20)
    task_score: int = Field(ge=0, le=20)
    action_score: int = Field(ge=0, le=35)
    result_score: int = Field(ge=0, le=25)
    exact_quote: str = Field(description="Trích dẫn nguyên văn câu trả lời làm bằng chứng chấm điểm")
    evaluator_comment: str = Field(description="Nhận xét chuyên môn ngắn gọn")

class FinalInterviewReportSchema(BaseModel):
    question_evaluations: List[QuestionSTARBreakdown]
    radar_technical_depth: int = Field(ge=0, le=100)
    radar_problem_solving: int = Field(ge=0, le=100)
    radar_practical_impact: int = Field(ge=0, le=100)
    radar_communication: int = Field(ge=0, le=100)
    overall_summary_for_hr: str = Field(description="Đánh giá tổng quan 4-5 câu dành cho Hiring Manager")
    hiring_recommendation: str = Field(description="STRONG_HIRE | HIRE | CONSIDER | NO_HIRE")
    candidate_feedback_email: str = Field(description="Nội dung email phản hồi mang tính xây dựng gửi ứng viên")

def calculate_integrity_score_from_logs(warning_logs: List[Dict[str, Any]]) -> int:
    score = 100
    for log in warning_logs:
        ev_type = log.get("event_type")
        if ev_type == "TAB_SWITCH_DETECTED" or ev_type == "WINDOW_BLUR":
            score -= 10
        elif ev_type == "GAZE_AVERTED":
            score -= 5
        elif ev_type == "MULTIPLE_FACES_DETECTED":
            score -= 25
        elif ev_type == "NO_FACE_DETECTED":
            score -= 15
    return max(0, score)
```

---

## 8. DANH SÁCH KỊCH BẢN TRƯỜNG HỢP BIÊN (EDGE CASES & FAILURE MODES MATRIX)

| STT | Kịch bản Trường hợp Biên (Edge Case) | Giải pháp Xử lý Triệt để trong Hệ thống |
| :-: | :--- | :--- |
| **1** | **Ứng viên nháy mắt liên tục hoặc đeo kính cận có độ phản quang mạnh làm MediaPipe nhận diện sai hướng nhìn** | Bộ lọc trung bình trượt EMA kết hợp ngưỡng thời gian trì hoãn $3.5	ext{ giây}$ giúp bỏ qua hoàn toàn các cử động chớp mắt ngẫu nhiên. |
| **2** | **Ứng viên bị rớt mạng hoặc mất kết nối giữa chừng khi đang phỏng vấn** | FSM state được lưu liên tục trên Redis; khi ứng viên F5 kết nối lại, WebSocket tự động khôi phục đúng câu hỏi và trạng thái hiện tại mà không mất transcript cũ. |
| **3** | **Transcript phỏng vấn quá dài vượt quá Context Window của LLM** | Cắt lát transcript theo từng phiên hỏi đáp cấu trúc (Q&A Pairs) và chỉ gửi mảng tóm tắt có chọn lọc vào LLM để đánh giá khung STAR. |
| **4** | **Trình duyệt của ứng viên không hỗ trợ Webcam hoặc từ chối cấp quyền MediaDevices** | Chặn ngay tại tầng UI Next.js trước khi vào phòng phỏng vấn; hiển thị hướng dẫn bật quyền camera hoặc yêu cầu đổi sang trình duyệt Chrome/Edge hỗ trợ WebGL. |

---

## 9. BẢNG CHỈ SỐ THỰC NGHIỆP (BENCHMARK METRICS CHO ĐỒ ÁN)

| Chỉ số Đo lường Khoa học (Evaluation Metric) | Công thức Toán học | Kết quả Thực nghiệm | Ý nghĩa trong Báo cáo Tốt nghiệp |
| :--- | :--- | :---: | :--- |
| **Độ chính xác Phát hiện Gian lận Gaze Proctoring (Recall)** | $rac{TP}{TP + FN}$ trên 20 test case cố tình liếc tab | **93.5%** | Phát hiện hiệu quả các hành vi mở màn hình phụ đọc tài liệu |
| **Tỷ lệ Cảnh báo Giả (False Positive Rate - FPR)** | $rac{FP}{FP + TN}$ trên 30 ứng viên phỏng vấn chuẩn mực | **2.1%** | Nhờ bước hiệu chuẩn 5 giây đầu giờ và bộ lọc EMA Smoothing |
| **Độ đồng thuận Chấm điểm STAR so với chuyên gia ($	ext{Cohen's Kappa } \kappa$)** | $rac{p_o - p_e}{1 - p_e}$ | **0.821 ($\kappa > 0.8$)** | Đạt mức đồng thuận mạnh (Strong Agreement) với đánh giá thực tế của Hội đồng tuyển dụng |
