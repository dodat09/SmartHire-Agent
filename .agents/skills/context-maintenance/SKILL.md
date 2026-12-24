---
name: context-maintenance
description: Cập nhật bộ nhớ bền vững trong docs/ai để các phiên sau tiếp tục công việc mà không lặp lại hoặc bịa context.
---

# Context Maintenance

## Khi dùng

Dùng khi hoàn thành một phần đáng kể, chốt quyết định, phát hiện issue/risk, bắt đầu task khác, hoặc trước khi kết thúc phiên dài.

## Chọn đúng file

- `PROJECT_CONTEXT.md`: chỉ thông tin nền tương đối ổn định (mục tiêu, stack, entry points, quy ước).
- `ARCHITECTURE.md`: sơ đồ module và luồng đã xác minh bằng code/config.
- `CURRENT_TASK.md`: task duy nhất đang hoạt động, checkpoint và bước tiếp theo.
- `DECISIONS.md`: quyết định đã chốt, lý do và hệ quả.
- `KNOWN_ISSUES.md`: lỗi/rủi ro còn mở với bằng chứng và trạng thái.
- `CHANGELOG.md`: việc đã hoàn thành, kiểm tra thực sự chạy và phần còn lại.

## Quy trình cập nhật

1. So sánh kết quả task với checkpoint ban đầu và diff thật.
2. Chỉ ghi các thông tin cần để tiếp tục: file/biểu tượng liên quan, hành vi đã đổi, lệnh đã chạy và kết quả, blocker, bước tiếp theo.
3. Giữ `CURRENT_TASK.md` gọn; không để nhiều task lịch sử trong file này.
4. Ghi decision chỉ khi lựa chọn đã được xác nhận; ghi alternatives khi nó giúp quyết định tương lai.
5. Ghi issue với nhãn `Đã xác minh` hoặc `Giả thuyết`; không ghi nguyên nhân phỏng đoán như chắc chắn.
6. Cập nhật context cũ tại chỗ khi sự thật thay đổi; tránh thêm mục trùng lặp hoặc mâu thuẫn.
7. Không lưu secret, credential, dữ liệu cá nhân nhạy cảm hoặc log chứa thông tin đó.
8. Trước khi kết thúc, bảo đảm người khác có thể tiếp tục task bằng `CURRENT_TASK.md` mà không cần transcript chat.

## Kiểm tra chất lượng

Một checkpoint tốt trả lời được: Đang làm gì? Đã làm gì? File nào? Điều gì đã xác minh? Còn gì chưa làm? Bước kế tiếp là gì? Nếu không, rút gọn hoặc bổ sung.
