# TRẠNG THÁI HIỆN TẠI CỦA DỰ ÁN (PROJECT STATE)
*Tệp này là Nguồn Chân Lý Duy Nhất (Single Source of Truth) giúp Agent nắm bắt ngữ cảnh ngay lập tức mà không cần quét lại toàn bộ code.*

- **Cập nhật lần cuối**: 2026-09-28
- **Đề tài**: Xây dựng hệ thống tuyển dụng thông minh tích hợp sàng lọc hồ sơ và trợ lý phỏng vấn trực tuyến cho nhân lực CNTT tại Hà Nội bằng AI sử dụng Python.
- **Trạng thái hiện tại**: Đã hoàn thành khởi tạo Base Dự Án (Rules, Skills, Schemas, Scaffold).

---

## 1. Kiến Trúc & Công Nghệ Đã Chốt
- **Backend**: FastAPI (Python 3.11+, async)
- **Database**: PostgreSQL 16 + pgvector (cho quan hệ dữ liệu & vector search)
- **AI/LLM Engine**: Multi-provider Adapter (OpenAI / Gemini / Ollama)
- **Quản trị Ngữ Cảnh**: Hệ thống Rule/Skill tại `.agents/` và tài liệu hợp đồng tại `docs/`

---

## 2. Các Module Đã Hoàn Thành (Base Layer)
- [x] Thiết lập `AGENTS.md`, `.agents/rules/` và `.agents/skills/`.
- [x] Tạo `docs/contracts/schemas.md` quy chuẩn hóa dữ liệu CV, JD, Matching, Interview.
- [x] Tạo `docs/architecture/system_overview.md` sơ đồ kiến trúc hệ thống.
- [x] Tạo Scaffold dự án Python backend (`pyproject.toml`, `.env.example`, `docker-compose.yml`, `backend/app/main.py`).

---

## 3. Lộ Trình Triển Khai Tiếp Theo (Next Steps)
1. **Module 1: Sàng lọc hồ sơ (Resume Screening)**:
   - Viết Text Extractor (PDF/DOCX) tại `backend/app/ai/parsers/`.
   - Viết LLM Entity Extractor trích xuất `CandidateProfileSchema`.
   - Thiết lập bảng cơ sở dữ liệu `resumes` và `jobs` trong PostgreSQL + pgvector.
   - Viết thuật toán Hybrid Matching (Lọc cứng theo yêu cầu + Vector Cosine Similarity).
2. **Module 2: Trợ lý phỏng vấn (AI Interview Assistant)**:
   - Module sinh câu hỏi phỏng vấn động dựa trên kết quả sàng lọc CV & JD.
   - Phiên phỏng vấn thời gian thực (Chat/Voice simulator).
   - Module chấm điểm theo thang rubric STAR.
3. **Module 3: Giao diện trực quan (UI)**:
   - Web Dashboard cho HR quản lý chiến dịch tuyển dụng, xem bảng xếp hạng ứng viên và báo cáo phỏng vấn.
