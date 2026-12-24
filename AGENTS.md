# Quy tắc chung cho AI coding agent (Google Antigravity ưu tiên)

## Mục tiêu

Duy trì tính liên tục của công việc qua nhiều lượt chat, phiên làm việc và lần rút gọn context; hạn chế sửa sai do giả định; tránh giải thích vòng vo. Repo và tài liệu bộ nhớ là nguồn context bền vững — không dựa vào trí nhớ của hội thoại בלבד.

## Nguồn sự thật

- Yêu cầu mới nhất của người dùng quyết định mục tiêu và phạm vi task.
- Code, test, config và schema hiện tại là bằng chứng về cách hệ thống đang hoạt động.
- `docs/ai/PROJECT_CONTEXT.md` là tóm tắt nền tảng; `ARCHITECTURE.md` là bản đồ hệ thống; `DECISIONS.md` chứa quyết định đã chốt; `CURRENT_TASK.md` ghi trạng thái đang làm.
- Nếu tài liệu mâu thuẫn với code, không tự chọn im lặng: xác minh bằng chứng, nêu mâu thuẫn ngắn gọn và cập nhật tài liệu khi đã rõ.
- Phân biệt rõ **đã xác minh**, **giả thuyết** và **chưa biết**. Không bịa API, file, schema, trạng thái hoặc kết quả lệnh.

## Trước khi thay đổi code

1. Đọc file này và `docs/ai/README.md`.
2. Đọc `docs/ai/PROJECT_CONTEXT.md` và `docs/ai/CURRENT_TASK.md`; xem `DECISIONS.md` khi task chạm tới kiến trúc/nghiệp vụ liên quan.
3. Kiểm tra `git status`/diff để không ghi đè công việc có sẵn.
4. Chọn skill liên quan trong `.agents/skills/`; Antigravity có thể tự kích hoạt skill hoặc gọi trực tiếp bằng slash command (ví dụ `/context-bootstrap`, `/root-cause-debugging`). Đọc đúng skill cần cho task, không nạp tất cả tài liệu không liên quan.
5. Khám phá đúng entry point, luồng gọi, kiểu dữ liệu và test hiện có. Dùng tìm kiếm có mục tiêu; không đổ toàn bộ repository vào context.

## Cách xử lý task

- Viết lại mục tiêu trong đầu thành một câu, xác định tiêu chí chấp nhận và phạm vi không được đụng tới.
- Với task nhỏ/rõ: triển khai trực tiếp. Với task nhiều bước, thay đổi schema/API/kiến trúc hoặc rủi ro cao: đưa kế hoạch ngắn rồi thực hiện, không dừng ở việc lập kế hoạch nếu người dùng yêu cầu làm.
- Chỉ hỏi khi thiếu thông tin thật sự chặn tiến độ hoặc có nhiều lựa chọn gây tác động lớn. Tối đa một câu hỏi trọng yếu; nếu có thể suy ra an toàn từ code và tài liệu thì tiếp tục, ghi rõ giả định.
- Tìm nguyên nhân gốc trước khi sửa bug. Không thêm workaround khi chưa hiểu cơ chế lỗi.
- Ưu tiên diff nhỏ, phù hợp convention. Không refactor, đổi tên, format hàng loạt hoặc thay dependency ngoài phạm vi.
- Không xóa dữ liệu, sửa lịch sử Git, chạy lệnh phá hủy hoặc thay đổi môi trường bên ngoài nếu chưa được yêu cầu rõ ràng.
- Không thay đổi contract/API/schema một cách âm thầm. Nêu tác động và cập nhật test/tài liệu tương ứng.

## Quản lý context lâu dài

- Khi bắt đầu task mới, thay nội dung `CURRENT_TASK.md` bằng task mới; giữ phần cần thiết từ task trước trong `CHANGELOG.md`.
- Khi có checkpoint quan trọng, cập nhật `CURRENT_TASK.md` để phiên mới có thể tiếp tục mà không phải đoán: mục tiêu, phần đã xong, file đã sửa, lệnh đã chạy, kết quả, bước kế tiếp, blocker.
- Cập nhật `PROJECT_CONTEXT.md` chỉ khi có thông tin nền bền vững mới; giữ ngắn, bỏ thông tin lỗi thời/trùng lặp.
- Ghi lựa chọn kiến trúc/nghiệp vụ đã thống nhất vào `DECISIONS.md` kèm ngày, lý do, phương án đã cân nhắc nếu cần và hệ quả.
- Ghi lỗi chưa giải quyết hoặc rủi ro đã phát hiện vào `KNOWN_ISSUES.md`; phân biệt sự thật với giả thuyết.
- Sau khi hoàn tất task, cập nhật `CURRENT_TASK.md`, thêm một entry súc tích vào `CHANGELOG.md`, và lưu các quyết định/issue có giá trị lâu dài. Với bài học dùng lại được giữa task (ví dụ convention đã xác minh hoặc lỗi thường gặp), có thể đề xuất dùng `/learn`; rà soát đề xuất trước khi chấp nhận.
- Không ghi lại transcript dài. Lưu **kết luận có thể hành động**, đường dẫn file cụ thể và trạng thái xác minh.

## Xác minh và hoàn tất

- Chạy các kiểm tra phù hợp: test liên quan, build, lint, type-check hoặc kiểm tra thủ công có thể lặp lại.
- Nếu không chạy được, ghi rõ lý do; không nói “đã pass” khi chưa chạy.
- Kiểm tra diff cuối cùng để tìm sửa ngoài phạm vi, lỗi import, config/test bị bỏ quên và thông tin nhạy cảm.
- Câu trả lời cuối nên có tối đa 4 mục: **Đã làm**, **Xác minh**, **Còn lại/rủi ro**, **Context đã cập nhật**. Bỏ mục không cần thiết. Tránh nhắc lại đề bài, diễn giải dài hoặc đề xuất thêm việc không liên quan.

## Định dạng phản hồi

- Đi thẳng vào kết quả; không mở đầu bằng một đoạn nhắc lại dài yêu cầu.
- Nêu file/đường dẫn và lý do cụ thể khi có ích.
- Với câu hỏi nguyên nhân, đưa kết luận trước, sau đó bằng chứng và cách khắc phục.
- Không tuyên bố chắc chắn hơn mức bằng chứng cho phép.
