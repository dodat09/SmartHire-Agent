# Project Context

## Mục tiêu sản phẩm
- **Tên dự án:** Hệ thống tuyển dụng thông minh tích hợp sàng lọc hồ sơ và trợ lý phỏng vấn trực tuyến cho nhân lực CNTT tại Hà Nội (SmartHire).
- **Vấn đề giải quyết:** 
  1. Bóc tách CV bố cục đa cột, phòng thủ chống gian lận PDF/Prompt Injection/chữ trắng WCAG.
  2. Khớp kỹ năng thực tế thị trường CNTT Hà Nội (Cầu Giấy, Nam Từ Liêm, Hoà Lạc...) qua mô hình Hybrid Matching (Hard Filters + Vector Cosine trên pgvector + XAI Giải thích lý do).
  3. Trợ lý phỏng vấn thích ứng Socratic Agent bằng giọng nói thời gian thực và chấm điểm rubric STAR.
- **Người dùng chính:** Ứng viên (`CANDIDATE`), Nhà tuyển dụng (`RECRUITER`/`HR`), Quản trị viên (`ADMIN`).
- **Phạm vi hiện tại:** Khởi tạo kiến trúc và bắt đầu triển khai Backend Core AI (Module 1: Resume Screening & Parsing Engine).

## Công nghệ và phiên bản
- **Frontend:** Next.js 14 (App Router, TypeScript, TailwindCSS).
- **Backend:** FastAPI (Python >= 3.11, async SQLAlchemy 2.0, Pydantic v2, Uvicorn).
- **Database & Vector Search:** PostgreSQL 16 + extension `pgvector` (vector 1536 chiều).
- **Caching & Event Queue:** Redis 7 + Celery.
- **Document Processing:** `pdfplumber`, `pypdf`, `python-docx`, `PyMuPDF` (`fitz`).
- **AI Engine & Voice:** OpenAI API / Google Gemini API (Structured Outputs), Groq Whisper STT (`whisper-large-v3-turbo`), Edge-TTS (`vi-VN-NamMinhNeural` / `vi-VN-HoaiMyNeural`).
- **Test/Lint:** `pytest`, `pytest-asyncio`, `ruff`.

## Entry points quan trọng
- **Ứng dụng bắt đầu tại:** `backend/app/main.py`
- **Routing/API:** `backend/app/api/v1/api.py`
- **Cấu hình:** `backend/app/core/config.py`
- **Database Session (async):** `backend/app/core/database.py`
- **Pydantic Schemas:** `backend/app/schemas/` (`resume.py`, `job.py`, `matching.py`, `interview.py`)

## Quy ước dự án
- **Coding Standards:** Async-first, 100% type annotations, Pydantic v2 schema-first validation (`.agents/rules/02_python_code_standards.md`).
- **Layered Architecture:** `app/api/` (Routing) → `app/services/` (Business Logic) → `app/ai/` (AI Pipeline, Adapters, Extractors) → `app/models/` (SQLAlchemy ORM) → `app/schemas/` (Pydantic DTOs).
- **Domain IT Hà Nội:** Khung năng lực Intern → Lead, trọng tâm khu vực Cầu Giấy, Nam Từ Liêm, Hoà Lạc, Ba Đình (`.agents/rules/03_hanoi_it_domain_standards.md`).
- **Tối ưu Token:** State Snapshot over Re-reading Code, Prompt Compression, Progressive Skills (`.agents/rules/01_token_and_context_optimization.md`).

## Ràng buộc và điều không được tự ý đổi
- Không đổi Pydantic schemas tại `backend/app/schemas/` mà không cập nhật tài liệu hợp đồng `docs/contracts/schemas.md`.
- Mọi I/O phải là `async def` (non-blocking).
- LLM outputs luôn phải ép kiểu qua Pydantic JSON Schema, không nhận markdown text tự do.

## Nguồn sự thật / tài liệu chính
- `docs/design-detail/00_Core_ATS_Joboko_Clone_Spec.md` — Đặc tả Core ATS & CSDL chuẩn.
- `docs/design-detail/dd_module1.md` — LLD Module 1: Bóc tách CV đa cột, chống gian lận & chuẩn hóa kỹ năng.
- `docs/design-detail/02_Multi_Dimensional_Semantic_Matching_XAI_LLD_v2.md` — LLD Module 2: Hybrid Matching & XAI.
- `docs/design-detail/dd_module3.md` — LLD Module 3: Trợ lý phỏng vấn trực tuyến Socratic & Voice Pipeline.
- `docs/design-detail/04_Proctoring_Gaze_And_STAR_Evaluation_LLD_v2.md` — LLD Module 4: Giám sát gian lận & Chấm điểm STAR.
- `docs/design-detail/05_Website_RAG_And_Agentic_Chatbot_LLD_v2.md` — LLD Module 5: Website RAG & Chatbot.

## Cập nhật gần nhất
- Ngày: 2026-10-21
- Thay đổi context: Khảo sát toàn bộ source code, cập nhật rule mới (.agents/rules/), skill mới (.agents/skills/) và bộ tài liệu thiết kế chi tiết LLD Module 1-5.
