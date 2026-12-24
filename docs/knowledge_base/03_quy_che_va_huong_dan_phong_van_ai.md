# QUY CHẾ VÀ HƯỚNG DẪN QUY TRÌNH PHỎNG VẤN TRỰC TUYẾN AI
*(Áp dụng cho Mô hình Trợ lý Phỏng vấn Thích ứng Socratic & Đánh giá Năng lực STAR trên SmartHire)*

---

## 1. TỔNG QUAN VỀ HỆ THỐNG PHỎNG VẤN TRỰC TUYẾN AI

### 1.1. Trợ lý Phỏng vấn AI Socratic là gì?
Hệ thống phỏng vấn trực tuyến của SmartHire không phải là một bài kiểm tra trắc nghiệm hay thu âm một chiều thụ động, mà là một **Trợ lý Phỏng vấn Hội thoại Đa phương thức Thông minh (Adaptive Socratic Voice Agent)**.
- **Tương tác giọng nói thời gian thực (Real-time Voice Pipeline):** Sử dụng công nghệ chuyển đổi Giọng nói sang Văn bản (Groq Whisper STT) và Tổng hợp giọng nói tự nhiên Tiếng Việt (Edge-TTS) với độ trễ thấp (< 1.2s).
- **Phương pháp phỏng vấn Socratic (Vấn đáp đào sâu):** Thay vì chỉ hỏi các câu hỏi lý thuyết sách vở cố định, Trợ lý AI sẽ lắng nghe câu trả lời của ứng viên và tự động đặt câu hỏi bám sát vào những gì ứng viên vừa trình bày (ví dụ: *"Bạn vừa nói bạn tối ưu câu truy vấn cơ sở dữ liệu giảm 50% độ trễ, bạn đã sử dụng chỉ mục gì và làm thế nào bạn đo lường được con số đó?"*).

### 1.2. Mục tiêu của vòng phỏng vấn AI
1. Đánh giá tính xác thực của các dự án và kỹ năng được kê khai trong CV.
2. Đánh giá tư duy giải quyết vấn đề, khả năng phản biện kỹ thuật và kỹ năng giao tiếp chuyên môn ngành CNTT.
3. Tạo cơ hội bình đẳng cho ứng viên thể hiện năng lực thực chiến mà không bị thiên kiến chủ quan (unconscious bias) của người phỏng vấn chi phối.

---

## 2. QUY CHUẨN THIẾT BỊ VÀ MÔI TRƯỜNG PHÒNG THI (PRE-INTERVIEW CHECKLIST)

### 2.1. Yêu cầu kỹ thuật bắt buộc
Trước khi bước vào phòng phỏng vấn trực tuyến, ứng viên cần chuẩn bị đầy đủ:
1. **Thiết bị:** Máy tính xách tay (Laptop) hoặc Máy tính để bàn (PC) có trang bị Webcam và Microphone hoạt động tốt. Không khuyến khích sử dụng điện thoại di động do hạn chế về tầm nhìn camera và góc hiển thị.
2. **Trình duyệt web:** Google Chrome hoặc Microsoft Edge phiên bản mới nhất (hỗ trợ WebRTC và Web Audio API).
3. **Đường truyền Internet:** Tốc độ kết nối tối thiểu: Download/Upload >= 10 Mbps (ưu tiên mạng dây hoặc Wi-Fi ổn định).
4. **Không gian phỏng vấn:**
   - Phòng kín, đủ ánh sáng chiếu trực diện vào khuôn mặt (không ngồi ngược sáng).
   - Môi trường yên tĩnh, không có tiếng ồn tạp âm từ đường phố hoặc TV.
   - Không có người khác xuất hiện trong khung hình hoặc hỗ trợ bằng lời nói trong suốt thời gian phỏng vấn.

### 2.2. Kiểm tra phần cứng tự động (System Diagnostic Test)
Khi truy cập liên kết phỏng vấn, hệ thống sẽ tự động thực hiện 3 bước kiểm tra:
- **Bước 1 (Camera Check):** Kiểm tra độ phân giải camera, nhận diện đủ khuôn mặt trong khung hình ellipse chuẩn.
- **Bước 2 (Mic & Speaker Check):** Thu âm 3 giây câu nói thử nghiệm và phát lại để ứng viên tự kiểm tra âm lượng.
- **Bước 3 (Network Latency Check):** Đo lường ping tới máy chủ SmartHire (khuyến nghị ping < 80ms).

---

## 3. CƠ CHẾ GIÁM SÁT GIAN LẬN THỜI GIAN THỰC (PROCTORING & GAZE TRACKING)

Để đảm bảo tính liêm chính học thuật và bảo vệ quyền lợi của những ứng viên trung thực, hệ thống kích hoạt engine giám sát tự động với các tiêu chí:

