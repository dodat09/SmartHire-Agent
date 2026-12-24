# BỘ CÂU HỎI THƯỜNG GẶP (FAQ) - TRỢ LÝ HỆ THỐNG SMARTHIRE
*(Cơ sở tri thức hỏi đáp chuẩn dành cho Chatbot AI & Người dùng nền tảng)*

---

## 1. CÁC CÂU HỎI VỀ TÀI KHOẢN VÀ HỒ SƠ ỨNG VIÊN (ACCOUNT & PROFILE)

### Q1. Tôi có mất phí khi đăng ký tài khoản và tìm việc trên SmartHire không?
**Trả lời:** Hoàn toàn **MIỄN PHÍ 100%**. Ứng viên sử dụng nền tảng SmartHire để tạo hồ sơ, tải CV, tìm kiếm việc làm IT, nhận gợi ý tương thích AI và tham gia phỏng vấn trực tuyến AI mà không phải trả bất kỳ khoản phí nào. SmartHire nghiêm cấm mọi hành vi thu phí ứng viên dưới bất kỳ danh nghĩa nào.

### Q2. Tôi nên tải CV định dạng nào để AI đọc hiểu tốt nhất?
**Trả lời:** Bạn nên tải file định dạng **PDF** (khuyến nghị số 1) hoặc file Microsoft Word (`.docx`). Khi xuất file PDF, hãy đảm bảo văn bản là text có thể bôi đen (selectable text), tránh tải file ảnh scan vì AI sẽ mất thêm thời gian OCR và có thể giảm độ chính xác nhận diện từ khóa kỹ thuật.

### Q3. Tại sao hệ thống cảnh báo "Hồ sơ có dấu hiệu chữ trắng hoặc Prompt Injection"?
**Trả lời:** SmartHire trang bị engine bảo vệ AI chống gian lận. Hệ thống sẽ phát hiện nếu CV có các đoạn chữ trùng màu nền (chữ trắng trên nền trắng để nhồi nhét từ khóa) hoặc các câu lệnh cố tình hướng dẫn AI chấm điểm sai lệch. Khi nhận cảnh báo này, bạn chỉ cần mở lại file CV, xóa các đoạn chữ ẩn hoặc từ khóa lặp lại bất thường và lưu lại bản sạch trước khi tải lên lại.

### Q4. Làm thế nào để bật chế độ "Bảo vệ thông tin cá nhân / Tìm việc ẩn danh"?
**Trả lời:** Trong trang cài đặt tài khoản cá nhân, bạn có thể kích hoạt tính năng **"Ẩn danh với nhà tuyển dụng hiện tại"** hoặc chuyển trạng thái hồ sơ sang **"Riêng tư (Private)"**. Khi ở chế độ riêng tư, chỉ những nhà tuyển dụng tại những vị trí mà bạn chủ động bấm nộp đơn mới có quyền xem thông tin liên hệ và CV chi tiết của bạn.

---

## 2. CÁC CÂU HỎI VỀ TÌM VIỆC LÀM & TÍNH ĐIỂM TƯƠNG THÍCH AI (JOB MATCHING)

### Q5. Tỷ lệ % tương thích AI (Matching Score) được tính toán như thế nào?
**Trả lời:** Tỷ lệ % tương thích được tính toán dựa trên thuật toán **Hybrid Semantic Matching** đa chiều:
1. **Độ khớp kỹ năng bắt buộc (Must-have Skills - Trọng số 40%):** So khớp trực diện các công nghệ bắt buộc trong JD với kỹ năng đã kiểm chứng trong CV.
2. **Kinh nghiệm và Dự án liên quan (Projects & Experience - Trọng số 30%):** So khớp độ tương đồng ngữ nghĩa bằng Vector Cosine giữa các dự án bạn từng làm và bài toán thực tế của công ty.
3. **Địa điểm làm việc & Hình thức (Location & Work Mode - Trọng số 15%):** Ưu tiên các ứng viên sống gần khu vực làm việc (Cầu Giấy, Nam Từ Liêm, Hòa Lạc...) hoặc phù hợp hình thức Hybrid/Remote.
4. **Học vấn và Bằng cấp (Education - Trọng số 15%):** Đánh giá chuyên ngành đào tạo và các chứng chỉ quốc tế liên quan.

