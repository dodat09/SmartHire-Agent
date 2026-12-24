# Bộ nhớ dự án dành cho AI

Thư mục này là bộ nhớ bền vững cho coding agent giữa các phiên. Đọc theo thứ tự và chỉ đào sâu khi task cần:

1. `PROJECT_CONTEXT.md` — dự án là gì, stack, quy ước và giới hạn.
2. `CURRENT_TASK.md` — đang làm gì và tiếp tục từ đâu.
3. `ARCHITECTURE.md` — cấu trúc và luồng quan trọng.
4. `DECISIONS.md` — quyết định đã thống nhất, kèm lý do.
5. `KNOWN_ISSUES.md` — lỗi/rủi ro đang mở.
6. `CHANGELOG.md` — lịch sử ngắn; thường chỉ cần xem các entry gần nhất.

## Quy tắc cập nhật

- Chỉ ghi điều đã biết; ghi nhãn `Chưa xác minh` cho giả thuyết.
- Ưu tiên đường dẫn file/biểu tượng/endpoint cụ thể hơn diễn giải chung chung.
- Không copy nguyên chat, log dài hoặc toàn bộ code vào đây.
- Không ghi thông tin bí mật. Không lưu token, mật khẩu, connection string có credential hay dữ liệu nhạy cảm.
- Nếu task mới bắt đầu, thay `CURRENT_TASK.md`; không để nhiều task cũ cạnh tranh nhau.
- Khi một thông tin không còn đúng, sửa hoặc xóa thay vì chồng thêm một bản mâu thuẫn.
