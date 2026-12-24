---
name: verification-review
description: Rà soát thay đổi và xác minh chất lượng trước khi báo hoàn tất, gồm test, build, phạm vi diff và cập nhật context.
---

# Verification & Review

## Quy trình xác minh

1. Đối chiếu từng acceptance criterion với thay đổi và bằng chứng kiểm tra.
2. Chọn lệnh test/build/lint/type-check nhỏ nhất nhưng có ý nghĩa; sau đó mở rộng nếu rủi ro yêu cầu.
3. Nếu lệnh thất bại, đọc lỗi và phân loại: lỗi do thay đổi, lỗi có sẵn, hoặc môi trường/chưa rõ. Không che giấu thất bại.
4. Xem `git diff`/diff công cụ: phát hiện thay đổi ngoài phạm vi, API/schema không tương thích, test thiếu, config sai, debug code và secret.
5. Với bug fix, xác minh test mới tái hiện lỗi trước đây và xanh sau sửa nếu môi trường cho phép.
6. Kiểm tra tài liệu context: task hiện tại, decision, issue và changelog được cập nhật đúng mức.

## Nguyên tắc báo cáo

- Ghi chính xác lệnh đã chạy và trạng thái thực tế.
- Phân biệt `Pass`, `Fail`, `Not run` và `Blocked`.
- Không dùng câu “mọi thứ hoạt động” chỉ vì build thành công.
- Chỉ nêu rủi ro quan trọng và bước tiếp theo; không liệt kê suy đoán vô ích.
