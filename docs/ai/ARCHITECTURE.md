# Architecture Map

## Tổng quan
- **Kiểu kiến trúc:** Modular Monolith (FastAPI Async Backend) kết hợp Celery Background Worker + Redis.
- **Thành phần chính:**
  - `FastAPI Web Application`: Cung cấp RESTful API và WebSockets (`/ws/v1/interview/...`).
  - `AI Engine & Pipeline` (`backend/app/ai/`): Adapters (OpenAI/Gemini), Extractors (PyMuPDF/pdfplumber/docx), Parsers, Hybrid Matcher, Socratic Interview Copilot.
  - `Database Layer`: PostgreSQL 16 tích hợp `pgvector` lưu trữ dữ liệu quan hệ và vector embeddings (1536d).
  - `Async Worker & Cache`: Celery Worker thực hiện bóc tách CV nặng và Redis 7 lưu trữ FSM Interview State.

## Luồng request chính
1. **Entry point:** `backend/app/main.py` → `backend/app/api/v1/api.py` → Các sub-routers (`health.py`, `resumes.py`, `jobs.py`, `interview.py`).
2. **Business logic:** `backend/app/services/` điều phối luồng nghiệp vụ.
3. **AI Pipeline:** `backend/app/ai/` thực hiện trích xuất, chuẩn hóa, tính toán vector và suy luận LLM.
4. **Data access:** `backend/app/core/database.py` (SQLAlchemy 2.0 AsyncSession) → `backend/app/models/`.
5. **Response/Schema:** Pydantic v2 schemas (`backend/app/schemas/`).

## Module và trách nhiệm
| Module / Thư mục | Trách nhiệm | Điểm vào quan trọng |
|---|---|---|
| `backend/app/main.py` | Khởi tạo FastAPI app, middleware CORS, include router v1 | [main.py](file:///d:/Do%20An/backend/app/main.py) |
| `backend/app/api/v1/` | Tiếp nhận và điều hướng HTTP/WebSocket requests | [api.py](file:///d:/Do%20An/backend/app/api/v1/api.py) |
| `backend/app/core/` | Cấu hình hệ thống Settings, kết nối DB engine bất đồng bộ | [config.py](file:///d:/Do%20An/backend/app/core/config.py), [database.py](file:///d:/Do%20An/backend/app/core/database.py) |
| `backend/app/schemas/` | Định nghĩa hợp đồng dữ liệu Pydantic v2 (DTOs) | [resume.py](file:///d:/Do%20An/backend/app/schemas/resume.py), [job.py](file:///d:/Do%20An/backend/app/schemas/job.py), [matching.py](file:///d:/Do%20An/backend/app/schemas/matching.py), [interview.py](file:///d:/Do%20An/backend/app/schemas/interview.py) |
| `backend/app/ai/` | *(Đang triển khai)* Adapters, Extractors, Parsers, Matching, STAR Evaluator | `backend/app/ai/` |

## Luồng dữ liệu / sự kiện
- **Upload & Parsing CV:** File PDF/DOCX → `CVExtractor` → `AntiTamperSentinel` → `LLM CVParser` → `CandidateProfileSchema` → `EmbeddingGenerator` → Lưu vào `resumes` (PostgreSQL + pgvector).
- **Sàng lọc & Khớp JD:** `CandidateProfile` + `JobRequirement` → `HardFilter` (Hà Nội, YOE, Must-have) → `Vector Cosine Match` → `MatchResultSchema` (XAI Breakdown & Missing Skills).
- **Phỏng vấn trực tuyến thích ứng:** Web Audio stream → `Groq Whisper STT` → `Socratic FSM Agent` (Redis) → `Edge-TTS` → Trả lời hoàn tất → `STAR Rubric Evaluator`.

## Cách kiểm tra sơ đồ này
- File được dùng làm bằng chứng: `backend/app/main.py`, `backend/app/core/`, `docs/design-detail/`, `requirements.txt`.
- Ngày xác minh: 2026-10-21
