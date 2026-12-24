# CẨM NANG LUẬT LAO ĐỘNG, CÔNG THỨC LƯƠNG THUẾ VÀ CÔNG CỤ TRÊN WEBSITE SMARTHIRE
*(Tài liệu tổng hợp các quy định pháp luật lao động, công thức tính lương – thuế – bảo hiểm đang áp dụng trên hệ thống công cụ của SmartHire)*

---

## 1. CÔNG THỨC TÍNH LƯƠNG GROSS VÀ LƯƠNG NET

### 1.1. Khái niệm Lương Gross và Lương Net
- **Lương Gross (Lương gộp):** Tổng thu nhập hàng tháng người sử dụng lao động trả cho người lao động theo hợp đồng trước khi trừ các khoản đóng bảo hiểm bắt buộc (BHXH, BHYT, BHTN) và Thuế Thu nhập Cá nhân (TNCN). Theo quy chuẩn của SmartHire, mức lương hiển thị trên tin tuyển dụng mặc định là **Lương Gross** (trừ khi ghi chú riêng là Net).
- **Lương Net (Lương thực nhận):** Khoản tiền thực tế người lao động nhận được về tài khoản hàng tháng sau khi đã khấu trừ đầy đủ 10.5% bảo hiểm bắt buộc và tiền Thuế TNCN (nếu có).

### 1.2. Công thức quy đổi Lương Gross sang Lương Net chuẩn Vùng I Hà Nội
Trên công cụ [Tính lương Gross - Net](/tools/gross-net) của SmartHire, quá trình quy đổi từ **Lương Gross** sang **Lương Net** thực hiện qua 5 bước:

1. **Tính bảo hiểm bắt buộc người lao động đóng (tổng 10.5%):**
   - **Bảo hiểm xã hội (BHXH - 8%):** `min(Mức đóng BH, 46.800.000) × 8%` (trần 46.800.000 VNĐ tương ứng 20 lần mức lương cơ sở 2.340.000 VNĐ; mức đóng tối đa 3.744.000 VNĐ/tháng).
   - **Bảo hiểm y tế (BHYT - 1.5%):** `min(Mức đóng BH, 46.800.000) × 1.5%` (mức đóng tối đa 702.000 VNĐ/tháng).
   - **Bảo hiểm thất nghiệp (BHTN - 1%):** `min(Mức đóng BH, 99.200.000) × 1%` (trần Vùng I Hà Nội là 99.200.000 VNĐ tương ứng 20 lần lương tối thiểu Vùng I là 4.960.000 VNĐ; mức đóng tối đa 992.000 VNĐ/tháng).
   - `Tổng bảo hiểm NLĐ đóng = BHXH + BHYT + BHTN`.
2. **Tính thu nhập trước thuế:**
   - `Thu nhập trước thuế = Lương Gross - Tổng bảo hiểm NLĐ đóng`.
3. **Tính thu nhập tính thuế TNCN:**
   - `Tổng giảm trừ gia cảnh = 11.000.000 + (Số người phụ thuộc × 4.400.000)` VNĐ/tháng.
   - `Thu nhập tính thuế = max(0, Thu nhập trước thuế - Tổng giảm trừ gia cảnh)`.
4. **Tính Thuế Thu nhập Cá nhân (TNCN):**
   - Áp dụng **Biểu thuế lũy tiến từng phần 7 bậc** trên `Thu nhập tính thuế`.
5. **Tính Lương Net thực nhận:**
   - `Lương Net = Thu nhập trước thuế - Thuế TNCN`.

