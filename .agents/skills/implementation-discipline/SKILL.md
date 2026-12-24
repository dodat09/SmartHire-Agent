---
name: implementation-discipline
description: Triển khai thay đổi code theo phạm vi nhỏ, bám quy ước hiện có và giữ tương thích, tránh refactor lan man.
---

# Implementation Discipline

## Quy trình

1. Đọc cách code tương tự trong repo và tuân theo pattern hiện hữu nếu không có lý do mạnh để thay đổi.
2. Trước khi sửa, xác định file/function/contract cụ thể và tiêu chí chấp nhận.
3. Thực hiện diff nhỏ nhất có thể để giải quyết mục tiêu; tránh sửa định dạng/đổi tên không liên quan.
4. Kiểm tra nullability, boundary cases, validation, lỗi, async/cancellation, transaction và resource lifecycle tùy ngữ cảnh.
5. Nếu đổi public API, schema, event, database hoặc response model, kiểm tra caller/consumer và migration compatibility.
6. Thêm hoặc cập nhật test cho hành vi mới/bug đã sửa; không sửa test chỉ để làm test xanh nếu hành vi nghiệp vụ chưa đúng.
7. Xem diff cuối cùng; bỏ code chết, debug output, TODO tạm không cần thiết, secret hoặc file sinh tự động không nên commit.
8. Chạy kiểm tra phù hợp và cập nhật tài liệu context.

## Quy tắc quyết định

- Ưu tiên correctness và consistency với repo hơn là đưa thêm abstraction/framework mới.
- Không thêm dependency mới nếu thư viện hiện có đáp ứng được.
- Không làm thay đổi business behavior ngoài yêu cầu.
- Nếu có nhiều phương án hợp lý, chọn phương án nhỏ, dễ kiểm tra nhất; ghi trade-off khi quyết định có ảnh hưởng lâu dài.
