---
name: task-planning
description: Chia task nhiều bước thành kế hoạch nhỏ, có tiêu chí chấp nhận, kiểm tra và phạm vi rõ trước khi triển khai.
---

# Task Planning

## Khi dùng

Dùng cho feature mới, refactor lớn, thay đổi database/API, nhiều module, migration hoặc task có rủi ro hồi quy. Bỏ qua kế hoạch hình thức với sửa đổi nhỏ, rõ ràng.

## Trình tự

1. Viết mục tiêu người dùng cần đạt, không biến nó thành danh sách implementation quá sớm.
2. Định nghĩa acceptance criteria có thể kiểm chứng.
3. Nêu constraints và non-goals; xác định API/data compatibility, auth, performance và backward compatibility nếu liên quan.
4. Khảo sát codebase và quyết định kiến trúc trước khi phân tách việc.
5. Chia các bước theo thứ tự phụ thuộc; mỗi bước nên tạo ra thay đổi nhỏ và có cách xác minh.
6. Xác định test cần thêm/chạy và rủi ro lớn nhất.
7. Viết kế hoạch tối đa 5–8 bước, sau đó thực hiện luôn trừ khi người dùng chỉ yêu cầu lập kế hoạch.
8. Nếu phát hiện thông tin mới làm thay đổi thiết kế, cập nhật kế hoạch và ghi quyết định khi đã chốt.

## Điều kiện hoàn tất

Mỗi tiêu chí chấp nhận phải có bằng chứng: test, build, lệnh, hoặc cách kiểm tra thủ công có thể lặp lại. Không xem task là hoàn tất chỉ vì code đã được viết.
