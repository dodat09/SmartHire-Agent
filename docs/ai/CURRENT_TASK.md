# Current Task

## Giảm thời gian trả lời chatbot (2026-12-23)
- Trạng thái: đã sửa code, 13 test đạt; chờ người dùng thử widget trên trình duyệt (chưa kiểm thử UI streaming).
- File: `services/chat_llm.py`, `services/chatbot_service.py`, `services/knowledge_service.py`, `api/v1/chat.py`, `core/config.py`, `frontend/src/components/FloatingChatWidget.tsx`.

## Còn chờ từ task trước
- Phòng phỏng vấn: chờ người dùng thử bằng mic thật.
- Crawl: chạy `--reembed-fallback` khi có quota embedding.
