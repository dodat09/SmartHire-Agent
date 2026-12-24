# Rule 01: Token & Context Optimization

## Mục tiêu
Tối thiểu hóa chi phí Token và ngăn chặn suy giảm trí nhớ ngữ cảnh (Context Drift / Forgetting) khi làm việc qua nhiều phiên trao đổi.

## Nguyên tắc thực hành:

1. **State Snapshot over Re-reading Code**:
   - Khi bắt đầu một phiên làm việc mới, không `list_dir` hay đọc toàn bộ codebase.
   - Chỉ đọc `docs/project_state.md` để lấy context 300-500 tokens thay vì ngốn 20,000-50,000 tokens đọc source code.

2. **Chỉ định Phạm Vi Chính Xác**:
   - Khi chỉnh sửa file, sử dụng `replace_file_content` hoặc `multi_replace_file_content` với phạm vi dòng cụ thể. Tránh việc ghi đè lại toàn bộ tệp lớn nếu chỉ thay đổi vài hàm.

3. **Chống Phình To Prompt (Prompt Compression)**:
   - Các prompt gửi đến LLM trong hệ thống (Resume Parser, Interview Assistant) phải:
     - Dùng định dạng ngắn gọn (YAML hoặc Markdown key-value thay vì câu văn dài dòng).
     - Định nghĩa `ResponseSchema` rõ ràng bằng JSON schema để LLM không sinh ra văn bản rác ("Chào bạn...", "Sau đây là kết quả...").

4. **Khai thác Progressive Skills**:
   - Không tải các hướng dẫn chuyên biệt vào `AGENTS.md`. Chỉ tải file `SKILL.md` khi người dùng trực tiếp yêu cầu triển khai tính năng tương ứng.