### 1.3. Quy đổi Lương Net sang Lương Gross và Chi phí Doanh nghiệp
- **Quy đổi ngược Net sang Gross:** Khi biết mức Lương Net mong muốn, hệ thống SmartHire áp dụng thuật toán tìm kiếm nhị phân (`Binary Search`) hội tụ chính xác sau 35 bước lặp để xác định mức Lương Gross tương ứng bảo đảm đúng số tiền thực nhận sau thuế và bảo hiểm.
- **Chi phí thực tế Người sử dụng lao động (Doanh nghiệp) chi trả:** Ngoài Lương Gross trả cho ứng viên, doanh nghiệp phải đóng thêm **21.5%** bảo hiểm bắt buộc:
  - **BHXH + TNLĐ-BNN (17.5%)** và **BHYT (3%)** tính trên trần 46.800.000 VNĐ (tổng 20.5% phần trần lương cơ sở).
  - **BHTN (1%)** tính trên trần 99.200.000 VNĐ tại Vùng I Hà Nội.
  - `Tổng chi phí doanh nghiệp = Lương Gross + Bảo hiểm doanh nghiệp đóng (21.5%)`.
- Bạn có thể tính thử ngay tại trang: [Công cụ tính lương Gross - Net](/tools/gross-net).

---

## 2. LUẬT THUẾ THU NHẬP CÁ NHÂN (TNCN) HIỆN HÀNH

### 2.1. Mức giảm trừ gia cảnh Thuế Thu nhập Cá nhân
Theo quy định pháp luật hiện hành áp dụng tại công cụ [Tính thuế TNCN](/tools/pit) của SmartHire:
- **Mức giảm trừ cho bản thân người nộp thuế:** `11.000.000 VNĐ/tháng` (`132.000.000 VNĐ/năm`).
- **Mức giảm trừ cho mỗi người phụ thuộc:** `4.400.000 VNĐ/tháng` (người phụ thuộc đã đăng ký mã số thuế và hồ sơ hợp lệ theo quy định).
- **Các khoản được trừ trước khi tính thuế:** Tiền đóng BHXH (8%), BHYT (1.5%), BHTN (1%) bắt buộc.

### 2.2. Biểu thuế lũy tiến từng phần 7 bậc
Thuế TNCN đối với thu nhập từ tiền lương, tiền công của cá nhân cư trú ký hợp đồng lao động từ 03 tháng trở lên được tính theo 7 bậc lũy tiến trên phần **Thu nhập tính thuế/tháng**:
1. **Bậc 1:** Đến 5.000.000 VNĐ ➔ Thuế suất **5%** (tối đa 250.000đ).
2. **Bậc 2:** Trên 5.000.000 đến 10.000.000 VNĐ ➔ Thuế suất **10%**.
3. **Bậc 3:** Trên 10.000.000 đến 18.000.000 VNĐ ➔ Thuế suất **15%**.
4. **Bậc 4:** Trên 18.000.000 đến 32.000.000 VNĐ ➔ Thuế suất **20%**.
5. **Bậc 5:** Trên 32.000.000 đến 52.000.000 VNĐ ➔ Thuế suất **25%**.
6. **Bậc 6:** Trên 52.000.000 đến 80.000.000 VNĐ ➔ Thuế suất **30%**.
7. **Bậc 7:** Trên 80.000.000 VNĐ ➔ Thuế suất **35%**.
- Trải nghiệm tính chi tiết từng bậc thuế tại: [Công cụ tính thuế Thu nhập Cá nhân](/tools/pit).

---

## 3. LUẬT BẢO HIỂM XÃ HỘI VÀ BẢO HIỂM THẤT NGHIỆP

### 3.1. Công thức tính Bảo hiểm Xã hội (BHXH) một lần
Theo quy định Luật Bảo hiểm xã hội tích hợp trên công cụ [Tính BHXH một lần](/tools/bhxh-one-time):
- **Công thức mức hưởng:**
  `Mức hưởng BHXH 1 lần = (1.5 × Số năm đóng trước năm 2014 + 2.0 × Số năm đóng từ năm 2014 trở đi) × Mức bình quân tiền lương tháng đóng BHXH`
- **Quy tắc làm tròn số tháng lẻ:** Nếu thời gian đóng có tháng lẻ thì từ 01 tháng đến 06 tháng được tính là 0.5 năm (nửa năm), từ 07 tháng đến 11 tháng được tính là 01 năm.
- Tra cứu ước tính mức hưởng tại: [Công cụ tính BHXH một lần](/tools/bhxh-one-time).