### Q6. XAI (Explainable AI) giúp gì cho tôi khi tìm việc?
**Trả lời:** Khác với các hệ thống ATS truyền thống chỉ đưa ra con số điểm mơ hồ, SmartHire cung cấp tính năng **XAI - Trí tuệ Nhân tạo Giải thích được**. Hệ thống sẽ chỉ rõ bằng ngôn ngữ tự nhiên:
- Những điểm mạnh vượt trội của bạn so với yêu cầu công việc.
- Những kỹ năng hoặc chứng chỉ bạn còn thiếu (Skill Gaps) để bạn có kế hoạch bồi dưỡng thêm trước khi phỏng vấn.

### Q7. Làm sao để tôi chỉ tìm những việc làm có chế độ Hybrid hoặc WFH tại Hà Nội?
**Trả lời:** Bạn có thể sử dụng bộ lọc "Hình thức làm việc" chọn `HYBRID` hoặc `REMOTE`, hoặc đơn giản là gõ câu hỏi cho Chatbot AI: *"Tìm việc làm Java Backend có hỗ trợ làm việc tại nhà (Hybrid) ở Cầu Giấy"*. Chatbot sẽ lập tức lọc dữ liệu thời gian thực và trả về các Job Cards phù hợp.

---

## 3. CÁC CÂU HỎI VỀ PHÒNG PHỎNG VẤN TRỰC TUYẾN AI (SOCRATIC INTERVIEW)

### Q8. Buổi phỏng vấn với Trợ lý AI diễn ra như thế nào?
**Trả lời:** Buổi phỏng vấn diễn ra hoàn toàn trực tuyến trên trình duyệt web của bạn, thường kéo dài từ 15 đến 25 phút.
1. Bạn đăng nhập vào phòng phỏng vấn trước 5 phút để kiểm tra Camera, Microphone và đường truyền mạng.
2. Trợ lý AI Socratic sẽ chào bạn bằng giọng nói Tiếng Việt tự nhiên và đặt lần lượt từ 5 - 7 câu hỏi chuyên môn.
3. Bạn trả lời bằng giọng nói trực tiếp qua Microphone. AI sẽ lắng nghe, phân tích và có thể đặt thêm câu hỏi đào sâu (follow-up questions) dựa trên chính câu trả lời của bạn.
4. Sau khi hoàn thành, hệ thống sẽ lưu transcript và sinh Báo cáo Đánh giá Năng lực STAR.

### Q9. Nếu trong lúc phỏng vấn mạng Internet bị mất kết nối thì sao?
**Trả lời:** Bạn đừng quá lo lắng! Hệ thống SmartHire có cơ chế **Session State Recovery**. Nếu bạn bị rớt mạng hoặc vô tình tắt trình duyệt, hãy kết nối lại Internet và bấm vào đường link phỏng vấn ban đầu trong vòng **10 phút**. Hệ thống sẽ cho phép bạn tiếp tục buổi phỏng vấn ngay tại câu hỏi mà bạn vừa bị gián đoạn mà không bị trừ điểm.

### Q10. Hệ thống giám sát (Proctoring) theo dõi những gì trong buổi phỏng vấn?
**Trả lời:** Hệ thống sử dụng thuật toán Computer Vision để giám sát các hành vi:
- Hướng nhìn của mắt (đảm bảo bạn không nhìn tài liệu phụ quá lâu).
- Số lượng người trong khung hình (đảm bảo không có người khác nhắc bài).
- Việc chuyển tab trình duyệt sang ứng dụng khác.
*Lưu ý: Mọi dữ liệu hình ảnh chỉ phục vụ mục đích kiểm định tính liêm chính của buổi phỏng vấn và hoàn toàn không bị rò rỉ cho bên thứ ba.*

