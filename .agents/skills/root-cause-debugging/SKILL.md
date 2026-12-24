---
name: root-cause-debugging
description: Điều tra lỗi từ triệu chứng đến nguyên nhân gốc bằng bằng chứng, tái hiện và kiểm tra có mục tiêu trước khi sửa.
---

# Root Cause Debugging

## Khi dùng

Dùng khi có exception, bug, hành vi sai, lỗi chậm/treo, dữ liệu sai hoặc test thất bại.

## Quy trình

1. Chốt triệu chứng chính, expected vs actual, cách tái hiện và phạm vi ảnh hưởng.
2. Đọc đầy đủ error message, stack trace, inner exception, request/input và các log liên quan đã được cung cấp.
3. Lần từ điểm lỗi ngược về nguồn dữ liệu và luồng gọi; kiểm tra assumptions, null/type conversions, validation, transaction, concurrency, query plans hoặc config tùy loại lỗi.
4. Lập tối đa 3 giả thuyết được xếp hạng theo bằng chứng; với mỗi giả thuyết, nêu cách xác nhận/loại trừ.
5. Ưu tiên tái hiện bằng test hoặc lệnh nhỏ. Tách nguyên nhân thật khỏi lỗi bề mặt.
6. Không sửa vội bằng try/catch rộng, retry, sleep, tăng timeout hoặc bỏ validation khi chưa chứng minh vì sao lỗi xảy ra.
7. Khi xác định được nguyên nhân, sửa nhỏ và thêm regression test nếu khả thi.
8. Chạy kiểm tra liên quan, xem diff và cập nhật `KNOWN_ISSUES.md`/`CURRENT_TASK.md`.

## Cách trình bày kết quả

- **Nguyên nhân:** chỉ gọi là đã xác minh nếu có bằng chứng.
- **Bằng chứng:** file/dòng/trace/query/test cụ thể.
- **Khắc phục:** thay đổi cụ thể và vì sao xử lý đúng nguyên nhân.
- **Xác minh:** lệnh thực tế và kết quả.
- **Còn lại:** nêu đúng giới hạn nếu chưa tái hiện hoặc chưa chạy được test.