### 3.2. Luật Bảo hiểm Thất nghiệp (BHTN) — Điều kiện và Mức hưởng
Căn cứ theo Luật Việc làm tích hợp trên công cụ [Tính Bảo hiểm thất nghiệp](/tools/unemployment-insurance):
- **Điều kiện hưởng trợ cấp thất nghiệp:**
  - Đã đóng BHTN từ đủ **12 tháng trở lên** trong thời gian **24 tháng** trước khi chấm dứt hợp đồng lao động.
  - Đã nộp hồ sơ hưởng trợ cấp thất nghiệp tại Trung tâm Dịch vụ Việc làm trong thời hạn **03 tháng** kể từ ngày chấm dứt hợp đồng lao động.
  - Chưa tìm được việc làm sau 15 ngày kể từ ngày nộp hồ sơ (trừ một số trường hợp đặc thù theo luật định).
- **Mức hưởng trợ cấp BHTN hằng tháng:** Bằng **60%** mức bình quân tiền lương tháng đóng BHTN của **06 tháng liền kề** trước khi thất nghiệp (lưu ý mức tối đa theo trần luật định).
- **Thời gian được hưởng trợ cấp:**
  - Đóng đủ từ **12 tháng đến đủ 36 tháng**: được hưởng **03 tháng** trợ cấp thất nghiệp.
  - Sau đó, cứ đóng đủ thêm **12 tháng** thì được hưởng thêm **01 tháng** trợ cấp thất nghiệp, nhưng **tối đa không quá 12 tháng**.
- Tính chi tiết số tháng và số tiền trợ cấp tại: [Công cụ tính Bảo hiểm thất nghiệp](/tools/unemployment-insurance).

---

## 4. BỘ LUẬT LAO ĐỘNG 2019 VÀ NGHỊ ĐỊNH BẢO VỆ DỮ LIỆU CÁ NHÂN

### 4.1. Quy định về Thời gian Thử việc và Lương Thử việc (Bộ luật Lao động 2019)
- **Thời gian thử việc tối đa (Điều 25 BLLĐ 2019):**
  - Không quá **180 ngày** đối với công việc của người quản lý doanh nghiệp theo quy định của Luật Doanh nghiệp, Luật Quản lý, sử dụng vốn nhà nước đầu tư vào sản xuất, kinh doanh tại doanh nghiệp.
  - Không quá **60 ngày** đối với công việc có chức danh nghề nghiệp cần trình độ chuyên môn, kỹ thuật từ cao đẳng trở lên (phổ biến với các vị trí kỹ sư CNTT/IT).
  - Không quá **30 ngày** đối với công việc có chức danh nghề nghiệp cần trình độ chuyên môn, kỹ thuật trung cấp, công nhân kỹ thuật, nhân viên nghiệp vụ.
  - Không quá **06 ngày làm việc** đối với công việc khác.
- **Tiền lương trong thời gian thử việc (Điều 26 BLLĐ 2019):** Tiền lương của người lao động trong thời gian thử việc do hai bên thỏa thuận nhưng **ít nhất phải bằng 85% mức lương của công việc đó**.
- Chỉ được thử việc **01 lần** đối với một công việc.

### 4.2. Quy định về Làm thêm giờ (OT), Nghỉ phép năm và Bảo vệ Dữ liệu cá nhân
- **Tiền lương làm thêm giờ — Overtime (Điều 98 BLLĐ 2019):** Người lao động làm thêm giờ được trả lương tính theo đơn giá tiền lương hoặc tiền lương thực trả theo công việc đang làm như sau:
  - Vào ngày thường: ít nhất bằng **150%**.
  - Vào ngày nghỉ hằng tuần: ít nhất bằng **200%**.
  - Vào ngày nghỉ lễ, tết, ngày nghỉ có hưởng lương: ít nhất bằng **300%** (chưa kể tiền lương ngày lễ, tết, ngày nghỉ có hưởng lương đối với người lao động hưởng lương ngày).
  - Làm việc vào ban đêm (từ 22h hôm trước đến 06h hôm sau) được trả thêm ít nhất **30%** tiền lương; làm thêm giờ vào ban đêm còn được trả thêm **20%** tiền lương theo đơn giá ban ngày của ngày làm việc đó.
