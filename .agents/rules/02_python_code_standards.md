# Rule 02: Python & FastAPI Code Standards

## 1. Phiên bản và Môi trường
- **Python**: >= 3.11
- **Async First**: Mọi endpoint API trong FastAPI phải là hàm `async def` và sử dụng non-blocking I/O (`httpx`, `asyncpg`, `aiofiles`).

## 2. Type Hinting & Validation
- **Pydantic v2**: Sử dụng Pydantic cho tất cả Request/Response schemas và LLM output contracts.
- 100% các hàm và phương thức phải có đầy đủ type annotations cho tham số và kiểu trả về:
  ```python
  async def match_resume(resume_id: str, job_id: str) -> MatchResultSchema:
      ...
  ```

## 3. Kiến Trúc Phân Lớp (Layered Architecture)
- **`app/api/`**: Chỉ tiếp nhận request, validate qua schema, gọi service và trả về HTTP status code phù hợp. Không viết logic tính điểm AI hay query DB trực tiếp ở đây.
- **`app/services/`**: Chứa Business Logic (tính toán, điều phối, so khớp dữ liệu).
- **`app/ai/`**: Chứa toàn bộ AI Pipeline (prompts, model clients, vector embeddings, chunking). Phải thiết kế interface trừu tượng để dễ dàng hoán đổi giữa OpenAI, Gemini hay Ollama.
- **`app/models/`**: Chứa ORM Models (SQLAlchemy / SQLModel).
- **`app/schemas/`**: Chứa Pydantic Schemas.

## 4. Quản lý Lỗi (Error Handling)
- Sử dụng Custom Domain Exceptions kế thừa từ `AppException`.
- Xử lý lỗi tập trung qua FastAPI Exception Handlers, luôn trả về cấu trúc lỗi JSON đồng nhất:
  ```json
  {
    "success": false,
    "error_code": "RESUME_NOT_FOUND",
    "message": "Không tìm thấy hồ sơ chỉ định."
  }
  ```