### 3.1. Các hành vi bị tính là vi phạm giám sát
1. **Rời mắt khỏi màn hình quá lâu (Gaze Deviation):** Thuật toán MediaPipe theo dõi hướng nhìn (gaze tracking). Nếu ứng viên liên tục liếc nhìn sang màn hình phụ, tài liệu giấy bên cạnh hoặc trần nhà quá 5 giây trong khi đang trả lời, hệ thống sẽ ghi nhận 1 lần cảnh báo.
2. **Xuất hiện nhiều hơn 1 người trong khung hình (Multi-person Detection):** Phát hiện có người ngồi cạnh nhắc bài.
3. **Vắng mặt khỏi khung hình (Absence):** Rời khỏi vị trí camera trong lúc phiên phỏng vấn đang diễn ra.
4. **Chuyển đổi Tab trình duyệt (Tab Switching):** Hệ thống phát hiện sự kiện mất tiêu điểm trình duyệt (`window.onblur`) khi ứng viên mở tab khác để tra cứu Google hoặc ChatGPT.
5. **Giọng nói phụ trợ lạ (Secondary Voice Detection):** Engine STT phát hiện giọng nói khác hỗ trợ gà bài ngoài giọng của ứng viên.

### 3.2. Chế tài xử lý vi phạm Proctoring
- **Vi phạm mức độ nhẹ (1 - 2 lần cảnh báo):** Hệ thống hiển thị hộp thoại nhắc nhở nhẹ nhàng trên màn hình: *"Vui lòng giữ ánh mắt hướng về màn hình và tập trung vào câu trả lời"*.
- **Vi phạm nghiêm trọng (> 3 lần vi phạm hoặc phát hiện gian lận rõ ràng):** Phiên phỏng vấn bị gắn cờ `PROCTORING_FLAGGED`, toàn bộ log vi phạm kèm trích xuất video sự cố sẽ được gửi thẳng tới HR của doanh nghiệp để đưa ra quyết định xử lý.

---

## 4. TIÊU CHÍ VÀ KHUNG CHẤM ĐIỂM RUBRIC STAR

Sau khi kết thúc buổi phỏng vấn (thường kéo dài 15 - 25 phút, gồm 5 - 7 câu hỏi), Trợ lý AI sẽ chuyển toàn bộ biên bản hội thoại (transcript) vào mô hình đánh giá theo chuẩn **STAR (Situation - Task - Action - Result)**:

### 4.1. Thang điểm Rubric chuẩn (Tổng điểm: 100 điểm)
| Tiêu chí thành phần | Trọng số | Mô tả đánh giá chi tiết |
| :--- | :---: | :--- |
| **Bối cảnh & Thách thức (Situation & Task)** | **20%** | Ứng viên có mô tả rõ ràng bài toán kinh doanh/kỹ thuật cần giải quyết hay không? Phạm vi và độ phức tạp của dự án có thực tế? |
| **Hành động & Kỹ thuật (Action & Tech Stack)** | **35%** | Ứng viên giải thích sâu sắc về lý do chọn giải pháp kỹ thuật, công nghệ áp dụng, kiến trúc hệ thống và cách xử lý sự cố. |
| **Kết quả định lượng (Result & Impact)** | **25%** | Kết quả đạt được có đo lường được bằng số liệu cụ thể (ví dụ: tăng 30% RPS, giảm 40% memory leak, phục vụ 100.000 DAU)? |
| **Tư duy phản biện & Giao tiếp (Communication & Problem Solving)** | **20%** | Cách lập luận mạch lạc, tự tin, trung thực khi thừa nhận điểm chưa biết và khả năng học hỏi thích ứng nhanh. |

### 4.2. Xếp loại năng lực đầu ra
- **Xuất sắc (>= 85 điểm):** Vượt trội về cả kiến thức chuyên sâu và kỹ năng thực chiến, được ưu tiên đề xuất Offer ngay.
- **Đạt yêu cầu (70 - 84 điểm):** Đạt chuẩn năng lực cho vị trí ứng tuyển, chuyển tiếp vào vòng gặp mặt trực tiếp với Giám đốc Kỹ thuật (CTO/Tech Lead).
- **Cần xem xét thêm (55 - 69 điểm):** Có nền tảng nhưng thiếu kinh nghiệm thực tế ở một số kỹ năng cốt lõi.
- **Chưa đạt (< 55 điểm):** Chưa đáp ứng được yêu cầu tối thiểu của vị trí tuyển dụng.

---

## 5. QUY ĐỊNH PHÚC KHẢO KẾT QUẢ PHỎNG VẤN (APPEAL POLICY)

- Ứng viên nhận được Báo cáo Đánh giá Năng lực (STAR Assessment Report) trong vòng **24 - 48 giờ làm việc** sau khi hoàn thành phỏng vấn.
- **Thời hạn gửi đơn phúc khảo:** Trong vòng **03 ngày làm việc** kể từ thời điểm nhận báo cáo điểm.
- **Quy trình phúc khảo:**
  1. Ứng viên gửi yêu cầu phúc khảo qua trang cá nhân hoặc email `phuckhao@smarthire.vn`, nêu rõ câu hỏi cảm thấy điểm số chưa phản ánh đúng năng lực.
  2. Hội đồng chuyên gia CNTT độc lập của SmartHire cùng HR doanh nghiệp sẽ cùng nghe lại bản ghi âm và transcript để chấm điểm lại.
  3. Kết quả phúc khảo là quyết định cuối cùng và được phản hồi bằng văn bản trong vòng **48 giờ làm việc**.
