# Known Issues & Risks

Chỉ ghi vấn đề có bằng chứng hoặc gắn nhãn rõ ràng là giả thuyết. Xóa/đánh dấu resolved khi đã khắc phục và kiểm tra.

## ISSUE-001 — [Tiêu đề ngắn]
- **Trạng thái:** Open / Investigating / Fixed / Won't fix
- **Mức độ:** Critical / High / Medium / Low
- **Triệu chứng:** Điều gì xảy ra.
- **Cách tái hiện:** Các bước/lệnh.
- **Bằng chứng:** Log, exception, test hoặc đường dẫn code.
- **Nguyên nhân:** Đã xác minh / Giả thuyết.
- **Hướng xử lý:** Bước kế tiếp.
- **Liên quan:** `path/to/file`

## ISSUE-CRAWL-01 — 21 job dùng embedding fallback do hết quota Gemini
- **Trạng thái:** Open · **Mức độ:** Medium
- **Triệu chứng:** Khi repair 2026-12-15, Gemini Embedding free tier (1000 req/ngày) trả 429 → `knowledge_service` sinh vector hash thưa; 21/330 job có ít nhất 1 vector fallback → điểm matching/recommend của các job này kém chính xác.
- **Hướng xử lý:** Sau khi quota reset chạy `python -m backend.app.scripts.crawl_hanoi_ai_jobs --reembed-fallback`.

## ISSUE-CRAWL-02 — 4 job Joboko lỗi format không crawl lại được
- **Trạng thái:** Open · **Mức độ:** Low
- **Triệu chứng:** `--repair-existing --only-broken` không parse được (tin đã gỡ/ẩn danh/không còn JSON-LD hợp lệ), vẫn mang nội dung lỗi cũ: "Trưởng Nhóm Frontend Và Backend", "IOS Developer Leader (Banking)", "Middle/ Senior LLM/AI Agentic Engineer", "BI Developer/Data Analyst (Salary 30M++) 5 Working Days/ Week".
- **Hướng xử lý:** Quyết định ẩn (`status=CLOSED`) hoặc xóa — chưa làm vì cần người dùng chốt.


## ISSUE-INTERVIEW-01 — Giọng AI đọc câu hỏi bị cụt
- **Trạng thái:** Đã sửa code 2026-12-22, chờ kiểm thử trên trình duyệt (Edge-TTS tiếng Việt vẫn lỗi phía Microsoft, đang dùng gTTS) · **Mức độ:** High
- **Bằng chứng đã đo:** Edge-TTS trả `NoAudioReceived` → luôn rơi sang gTTS (~5–6s cho 540 ký tự, cộng ~3s Edge lỗi); frontend bật TTS trình duyệt sau 9s và bỏ qua MP3 đến muộn; máy dev không có giọng Windows tiếng Việt. File gTTS phía server đầy đủ (31,5s).
- **Giả thuyết (chưa tái hiện trên trình duyệt):** Chrome GC `SpeechSynthesisUtterance` làm `onend` không bắn; mic mở trong lúc chờ audio gửi tiếng ồn → server hủy TTS.
- **Liên quan:** `speech_pipeline.py`, `ws_router.py`, `frontend/src/app/interview/[session_id]/page.tsx`

## ISSUE-INTERVIEW-02 — Không nhận được câu trả lời của ứng viên / phản hồi quá chậm
- **Trạng thái:** Đã sửa code 2026-12-22, chờ kiểm thử bằng mic thật · **Mức độ:** High
- **Bằng chứng:** `interview_turns` ngày 12-22: STT 15–81s, LLM 37–53s; đo lại `gemini-3.5-flash` 32s, `gemini-3.1-flash-lite` 1,3s; `.env` không có `GROQ_API_KEY`. `useVoiceVAD.ts` hiệu chuẩn lại noise floor mỗi lần bật mic (400ms), nói sớm sẽ đẩy ngưỡng lên cao.
- **Liên quan:** `useVoiceVAD.ts`, `speech_pipeline.py`, `fsm_socratic_engine.py`

## ISSUE-CHATBOT-01 — Chatbot trả lời rất chậm (Đã sửa code 2026-12-23, chờ kiểm thử trên trình duyệt)
- Đã xác minh (đo trực tiếp, mỗi câu 1 lượt): với `GEMINI_MODEL=gemini-3.5-flash`, hỏi quy chế mất 106s, tìm việc mất 41s. Cùng câu hỏi với `gemini-3.5-flash-lite` mất 16s và 19s.
- Nguyên nhân trong `backend/app/services/chatbot_service.py`: 2–3 lần gọi LLM nối tiếp (router → SQL → tổng hợp), không có timeout, model chậm đứng đầu chuỗi.
- `get_embedding` (knowledge_service.py) là lời gọi đồng bộ trong hàm async, chặn event loop (~0.9s/lần).
- Đã sửa: chuỗi model + timeout, định tuyến bằng luật, câu dẫn mẫu cho thẻ, embedding chạy thread riêng, streaming SSE.
- Sau sửa (5 câu qua `/chat/message/stream`, mỗi câu 1 lượt): 2.6–8.4s.
