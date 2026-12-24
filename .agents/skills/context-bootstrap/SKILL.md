---
name: context-bootstrap
description: Khôi phục và xác minh context của repository trước khi bắt đầu hoặc tiếp tục một task, đặc biệt sau khi đổi phiên hoặc rút gọn context.
---

# Context Bootstrap

## Khi dùng

Dùng khi bắt đầu task mới, hội thoại dài, agent có dấu hiệu quên yêu cầu, hoặc `CURRENT_TASK.md` có checkpoint từ phiên trước.

## Quy trình bắt buộc

1. Đọc `AGENTS.md`, `docs/ai/README.md`, `docs/ai/PROJECT_CONTEXT.md` và `docs/ai/CURRENT_TASK.md`.
2. Chỉ đọc các phần liên quan trong `ARCHITECTURE.md`, `DECISIONS.md`, `KNOWN_ISSUES.md`; thường xem tối đa 3 mục changelog mới nhất trước.
3. Kiểm tra `git status`/diff hoặc trạng thái file bằng công cụ có sẵn. Không mặc định checkpoint phản ánh code mới nhất.
4. Ghi nhận trong suy luận nội bộ: mục tiêu hiện tại, phạm vi, quyết định quan trọng, trạng thái thực tế, bước kế tiếp.
5. Nếu nội dung thiếu hoặc mâu thuẫn, tìm trong repo trước. Chỉ hỏi người dùng khi thiếu thông tin có thể làm thay đổi đáng kể kết quả.
6. Không yêu cầu người dùng nhắc lại thông tin đã có trong tài liệu/repo.

## Quy tắc context

- Chỉ nạp context liên quan; không đọc toàn bộ repository hoặc toàn bộ changelog một cách máy móc.
- Không coi giả thuyết là sự thật. Phân biệt `Đã xác minh`, `Giả thuyết`, `Chưa biết`.
- Không gửi đoạn tóm tắt dài nếu người dùng không cần. Nếu cần xác nhận trạng thái, tối đa 5 gạch đầu dòng.
- Khi có thể tiếp tục an toàn, tiếp tục làm việc thay vì chỉ mô tả kế hoạch.