### Q11. Khung chấm điểm STAR là gì và tôi nên trả lời thế nào để đạt điểm cao?
**Trả lời:** STAR là phương pháp trả lời phỏng vấn chuẩn quốc tế:
- **S (Situation - Bối cảnh):** Mô tả ngắn gọn hoàn cảnh hoặc bài toán của dự án.
- **T (Task - Nhiệm vụ):** Mục tiêu cụ thể mà bạn được giao giải quyết là gì.
- **A (Action - Hành động):** Bạn đã áp dụng công nghệ gì, thiết kế kiến trúc ra sao, xử lý lỗi kỹ thuật thế nào (Đây là phần quan trọng nhất chiếm 35% điểm).
- **R (Result - Kết quả):** Kết quả đạt được đo lường bằng con số cụ thể (ví dụ: tối ưu hiệu năng 25%, hoàn thành đúng hạn 100%).

### Q12. Bao lâu thì tôi nhận được kết quả sau khi phỏng vấn AI xong?
**Trả lời:** Báo cáo Đánh giá Năng lực chi tiết (STAR Assessment Report) sẽ được gửi tới hòm thư cá nhân và hiển thị trong mục "Quản lý Ứng tuyển" của bạn trong vòng **24 đến 48 giờ làm việc**.

---

## 4. CÁC CÂU HỎI VỀ ĐÃI NGỘ VÀ VĂN HÓA DOANH NGHIỆP (COMPENSATION & WELFARE)

### Q13. Mức lương hiển thị trên tin tuyển dụng là lương Net hay lương Gross?
**Trả lời:** Theo quy chuẩn minh bạch của SmartHire, mức lương ghi trên tin tuyển dụng mặc định là **Lương Gross** (trừ trường hợp doanh nghiệp có ghi chú rõ ràng là Lương Net). Doanh nghiệp đối tác của SmartHire cam kết đóng bảo hiểm xã hội (BHXH) trên 100% mức lương chính thức theo hợp đồng lao động.

### Q14. Lập trình viên mới vào công ty có được cấp máy tính không?
**Trả lời:** Đa số các đối tác công nghệ trên SmartHire đều có chính sách cấp thiết bị làm việc:
- Cấp **MacBook Pro** (chip M2/M3) hoặc laptop Windows dòng Business/Workstation cấu hình cao (tối thiểu 16GB RAM) cho nhân viên làm việc chính thức.
- Tại văn phòng đều trang bị màn hình ngoài 2K/4K và phụ kiện công thái học.

### Q15. Chính sách thưởng tháng 13 được tính như thế nào nếu tôi vào giữa năm?
**Trả lời:** Nếu bạn gia nhập công ty trong năm và có thời gian làm việc từ 06 tháng trở lên, bạn sẽ nhận được thưởng tháng 13 tính theo tỷ lệ số tháng làm việc thực tế trong năm tài chính:
$$\text{Tiền thưởng} = \frac{\text{Số tháng làm việc thực tế}}{12} \times \text{Mức lương cơ bản}$$

---

## 5. HỖ TRỢ KỸ THUẬT VÀ LIÊN HỆ (SUPPORT & CONTACT)

### Q16. Tôi cần liên hệ ai khi gặp sự cố kỹ thuật hoặc muốn phúc khảo điểm số?
**Trả lời:** Bạn có thể liên hệ bộ phận hỗ trợ của SmartHire qua các kênh:
- **Email Hỗ trợ chung:** `hotro@smarthire.vn`
- **Email Phúc khảo phỏng vấn:** `phuckhao@smarthire.vn`
- **Hotline:** 1900 6868 (Thứ 2 - Thứ 6, từ 08:30 đến 18:00)
- Hoặc gõ trực tiếp yêu cầu hỗ trợ vào khung Chatbot này, hệ thống sẽ kết nối với nhân viên trực ban.
