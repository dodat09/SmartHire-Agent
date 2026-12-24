---
name: codebase-investigation
description: Khảo sát repository và lần theo luồng thực thi trước khi sửa code, khi yêu cầu chạm tới code chưa quen hoặc có nhiều tầng/module.
---

# Codebase Investigation

## Khi dùng

Dùng khi người dùng yêu cầu hiểu source/kiến trúc, sửa module mới, điều tra hành vi khó hiểu, hoặc đánh giá tác động của thay đổi.

## Quy trình

1. Xác định entry point theo stack thực tế: route/controller/handler/page/command/job/event consumer.
2. Tìm nơi khai báo model/schema/DTO, validation, business logic, data access và side effects.
3. Lần theo đường đi của dữ liệu từ input đến output; tìm config/DI, auth, transaction, queue hoặc external API nếu liên quan.
4. Đọc test hiện có và lịch sử liên quan nếu có thể truy cập. Dùng tìm kiếm theo symbol/tên route, không mở tràn lan mọi file.
5. Xác minh bằng code thật: tên hàm, chữ ký, kiểu dữ liệu, query, thứ tự gọi, error handling. Không suy ra implementation chỉ từ tên file.
6. Xác định file cần sửa, các caller/consumer có thể bị ảnh hưởng và test tương ứng.

## Kết quả cần có

- Luồng liên quan tóm tắt trong 3–7 bước.
- Danh sách file cụ thể và vai trò mỗi file.
- Bằng chứng hỗ trợ kết luận; ghi `Chưa xác minh` khi thiếu bằng chứng.
- Phạm vi sửa nhỏ nhất và các regression cần kiểm tra.

## Tránh

- Không đưa ra “kiến trúc tổng thể” khi mới xem một file.
- Không kết luận N+1, race condition, memory leak hoặc bottleneck chỉ dựa vào cảm giác; tìm bằng chứng/log/test/profile khi có thể.
- Không refactor trước khi nắm luồng và hợp đồng hiện tại.
