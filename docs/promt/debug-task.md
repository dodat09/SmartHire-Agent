# Prompt — Debug theo nguyên nhân gốc

Đọc `AGENTS.md` và context dự án. Điều tra lỗi: [mô tả lỗi, log, cách tái hiện]

- Tái hiện hoặc xác minh điều kiện xảy ra lỗi nếu có thể.
- Lần theo luồng từ entry point đến nơi lỗi được tạo ra; kiểm tra kiểu dữ liệu, input, config, async/transaction/query và side effects tùy ngữ cảnh.
- Đưa ra các giả thuyết được xếp theo bằng chứng; không trình bày suy đoán như kết luận.
- Trước khi sửa, chỉ rõ nguyên nhân gốc đã xác minh hoặc nói rõ còn thiếu bằng chứng nào.
- Sửa tối thiểu, thêm/điều chỉnh test để ngăn tái phát khi phù hợp.
- Chạy kiểm tra liên quan và ghi kết quả thực tế.
- Cập nhật `CURRENT_TASK.md` và `KNOWN_ISSUES.md` nếu còn vấn đề.
- Phản hồi trực tiếp: nguyên nhân, bằng chứng, thay đổi, xác minh, rủi ro còn lại.
