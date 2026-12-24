# Architecture & Product Decisions

Ghi quyết định đã chốt, không ghi mọi ý tưởng hoặc phỏng đoán. Mỗi mục nên ngắn và có thể được dùng để ra quyết định sau này.

## DEC-001 — [Tiêu đề quyết định]
- **Ngày:** YYYY-MM-DD
- **Trạng thái:** Đã chốt / Đã thay thế / Đang cân nhắc
- **Bối cảnh:** Vấn đề cần giải quyết.
- **Quyết định:** Lựa chọn cụ thể.
- **Lý do:** Vì sao lựa chọn này phù hợp.
- **Hệ quả:** Đánh đổi, giới hạn, việc cần làm tiếp.
- **Bằng chứng/liên quan:** `path/to/file` hoặc link tài liệu.

## 2026-12-22 — Đánh giá lượt phỏng vấn dùng Groq, Gemini dự phòng
- **Lý do:** đo thực tế `gemini-3.5-flash` ~32s; các bản flash-lite hay 503/429/timeout; Groq `openai/gpt-oss-120b` 1,5–2,1s.
- **Hệ quả:** nội dung câu trả lời ứng viên được gửi tới Groq (cùng nơi nhận âm thanh STT). Tắt bằng cách đặt `INTERVIEW_GROQ_MODEL=` rỗng. Báo cáo sau phỏng vấn vẫn dùng Gemini.

## 2026-12-22 (cập nhật) — Đánh giá lượt phỏng vấn quay về Gemini, Groq dự phòng
- Thay quyết định liền trước theo yêu cầu người dùng. Đo 5 lần/model: `gemini-3.5-flash-lite` 4/5 OK (1,2–8,7s), `gemini-3.1-flash-lite` 2/5, `gemini-3.5-flash` 0/5 (timeout 30s).

## 2026-12-23 — Chatbot ưu tiên tốc độ
- Quyết định: `gemini-3.5-flash-lite` -> `gemini-3.1-flash-lite` -> Groq `gpt-oss`, timeout 8s/model; không dùng `GEMINI_MODEL` cho chatbot.
- Lý do: `gemini-3.5-flash` đo được 41–106s cho một câu hỏi.
- Hệ quả: khi Gemini lỗi, nội dung câu hỏi (kể cả dữ liệu CV ở luồng tư vấn CV) được gửi sang Groq; tắt bằng `CHATBOT_GROQ_MODEL=` rỗng.