- **Nghỉ hằng năm — Phép năm (Điều 113, 114 BLLĐ 2019):** Người lao động làm việc đủ 12 tháng trong điều kiện bình thường được nghỉ **12 ngày làm việc** hưởng nguyên lương/năm; cứ đủ **05 năm** làm việc cho một người sử dụng lao động thì số ngày nghỉ hằng năm được tăng thêm tương ứng **01 ngày**.
- **Nghị định 13/2023/NĐ-CP về Bảo vệ dữ liệu cá nhân:** Nền tảng SmartHire chỉ thu thập và xử lý dữ liệu CV, thông tin liên hệ và dữ liệu phỏng vấn AI khi có sự đồng ý rõ ràng của ứng viên; ứng viên có quyền truy cập, chỉnh sửa, rút lại sự đồng ý và yêu cầu xóa dữ liệu cá nhân bất cứ lúc nào.

---

## 5. DANH SÁCH CÔNG CỤ VÀ TÍNH NĂNG TRÊN WEBSITE SMARTHIRE

### 5.1. Bộ công cụ Tính toán Lương, Thuế, Bảo hiểm và Tài chính cá nhân
Website SmartHire cung cấp miễn phí bộ công cụ tính toán trực tuyến dành cho ứng viên và nhân sự IT:
1. [Tính lương Gross - Net](/tools/gross-net): Quy đổi 2 chiều Gross ↔ Net chuẩn Vùng I Hà Nội, hiển thị phân rã bảo hiểm và thuế 7 bậc.
2. [Tính thuế Thu nhập Cá nhân (TNCN)](/tools/pit): Tính chi tiết thuế lũy tiến từng phần theo giảm trừ gia cảnh 11 triệu + 4.4 triệu/người phụ thuộc.
3. [Tính BHXH một lần](/tools/bhxh-one-time): Tính số tiền hưởng BHXH 1 lần theo số năm đóng trước và từ năm 2014.
4. [Tính Bảo hiểm thất nghiệp (BHTN)](/tools/unemployment-insurance): Tính mức trợ cấp 60% và số tháng được hưởng theo thời gian đóng BHTN.
5. [Tính lãi suất kép](/tools/compound-interest) & [Lập kế hoạch tiết kiệm](/tools/savings-plan): Mô phỏng tăng trưởng tài sản tích lũy định kỳ hàng tháng.
6. [Khám phá mức lương IT (Salary Insight)](/tools/salary-insight): Tham khảo dải lương thị trường CNTT theo vị trí và kinh nghiệm.

### 5.2. Công cụ Tạo CV, Phỏng vấn và Định hướng nghề nghiệp
1. [Thư viện mẫu CV IT chuẩn ATS](/cv-builder/templates), [Quản lý CV cá nhân](/cv-builder/manage), [Tải lên CV PDF/DOCX](/cv-builder/upload), [Tạo Cover Letter](/cv-builder/cover-letter) và [Hướng dẫn viết CV chuẩn](/cv-builder/guide).
2. [Bộ câu hỏi phỏng vấn IT](/tools/interview-questions): Tổng hợp câu hỏi kỹ thuật và hành vi theo từng vị trí Backend, Frontend, AI, DevOps.
3. [Trắc nghiệm tính cách MBTI](/tools/mbti) và [Trắc nghiệm đa trí thông minh MI](/tools/mi): Khám phá thế mạnh bản thân và định hướng nghề nghiệp IT phù hợp.
4. [Tìm kiếm việc làm IT](/jobs) và [Theo dõi việc làm đã ứng tuyển](/candidate/applications).

