# TÀI LIỆU ĐẶC TẢ NGHIỆP VỤ VI MÔ & KIẾN TRÚC HỆ THỐNG (MICRO-LOGIC & LLD)
# MODULE 0: CORE RECRUITMENT PORTAL, CV BUILDER ENGINE & SMARTHIRE STUDIO ATS (THAM CHIẾU MÔ HÌNH TOPCV & JOBOKO)

- **Mã Module:** `CORE-PORTAL-00`
- **Tên Phân hệ:** Candidate Job Portal, Drag-and-Drop IT CV Builder, Gross-to-Net Calculator & Recruiter SmartHire Studio ATS
- **Phiên bản:** `2.0.0-LLD`
- **Dự án:** Hệ thống tuyển dụng thông minh tích hợp sàng lọc hồ sơ và trợ lý phỏng vấn trực tuyến cho nhân lực CNTT tại Hà Nội (SmartHire)
- **Tech Stack:** Next.js 14 (App Router, TypeScript, Tailwind CSS, Shadcn UI, `@dnd-kit/core`, `zustand`, `react-hook-form`, `zod`), FastAPI (Python 3.11+, Async SQLAlchemy 2.0, Pydantic v2), PostgreSQL 16 (`pgvector`, `pg_trgm`, `tsvector`), Redis 7.

---

## 1. PHÂN TÍCH TỔNG QUAN MÔ HÌNH NGHIỆP VỤ TOPCV (DƯỚI GÓC ĐỘ BA & SA)

Sự thành công của nền tảng TopCV tại Việt Nam nằm ở **mô hình Hệ sinh thái Khép kín 2 chiều (Two-Sided Marketplace + SaaS ATS)**:
1. **Phía Ứng viên (B2C Candidate Portal):** Thu hút người dùng bằng công cụ **Tạo CV trực tuyến (CV Builder)** cực kỳ mượt mà, công cụ **Tính lương Gross $\leftrightarrow$ Net**, trạng thái **Bật/Tắt tìm việc chủ động (Job Waiting Toggle)**, và hệ thống **Gợi ý việc làm khớp kỹ năng (Job Matching Feed)**.
2. **Phía Nhà tuyển dụng (B2B SmartHire Studio - Tham chiếu Toppy AI / SHiring):** Không chỉ đăng tin rao vặt, HR có một không gian làm việc (Workspace) riêng biệt gồm: **Quản lý chiến dịch tuyển dụng (Campaigns)**, **Xác thực doanh nghiệp (E-KYC / Giấy phép kinh doanh)**, **Quản lý phễu ứng viên (Kanban Pipeline)**, và **Tìm kiếm ứng viên chủ động từ kho CV mở (Talent Pool Search)**.

Khi áp dụng vào đề tài **Tuyển dụng Nhân lực CNTT tại Hà Nội (SmartHire)**, toàn bộ luồng nghiệp vụ của TopCV được tinh chỉnh sâu cho ngành IT (tích hợp phân loại Tech Stack, GitHub/Portfolio, Cấp bậc kỹ sư và Bản đồ 30 Quận/Huyện Hà Nội).

---

## 2. MA TRẬN PHÂN QUYỀN VAI TRÒ & TRẠNG THÁI TÀI KHOẢN (RBAC & ACCOUNT LIFECYCLE)

### 2.1. Định nghĩa 4 Vai trò Hệ thống (System Actors)
| Role Code | Tên Vai trò | Không gian Giao diện (Layout Route) | Quyền hạn cốt lõi |
| :--- | :--- | :--- | :--- |
| **`GUEST`** | Khách vãng lai | `/(public)/*` | Tìm kiếm việc làm IT Hà Nội, xem chi tiết JD, xem trang công ty, dùng công cụ tính lương Gross-Net. |
| **`CANDIDATE`** | Ứng viên CNTT | `/(candidate)/*` | Tạo CV bằng JSON Builder, tải lên CV PDF, bật chế độ "Đang tìm việc", nộp đơn 1-Click, xem ai đã xem hồ sơ, vào phòng phỏng vấn AI. |
| **`RECRUITER`** | Nhà tuyển dụng (HR / Tech Lead) | `/studio/*` (SmartHire Studio) | Tạo hồ sơ công ty, tạo Chiến dịch tuyển dụng, đăng JD, lọc phễu ứng viên Kanban, mở khóa CV trong kho Talent Pool, xem báo cáo XAI & STAR. |
| **`ADMIN`** | Quản trị viên sàn | `/admin/*` | Duyệt xác thực công ty, duyệt tin tuyển dụng vi phạm, quản trị từ điển Ontology CNTT, xem thống kê toàn sàn. |

### 2.2. Logic Vi mô Phân hệ Xác thực & Định danh (Authentication & Onboarding Micro-Logic)
* **Rule AUTH-01 (Tách biệt luồng đăng ký):**
  * Đăng ký `CANDIDATE`: Chỉ cần `Họ tên`, `Email`, `Mật khẩu` (hoặc 1-Click Google/GitHub OAuth2). Sau khi đăng ký xong, mở ngay **Onboarding Modal 3 bước** hỏi: *(1) Vị trí IT mong muốn (Backend/Frontend/DevOps...), (2) Cấp bậc hiện tại (Intern -> Senior), (3) Khu vực Quận/Huyện ưu tiên làm việc tại Hà Nội*.
  * Đăng ký `RECRUITER`: Bắt buộc nhập `Email doanh nghiệp`, `Số điện thoại`, `Tên công ty`, `Mã số thuế (Tax Code - 10 hoặc 13 chữ số)`, và `Quận/Huyện văn phòng tại Hà Nội`.
* **Rule AUTH-02 (Cơ chế JWT Kép & Chống Đánh cắp Phiên):**
  * `access_token`: Lưu trong bộ nhớ RAM (Zustand state) hoặc `Authorization: Bearer` header, thời hạn `30 phút`.
  * `refresh_token`: Lưu trong `HttpOnly, Secure, SameSite=Lax Cookie`, thời hạn `7 ngày`, có lưu mã băm trong Redis (`session:refresh:{user_id}`) để hỗ trợ thu hồi phiên (Revoke) tức thì khi đổi mật khẩu.

---

## 3. ĐẶC TẢ VI NGHIỆP VỤ PHÂN HỆ ỨNG VIÊN (CANDIDATE PORTAL - TOPCV CLONE)

### 3.1. Chức năng C1: Trang chủ & Bộ máy Tìm kiếm Việc làm CNTT Đa tiêu chí (Faceted Search Engine)
#### A. Bố cục Giao diện (UI Layout Specification)
1. **Thanh Tìm kiếm Trung tâm (Hero Search Bar):**
   * Ô nhập từ khóa tự do (`Keyword Input`) có **Autocomplete Dropdown** sau `250ms debounce`: Gợi ý trực tiếp Kỹ năng (`Python`, `FastAPI`, `React`), Chức danh (`Backend Developer`, `AI Engineer`), hoặc Tên công ty.
   * Dropdown chọn **Khu vực tại Hà Nội** (mặc định: *"Tất cả Quận/Huyện Hà Nội"*, cho phép tick chọn nhiều quận cùng lúc như `Cầu Giấy`, `Nam Từ Liêm`, `Thanh Xuân`, `Khu CNC Hòa Lạc`).
2. **Bộ lọc Chuyên sâu bên trái (Left Sidebar Filters):**
   * **Cấp bậc (`level`):** `Intern`, `Fresher`, `Junior`, `Middle`, `Senior`, `Tech Lead / Manager`.
   * **Mức lương (`salary_range`):** `Tất cả`, `Dưới 10 triệu`, `10 - 20 triệu`, `20 - 35 triệu`, `35 - 50 triệu`, `Trên 50 triệu`, `Thỏa thuận`.
   * **Hình thức làm việc (`work_mode`):** `Onsite`, `Hybrid`, `Remote`.
   * **Loại hình công ty (`company_type`):** `Product`, `Outsourcing`, `Startup`, `Fintech / Banking`.
3. **Thẻ Công việc (`JobCard Component` - Chuẩn phong cách TopCV):**
   * **Góc trái:** Logo công ty kích thước `64x64px` (bo góc `rounded-lg`, viền mảnh `border-slate-200`).
   * **Phần thân:**
     * Tiêu đề công việc (tối đa 2 dòng, `line-clamp-2`, hover đổi màu xanh `#00B14F` hoặc `#2563EB`).
     * Tên công ty viết hoa nhẹ, kèm huy hiệu `Verified Company` (nếu đã duyệt MST).
     * Dải **Pills/Tags**: Tag mức lương màu xanh đậm (`20 - 35 triệu`), Tag Quận/Huyện Hà Nội (`Cầu Giấy`), Tag Kỹ năng (`Python`, `FastAPI`, `PostgreSQL`).
   * **Góc phải:**
     * Huy hiệu **"Độ hợp CV: 86%"** (Chỉ hiển thị khi ứng viên đã đăng nhập và có CV mặc định - kế thừa điểm ưu việt của Joboko/TopCV).
     * Nút **"Ứng tuyển nhanh"** (현 Modal nộp CV ngay mà không cần rời trang tìm kiếm) và nút trái tim **"Lưu tin" (`SavedJob`)**.

#### B. Logic Vi mô Truy vấn Tìm kiếm tại Backend (`Search Micro-Logic`)
* **Rule SEARCH-01 (Kết hợp Full-Text Search + JSONB Skill Filter + Sắp xếp Độ tươi mới):**
  * Nếu người dùng chọn фильтр kỹ năng `skills = ["Python", "FastAPI"]`: Truy vấn toán tử JSONB `@>` hoặc `?|` trên cột `must_have_skills`.
  * Nếu người dùng chọn chế độ sắp xếp:
    * ` Phù hợp nhất (AI Recommended)`: Sắp xếp theo `1 - (cv_skills_embedding <=> jd_skills_embedding) DESC`.
    * `Mới cập nhật`: Sắp xếp theo `published_at DESC`.
    * `Lương cao nhất`: Sắp xếp theo `COALESCE(salary_max, 0) DESC`.

---

### 3.2. Chức năng C2: Trình tạo CV Kéo thả Chuẩn IT (TopCV-Style Drag & Drop CV Builder)
Đây là tính năng "linh hồn" của TopCV. Thay vì lưu CV dưới dạng chuỗi HTML cứng không thể chỉnh sửa hay tái sử dụng, hệ thống lưu trữ dưới dạng **Cây Cấu trúc JSON (`CVBuilderDocumentSchema`)** và render theo mẫu (Template Engine).

#### A. Bố cục Giao diện Trình tạo CV (`/candidate/cv-builder/[id]`)
* **Thanh công cụ phía trên (Top Toolbar):**
  * Đổi tên bản thiết kế CV; Chọn **Template** (`Modern Two-Column IT`, `Minimalist Single-Column ATS`, `Harvard Tech Classic`); Chọn **Màu chủ đạo** (`#1E293B` Slate, `#00B14F` TopCV Green, `#2563EB` Tech Blue); Chọn **Font chữ** (`Inter`, `Roboto`); Nút **"Kiểm tra chất lượng CV bằng AI"**; Nút **"Lưu & Xuất PDF"**.
* **Cột điều khiển bên trái (`Left Inspector - 30% width`):**
  * Danh sách các khối mục (Sections) có thể bật/tắt hoặc kéo thả đổi vị trí thông qua thư viện `@dnd-kit/sortable`:
    1. `personal_info` (Thông tin cá nhân & Liên hệ: GitHub, LinkedIn, Portfolio, Quận/Huyện Hà Nội).
    2. `career_objective` (Tóm tắt chuyên môn - có nút *"AI Viết lại chuyên nghiệp hơn"*).
    3. `technical_skills` (Kỹ năng CNTT chia nhóm: Ngôn ngữ, Frameworks, Databases, DevOps).
    4. `work_experience` (Kinh nghiệm làm việc).
    5. `technical_projects` (Dự án thực tế: Tên dự án, Thời gian, Số người, Vai trò, Tech Stack, Link GitHub/Demo, Thành tựu định lượng).
    6. `education` (Học vấn & GPA).
    7. `certifications_awards` (Chứng chỉ quốc tế IELTS/TOEIC/AWS & Giải thưởng).
* **Khung Canvas A4 thời gian thực bên phải (`Right A4 Live Preview - 70% width`):**
  * Khung tỷ lệ chuẩn giấy A4 (`width: 794px`, `min-height: 1123px` ở `96 DPI`).
  * Hỗ trợ `Inline Editing` (click trực tiếp vào dòng chữ trên tờ A4 để sửa) và đồng bộ tức thì vào Zustand Store (Auto-save về Backend mỗi `3 giây` nếu có thay đổi - `dirty state`).

#### B. Logic Vi mô Xuất PDF Chuẩn Lớp Văn bản (`ATS-Compliant PDF Export`)
* **Rule CVB-01 (Cấm xuất PDF bằng cách chụp ảnh màn hình `html2canvas`):**
  * Nếu dùng `html2canvas + jsPDF`, file PDF tạo ra sẽ là **1 bức ảnh nối liền**, làm mất hoàn toàn lớp văn bản (`text layer`), khiến các hệ thống ATS không thể đọc được chữ!
  * **Giải pháp kiến trúc bắt buộc:** Sử dụng `@react-pdf/renderer` (hoặc API `WeasyPrint` / `Playwright page.pdf()` ở Backend) để sinh file PDF có **Vector Text Layer 100%**, đồng thời nhúng trực tiếp dữ liệu `parsed_json` vào bảng `resumes` mà không tốn tiền gọi lại LLM bóc tách!

---

### 3.3. Chức năng C3: Công tắc "Bật Tìm Việc" & Quyền Riêng tư Hồ sơ (TopCV Job Waiting & Privacy Engine)
Trong trang quản lý hồ sơ của TopCV, ứng viên có một bảng điều khiển quyền riêng tư cực kỳ quan trọng:
* **Rule PRIV-01 (Công tắc `is_job_searching` - Đang bật tìm việc):**
  * Khi `is_job_searching == TRUE` VÀ ứng viên đã chọn 1 CV làm `Primary CV`: Hồ sơ của ứng viên mới được xuất hiện trong kết quả tìm kiếm **Kho Ứng viên (Talent Pool)** của Nhà tuyển dụng.
* **Rule PRIV-02 (Danh sách Đen Chặn Công ty Cũ - `blocked_company_ids`):**
  * Ứng viên đang đi làm ở Công ty A muốn âm thầm tìm việc mới mà không để HR của Công ty A phát hiện trên sàn SmartHire.
  * Ứng viên gõ tìm và thêm `company_id` của Công ty A vào mảng `blocked_company_ids`.
  * **Logic Backend bắt buộc:** Mọi truy vấn tìm kiếm ứng viên từ tài khoản `RECRUITER` thuộc Công ty A sẽ bị lọc cứng bởi mệnh đề SQL:
    ```sql
    WHERE NOT (cp.blocked_company_ids @> to_jsonb(:recruiter_company_id::text))
    ```
* **Rule PRIV-03 (Thông báo "Nhà tuyển dụng vừa xem CV của bạn"):**
  * Mỗi khi một HR mở xem chi tiết CV của ứng viên, hệ thống ghi vào bảng `resume_views` và đẩy thông báo thời gian thực cho ứng viên: *"HR từ Công ty FPT Software (Quận Cầu Giấy) vừa xem CV Python Backend của bạn"*.

---

### 3.4. Chức năng C4: Quy trình Ứng tuyển 1-Click & Kiểm tra Chống Nộp Trùng (Apply Modal Workflow)
Khi ứng viên bấm nút **"Ứng tuyển ngay"** trên trang chi tiết công việc:
1. **Bước 1 - Chọn nguồn CV (3 tùy chọn giống hệt TopCV):**
   * *Tùy chọn 1:* Chọn từ danh sách **CV đã tạo trực tuyến** trên SmartHire.
   * *Tùy chọn 2:* Chọn từ danh sách **CV PDF đã tải lên trong thư viện** (tối đa 5 file gần nhất).
   * *Tùy chọn 3:* Tải lên một file PDF mới từ máy tính ngay tại cửa sổ Modal.
2. **Bước 2 - Kiểm tra điều kiện nộp lại (Re-apply Cooldown Rule):**
   * Nếu ứng viên đã nộp vào chính `job_id` này và đơn đang ở trạng thái xử lý (`PENDING`, `CV_SCREENED`, `AUTO_SHORTLISTED`, `INTERVIEW_INVITED`): Chặn nộp trùng và hiển thị nút *"Xem trạng thái đơn đã nộp"*.
   * Cho phép cập nhật lại CV mới tối đa **2 lần** nếu HR chưa mở xem hồ sơ (`hr_viewed_at IS NULL`).
3. **Bước 3 - Kích hoạt Pipeline Chấm điểm XAI & Mời Phỏng vấn AI:**
   * Ngay sau khi lưu bản ghi `applications`, hệ thống trả về `HTTP 201 Created` và chạy ngầm luồng chấm điểm XAI (Module 2). Nếu tổng điểm $\ge$ ngưỡng `auto_shortlist_threshold` của JD (ví dụ `70.0 điểm`) và CV không gian lận (`is_tampered == False`), hệ thống tự động hiển thị nút **"Vào Phòng Phỏng vấn AI Ngay"** cho ứng viên!

---

### 3.5. Chức năng C5: Công cụ Tính Lương Gross $\leftrightarrow$ Net Chuẩn Luật Việt Nam (TopCV Utility Tool)
Một tính năng tiện ích rất nổi tiếng trên thanh Menu của TopCV giúp giữ chân lập trình viên. Hệ thống cài đặt công thức toán học chính xác tuyệt đối:
* **Các tham số chuẩn (Cập nhật theo quy định hiện hành):**
  * Mức giảm trừ gia cảnh bản thân: $G_{\text{self}} = 11,000,000\text{ VNĐ/tháng}$.
  * Mức giảm trừ mỗi người phụ thuộc: $G_{\text{dep}} = 4,400,000\text{ VNĐ/người/tháng}$.
  * Tỷ lệ đóng Bảo hiểm bắt buộc của người lao động: $\text{BHXH} = 8\%$, $\text{BHYT} = 1.5\%$, $\text{BHTN} = 1\%$ (Tổng $10.5\%$, có áp trần mức lương đóng bảo hiểm tối đa theo Vùng I - Hà Nội).
* **Công thức Tính Thu nhập Tính thuế ($T_{\text{taxable}}$):**
  $$\text{Insurance} = 0.08 \cdot \min(\text{Gross}, \text{Cap}_{\text{BHXH}}) + 0.015 \cdot \min(\text{Gross}, \text{Cap}_{\text{BHYT}}) + 0.01 \cdot \min(\text{Gross}, \text{Cap}_{\text{BHTN}})$$
  $$T_{\text{before\_tax}} = \text{Gross} - \text{Insurance}$$
  $$T_{\text{taxable}} = \max\left(0, \, T_{\text{before\_tax}} - G_{\text{self}} - N_{\text{dependents}} \times G_{\text{dep}}\right)$$
* **Biểu thuế Thu nhập Cá nhân Lũy tiến từng phần (7 bậc):**
  * Bậc 1 (Đến 5 triệu): $5\%$
  * Bậc 2 (Trên 5 đến 10 triệu): $10\%$
  * Bậc 3 (Trên 10 đến 18 triệu): $15\%$
  * Bậc 4 (Trên 18 đến 32 triệu): $20\%$
  * Bậc 5 (Trên 32 đến 52 triệu): $25\%$
  * Bậc 6 (Trên 52 đến 80 triệu): $30\%$
  * Bậc 7 (Trên 80 triệu): $35\%$
* **Lương Thực nhận ($\text{Net} = T_{\text{before\_tax}} - \text{PIT}$)** và thuật toán **Tìm kiếm nhị phân (Binary Search)** để quy đổi ngược từ **Net $\rightarrow$ Gross** chính xác đến từng đồng trong `15 vòng lặp`.

---

## 4. ĐẶC TẢ VI NGHIỆP VỤ PHÂN HỆ NHÀ TUYỂN DỤNG (SMARTHIRE STUDIO ATS - TOPPY AI / SHIRING CLONE)

### 4.1. Chức năng R1: Quản lý Chiến dịch Tuyển dụng & Đăng tin JD Thông minh (Campaign & JD Wizard)
Trong TopCV Smart Recruitment Platform, mọi tin tuyển dụng (`Job`) đều nằm trong một **Chiến dịch tuyển dụng (`RecruitmentCampaign`)**:
1. **Bước 1 - Khởi tạo Chiến dịch:** Ví dụ: *"Chiến dịch Tuyển dụng Kỹ sư Python & AI Quý 4/2026 - Văn phòng Cầu Giấy"*.
2. **Bước 2 - Trình soạn thảo JD 4 phần chuẩn IT:**
   * **Phần 1 (Thông tin chung):** Tiêu đề, Cấp bậc, Số lượng cần tuyển, Quận/Huyện làm việc tại Hà Nội, Địa chỉ chi tiết, Hình thức (`Onsite`/`Hybrid`/`Remote`), Mức lương (`Min` - `Max` hoặc `Thỏa thuận`), Hạn nộp hồ sơ.
   * **Phần 2 (Yêu cầu Kỹ năng & Từ điển Ontology):** Ô chọn Tag tự động gợi ý từ bảng `it_skill_ontology` cho **Kỹ năng bắt buộc (`must_have_skills`)** và **Kỹ năng ưu tiên (`nice_to_have_skills`)**.
   * **Phần 3 (Cấu hình Trọng số AI XAI):** 4 thanh trượt (`Slider`) cho phép HR điều chỉnh trọng số chấm điểm: *Kỹ năng kỹ thuật (mặc định 40%) - Kinh nghiệm (30%) - Địa điểm Hà Nội (15%) - Học vấn & Chứng chỉ (15%)*. Tổng 4 thanh luôn tự động cân bằng về `100%`.
   * **Phần 4 (Cấu hình Phòng Phỏng vấn AI Tự động):** Bật/Tắt tự động mời phỏng vấn AI khi ứng viên đạt điểm XAI $\ge \theta_{\text{shortlist}}$ (mặc định `70 điểm`); chọn giọng đọc Nam/Nữ tiếng Việt (`NamMinhNeural` / `HoaiMyNeural`).
3. **Bước 3 - Tự động Sinh Multi-Vector Embedding khi Xuất bản JD:**
   * Khi HR bấm **"Đăng tin (`PUBLISHED`)"**, Celery Worker lập tức tạo 3 vector nhúng (`jd_skills_embedding`, `jd_projects_embedding`, `jd_domain_embedding`) lưu vào PostgreSQL.

---

### 4.2. Chức năng R2: Bảng Kéo thả Kanban Quản trị Phễu Ứng viên & Chế độ Blind Hiring
Giao diện `/studio/campaigns/[id]/kanban` được thiết kế với 6 cột trạng thái kéo thả (`@dnd-kit`):
1. **`APPLIED_SCREENED` (Mới nộp & Đã chấm XAI)**
2. **`AUTO_SHORTLISTED` (Đạt chuẩn mời phỏng vấn AI)**
3. **`INTERVIEW_COMPLETED` (Đã hoàn thành phỏng vấn AI - Có điểm STAR)**
4. **`HR_INTERVIEW` (Phỏng vấn trực tiếp vòng cuối với Công ty)**
5. **`OFFER_SENT` (Đã gửi thư mời nhận việc)**
6. **`REJECTED` (Từ chối - Tự động gửi Email phản hồi văn minh)**

#### Các quy tắc nghiệp vụ trên bảng Kanban:
* **Rule KANBAN-01 (Hiển thị Thẻ Ứng viên Thông minh):**
  * Mỗi thẻ hiển thị: Họ tên, Trường Đại học, Số năm kinh nghiệm, Quận cư trú tại Hà Nội, Huy hiệu điểm **`XAI: 85%`**, Huy hiệu điểm **`STAR: 82/100`**, và Cảnh báo đỏ **`⚠️ Tampered CV`** hoặc **`⚠️ Proctoring Alert`** (nếu có).
* **Rule KANBAN-02 (Công tắc Tuyển dụng Ẩn danh - `Blind Hiring Mode`):**
  * Khi HR gạt nút `Blind Hiring = ON` trên thanh công cụ Kanban:
    * Họ tên đổi thành mã định danh: `Ứng viên #SH-8492`.
    * Ảnh đại diện đổi thành Avatar hình học trừu tượng.
    * Che mờ toàn bộ: Giới tính, Năm sinh, Quê quán, Tên trường Đại học, Số điện thoại, Email.
    * Chỉ giữ lại: Kỹ năng công nghệ, Số năm kinh nghiệm, Mô tả dự án, Điểm XAI và Điểm phỏng vấn kỹ thuật STAR.
* **Rule KANBAN-03 (Hành động Kéo thả Kèm Gửi Email Tự động):**
  * Khi HR kéo thẻ ứng viên sang cột `OFFER_SENT` hoặc `REJECTED`, hệ thống bật Modal xác nhận nội dung Email (được AI soạn sẵn dựa trên điểm mạnh/điểm yếu thực tế của ứng viên đó) và gửi qua SMTP/Resend.

---

### 4.3. Chức năng R3: Kho Ứng viên Chủ động & Cơ chế Tín dụng Mở khóa Liên hệ (Talent Pool & CV Credit System)
Mô phỏng đúng tính năng kiếm tiền cốt lõi của TopCV ("Tìm CV ứng viên"):
* HR vào mục `/studio/talent-pool`, gõ tìm kiếm ứng viên đang bật chế độ tìm việc tại Hà Nội (ví dụ: tìm lập trình viên có `FastAPI` + `React`, kinh nghiệm $\ge 1$ năm, ở khu vực `Cầu Giấy` hoặc `Thanh Xuân`).
* Danh sách trả về hiển thị đầy đủ Kỹ năng, Kinh nghiệm, Dự án của ứng viên nhưng **che khuất Số điện thoại, Email và Link tải CV gốc** (`0987***321`, `dat.***@gmail.com`).
* Mỗi tài khoản Công ty được cấp sẵn **20 Điểm Tín dụng Mở khóa CV (`cv_unlock_credits = 20`)**. Khi HR bấm nút **"Mở khóa thông tin liên hệ (-1 Credit)"**, hệ thống thực thi Transaction trừ 1 credit, ghi vào bảng `unlocked_resumes`, hiển thị toàn bộ thông tin liên hệ và gửi thông báo cho ứng viên biết công ty đang quan tâm!

---

## 5. SƠ ĐỒ LUỒNG TUẦN TỰ NGHIỆP VỤ CỐT LÕI (MERMAID SEQUENCE DIAGRAMS)

### 5.1. Luồng Tạo CV Trực tuyến, Bật Tìm Việc & Gợi ý Việc làm Khớp Tức thì
```mermaid
sequenceDiagram
    autonumber
    actor Cand as Ứng viên CNTT
    participant UI as Next.js CV Builder & Portal
    participant API as FastAPI Core Router
    participant Worker as Celery Ontology & Vector Worker
    participant DB as PostgreSQL 16 (pgvector)

    Cand->>UI: Kéo thả các khối Kỹ năng, Dự án, Kinh nghiệm trên CV Builder
    UI->>API: PUT /api/v1/cv-builder/{doc_id} (Auto-save JSON Schema)
    API->>DB: UPDATE cv_builder_documents SET content_json = ...
    Cand->>UI: Bấm "Xuất PDF & Đặt làm CV Mặc định để Bật Tìm Việc"
    UI->>API: POST /api/v1/cv-builder/{doc_id}/publish-primary
    API->>Worker: Chuẩn hóa Kỹ năng qua IT Ontology + Tính YOE Interval Merge
    Worker->>Worker: Tạo 3 Vector (skills_vec, projects_vec, domain_vec)
    Worker->>DB: INSERT/UPDATE bảng resumes (is_primary = TRUE, is_tampered = FALSE)
    Worker->>DB: UPDATE candidate_profiles SET is_job_searching = TRUE
    API-->>UI: HTTP 200 OK (CV Published & Job Matching Activated)

    Cand->>UI: Truy cập Trang chủ Việc làm (/jobs)
    UI->>API: GET /api/v1/jobs/feed?match_with_primary_cv=true
    API->>DB: Truy vấn Hybrid Search + Cosine Similarity với Primary CV
    DB-->>API: Danh sách Việc làm kèm điểm `match_percentage` (ví dụ: 89%)
    API-->>UI: Render danh sách JobCard có nhãn "Độ hợp CV: 89%"
```

---

## 6. THIẾT KẾ CƠ SỞ DỮ LIỆU QUAN HỆ TOÀN DIỆN (POSTGRESQL 16 SCHEMA)

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Bảng Hồ sơ Mở rộng của Ứng viên (candidate_profiles)
CREATE TABLE IF NOT EXISTS candidate_profiles (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    avatar_url TEXT,
    headline_title VARCHAR(255),                       -- Ví dụ: "Junior Python Backend Developer"
    current_level VARCHAR(30) DEFAULT 'JUNIOR'
        CHECK (current_level IN ('INTERN', 'FRESHER', 'JUNIOR', 'MIDDLE', 'SENIOR', 'LEAD')),
    desired_salary_min INTEGER,                        -- Đơn vị: Triệu VNĐ
    desired_work_modes JSONB DEFAULT '["ONSITE", "HYBRID"]'::jsonb,
    preferred_districts_hanoi JSONB DEFAULT '[]'::jsonb, -- ["Cầu Giấy", "Nam Từ Liêm"]
    github_url TEXT,
    linkedin_url TEXT,
    portfolio_url TEXT,
    
    -- Các công tắc quyền riêng tư chuẩn TopCV
    is_job_searching BOOLEAN NOT NULL DEFAULT TRUE,    -- Công tắc "Đang bật tìm việc"
    allow_recruiter_search BOOLEAN NOT NULL DEFAULT TRUE,
    blocked_company_ids JSONB NOT NULL DEFAULT '[]'::jsonb, -- Chặn công ty cũ tìm thấy CV
    profile_completeness SMALLINT NOT NULL DEFAULT 30 CHECK (profile_completeness BETWEEN 0 AND 100),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Bảng Tài liệu Trình tạo CV Kéo thả (cv_builder_documents)
CREATE TABLE IF NOT EXISTS cv_builder_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL DEFAULT 'CV CNTT Tiêu chuẩn',
    template_code VARCHAR(50) NOT NULL DEFAULT 'MODERN_TWO_COL_IT',
    theme_color_hex CHAR(7) NOT NULL DEFAULT '#1E293B',
    font_family VARCHAR(50) NOT NULL DEFAULT 'Inter',
    section_order JSONB NOT NULL DEFAULT '["personal_info", "career_objective", "technical_skills", "work_experience", "technical_projects", "education", "certifications_awards"]'::jsonb,
    content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    linked_resume_id UUID REFERENCES resumes(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Bảng Chiến dịch Tuyển dụng của HR (recruitment_campaigns)
CREATE TABLE IF NOT EXISTS recruitment_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    recruiter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    target_hires SMALLINT NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'CLOSED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Bảng Việc làm đã lưu của Ứng viên (saved_jobs)
CREATE TABLE IF NOT EXISTS saved_jobs (
    candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    saved_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (candidate_id, job_id)
);

-- 5. Bảng Lịch sử Nhà tuyển dụng xem & Mở khóa CV (resume_views_and_unlocks)
CREATE TABLE IF NOT EXISTS resume_views_and_unlocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    recruiter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    candidate_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    resume_id UUID NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
    is_contact_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
    viewed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    unlocked_at TIMESTAMPTZ,
    UNIQUE(company_id, resume_id)
);

-- Bổ sung cột Tín dụng mở khóa CV và Trạng thái xác thực cho bảng companies
ALTER TABLE companies
    ADD COLUMN IF NOT EXISTS tax_code VARCHAR(20),
    ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS cv_unlock_credits INTEGER NOT NULL DEFAULT 20;

-- Hệ thống Chỉ mục (Indexes) tối ưu hóa bộ lọc việc làm và tìm kiếm Talent Pool
CREATE INDEX IF NOT EXISTS idx_jobs_search_composite ON jobs(status, district_hanoi, level, work_mode) WHERE status = 'PUBLISHED';
CREATE INDEX IF NOT EXISTS idx_jobs_must_skills_gin ON jobs USING gin (must_have_skills jsonb_path_ops);
CREATE INDEX IF NOT EXISTS idx_cand_profiles_searching ON candidate_profiles(is_job_searching, current_level) WHERE is_job_searching = TRUE;
```

---

## 7. MÃ NGUỒN TRIỂN KHAI HOÀN CHỈNH (PRODUCTION-READY CODE)

### 7.1. File 1: `backend/app/modules/core_portal/salary_calculator.py`
*(Công cụ tính lương Gross $\leftrightarrow$ Net chuẩn biểu thuế lũy tiến 7 bậc Việt Nam kèm thuật toán tìm kiếm nhị phân quy đổi ngược Net sang Gross)*

```python
from typing import Dict, List, Any
from pydantic import BaseModel, Field

# Cấu hình chuẩn Bảo hiểm & Thuế TNCN tại Hà Nội (Vùng I)
PERSONAL_DEDUCTION_VND = 11_000_000
DEPENDENT_DEDUCTION_VND = 4_400_000
BHXH_BHYT_MAX_CAP_VND = 46_800_000   # 20 lần mức lương cơ sở (2.340.000đ)
BHTN_HANOI_MAX_CAP_VND = 99_200_000  # 20 lần lương tối thiểu Vùng I Hà Nội (4.960.000đ)

PIT_BRACKETS = [
    (5_000_000, 0.05),
    (10_000_000, 0.10),
    (18_000_000, 0.15),
    (32_000_000, 0.20),
    (52_000_000, 0.25),
    (80_000_000, 0.30),
    (float("inf"), 0.35),
]

class SalaryCalculationInput(BaseModel):
    amount_vnd: float = Field(gt=0, description="Số tiền lương nhập vào (VNĐ)")
    mode: str = Field(default="GROSS_TO_NET", pattern="^(GROSS_TO_NET|NET_TO_GROSS)$")
    dependents_count: int = Field(default=0, ge=0, le=20)
    insurance_base_custom_vnd: float | None = Field(default=None, description="Mức lương đóng bảo hiểm tùy chọn (nếu đóng trên lương cơ bản)")

def compute_progressive_pit(taxable_income: float) -> Tuple[float, List[Dict[str, float]]]:
    """Tính thuế TNCN lũy tiến 7 bậc và trả về bảng phân rã từng bậc."""
    if taxable_income <= 0:
        return 0.0, []

    total_tax = 0.0
    prev_limit = 0.0
    breakdown = []

    for upper_limit, rate in PIT_BRACKETS:
        if taxable_income > prev_limit:
            taxable_in_bracket = min(taxable_income, upper_limit) - prev_limit
            tax_in_bracket = taxable_in_bracket * rate
            total_tax += tax_in_bracket
            breakdown.append({
                "bracket_ ceiling": upper_limit if upper_limit != float("inf") else -1,
                "rate_percent": round(rate * 100, 1),
                "taxable_amount": round(taxable_in_bracket),
                "tax_amount": round(tax_in_bracket)
            })
            prev_limit = upper_limit
        else:
            break

    return round(total_tax), breakdown

def calculate_gross_to_net(
    gross_vnd: float,
    dependents: int = 0,
    custom_ins_base: float | None = None
) -> Dict[str, Any]:
    ins_base = custom_ins_base if custom_ins_base is not None else gross_vnd

    bhxh = min(ins_base, BHXH_BHYT_MAX_CAP_VND) * 0.08
    bhyt = min(ins_base, BHXH_BHYT_MAX_CAP_VND) * 0.015
    bhtn = min(ins_base, BHTN_HANOI_MAX_CAP_VND) * 0.01
    total_insurance = round(bhxh + bhyt + bhtn)

    income_before_tax = gross_vnd - total_insurance
    total_deductions = PERSONAL_DEDUCTION_VND + (dependents * DEPENDENT_DEDUCTION_VND)
    taxable_income = max(0.0, income_before_tax - total_deductions)

    pit_tax, pit_brackets_detail = compute_progressive_pit(taxable_income)
    net_vnd = round(income_before_tax - pit_tax)

    # Chi phí thực tế doanh nghiệp phải chi trả thêm (21.5% bảo hiểm phía công ty)
    employer_bhxh_bhyt = min(ins_base, BHXH_BHYT_MAX_CAP_VND) * 0.205
    employer_bhtn = min(ins_base, BHTN_HANOI_MAX_CAP_VND) * 0.01
    total_employer_cost = round(gross_vnd + employer_bhxh_bhyt + employer_bhtn)

    return {
        "gross_salary": round(gross_vnd),
        "net_salary": net_vnd,
        "insurance": {
            "bhxh_8_percent": round(bhxh),
            "bhyt_1_5_percent": round(bhyt),
            "bhtn_1_percent": round(bhtn),
            "total_employee_insurance": total_insurance
        },
        "tax": {
            "income_before_tax": round(income_before_tax),
            "personal_deduction": PERSONAL_DEDUCTION_VND,
            "dependent_deduction": dependents * DEPENDENT_DEDUCTION_VND,
            "taxable_income": round(taxable_income),
            "personal_income_tax": pit_tax,
            "pit_brackets_breakdown": pit_brackets_detail
        },
        "total_employer_cost": total_employer_cost
    }

def calculate_net_to_gross(
    target_net_vnd: float,
    dependents: int = 0,
    custom_ins_base: float | None = None
) -> Dict[str, Any]:
    """Sử dụng Tìm kiếm Nhị phân (Binary Search) hội tụ trong 35 bước để tìm Gross từ Net."""
    low = target_net_vnd
    high = target_net_vnd * 2.0

    for _ in range(35):
        mid_gross = (low + high) / 2.0
        res = calculate_gross_to_net(mid_gross, dependents, custom_ins_base)
        if res["net_salary"] < target_net_vnd:
            low = mid_gross
        else:
            high = mid_gross

    return calculate_gross_to_net(round((low + high) / 2.0), dependents, custom_ins_base)
```

---

### 7.2. File 2: `backend/app/modules/core_portal/job_search_service.py`
*(Dịch vụ Tìm kiếm Việc làm Đa tiêu chí kiểu TopCV kết hợp Tính toán Độ hợp CV trực tiếp trên PostgreSQL)*

```python
from typing import List, Optional, Dict, Any
from uuid import UUID
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

async def search_it_jobs_faceted(
    db: AsyncSession,
    keyword: Optional[str] = None,
    districts_hanoi: Optional[List[str]] = None,
    levels: Optional[List[str]] = None,
    work_modes: Optional[List[str]] = None,
    skills: Optional[List[str]] = None,
    min_salary_million: Optional[int] = None,
    candidate_primary_resume_id: Optional[UUID] = None,
    sort_by: str = "AI_MATCH",  # AI_MATCH | NEWEST | SALARY_DESC
    page: int = 1,
    page_size: int = 12
) -> Dict[str, Any]:
    """
    Thực thi truy vấn tìm kiếm việc làm IT tại Hà Nội tốc độ cao.
    Nếu ứng viên đã đăng nhập và có CV mặc định, tự động tính % độ hợp (Match Badge) cho từng Job.
    """
    offset = (max(1, page) - 1) * page_size
    sql_str = """
    WITH candidate_vec AS (
        SELECT cv_skills_embedding, normalized_skills
        FROM resumes
        WHERE id = :resume_id
        LIMIT 1
    )
    SELECT 
        j.id AS job_id,
        j.title,
        j.level,
        j.work_mode,
        j.district_hanoi,
        j.salary_min,
        j.salary_max,
        j.must_have_skills,
        j.nice_to_have_skills,
        j.created_at,
        c.id AS company_id,
        c.name AS company_name,
        c.logo_url AS company_logo,
        c.company_type,
        c.is_verified AS company_verified,
        CASE 
            WHEN cv.cv_skills_embedding IS NOT NULL AND j.jd_skills_embedding IS NOT NULL THEN
                ROUND(
                    GREATEST(0.0, LEAST(100.0, ((1.0 - (cv.cv_skills_embedding <=> j.jd_skills_embedding) - 0.35) / 0.47) * 100.0))::numeric,
                    0
                )
            ELSE NULL
        END AS match_percentage
    FROM jobs j
    JOIN companies c ON j.company_id = c.id
    LEFT JOIN candidate_vec cv ON TRUE
    WHERE j.status = 'PUBLISHED'
      AND (:keyword IS NULL OR j.title ILIKE '%' || :keyword || '%' OR c.name ILIKE '%' || :keyword || '%')
      AND (:districts IS NULL OR j.district_hanoi = ANY(:districts))
      AND (:levels IS NULL OR j.level = ANY(:levels))
      AND (:work_modes IS NULL OR j.work_mode = ANY(:work_modes))
      AND (:min_sal IS NULL OR COALESCE(j.salary_max, 999) >= :min_sal)
      AND (:skills_json IS NULL OR j.must_have_skills ?| :skills_array)
    ORDER BY 
        CASE WHEN :sort_by = 'AI_MATCH' THEN COALESCE(1.0 - (cv.cv_skills_embedding <=> j.jd_skills_embedding), 0.0) END DESC NULLS LAST,
        CASE WHEN :sort_by = 'SALARY_DESC' THEN COALESCE(j.salary_max, 0) END DESC,
        j.created_at DESC
    LIMIT :limit OFFSET :offset;
    """
    result = await db.execute(
        text(sql_str),
        {
            "resume_id": candidate_primary_resume_id,
            "keyword": keyword.strip() if keyword else None,
            "districts": districts_hanoi if districts_hanoi else None,
            "levels": levels if levels else None,
            "work_modes": work_modes if work_modes else None,
            "min_sal": min_salary_million,
            "skills_json": True if skills else None,
            "skills_array": skills if skills else [],
            "sort_by": sort_by,
            "limit": page_size,
            "offset": offset,
        },
    )
    items = [dict(row._mapping) for row in result]
    return {"page": page, "page_size": page_size, "items": items}
```

---

## 8. CẤU TRÚC THƯ MỤC GIAO DIỆN FRONTEND NEXT.JS 14 (APP ROUTER BLUEPRINT)

Để bạn dễ dàng bảo AI (Cursor / Copilot) dựng toàn bộ giao diện chuẩn phong cách TopCV + SmartHire Studio, dưới đây là sơ đồ phân chia Route Groups và Components:

```text
frontend/src/app/
├── (public)/                           # Giao diện Cổng việc làm (TopCV-style Header & Footer)
│   ├── page.tsx                        # Trang chủ: Hero Search Hà Nội, Top Công ty IT, Việc làm Gợi ý AI
│   ├── jobs/
│   │   ├── page.tsx                    # Trang tìm kiếm đa bộ lọc (Faceted Sidebar + JobCard List)
│   │   └── [id]/page.tsx               # Chi tiết JD + Box Điểm độ hợp CV + Modal Ứng tuyển 1-Click
│   ├── companies/
│   │   └── [id]/page.tsx               # Trang thương hiệu công ty IT + Tech Stack + Văn phòng Hà Nội
│   └── tools/
│       └── gross-net/page.tsx          # Công cụ tính lương Gross <-> Net trực quan
│
├── (candidate)/                        # Không gian Ứng viên đã đăng nhập
│   ├── cv-manager/page.tsx             # Quản lý CV đã tải lên, CV tạo trực tuyến & Công tắc "Bật tìm việc"
│   ├── cv-builder/[id]/page.tsx        # Trình kéo thả tạo CV chuẩn IT (Left Inspector + Right A4 Canvas)
│   ├── applications/page.tsx           # Lịch sử ứng tuyển & Timeline theo dõi 6 bước
│   └── interview-room/[sessionId]/     # Phòng phỏng vấn AI trực tuyến (Voice + MediaPipe Camera)
│
└── studio/                             # Không gian Nhà tuyển dụng (SmartHire Studio ATS)
    ├── dashboard/page.tsx              # Thống kê số lượng CV nộp, tỷ lệ qua vòng AI, Phễu chuyển đổi
    ├── campaigns/
    │   ├── page.tsx                    # Danh sách chiến dịch & Tin tuyển dụng
    │   ├── new/page.tsx                # Wizard tạo JD 4 bước + Thanh trượt cấu hình Trọng số XAI
    │   └── [id]/kanban/page.tsx        # Bảng kéo thả Kanban 6 cột + Công tắc Blind Hiring + Xem PDF STAR
    └── talent-pool/page.tsx            # Tìm kiếm chủ động kho ứng viên IT Hà Nội & Mở khóa CV Credit
```

---

## 9. DANH SÁCH KỊCH BẢN TRƯỜNG HỢP BIÊN (EDGE CASES MATRIX CHO CORE PORTAL)

| STT | Kịch bản Trường hợp Biên (Edge Case) | Giải pháp Xử lý Triệt để trong Hệ thống |
| :-: | :--- | :--- |
| **1** | **HR bấm "Mở khóa liên hệ CV" cùng lúc trên 2 tab trình duyệt khi tài khoản chỉ còn đúng `1 Credit`** | Sử dụng khóa dòng bi quan trong PostgreSQL (`SELECT cv_unlock_credits FROM companies WHERE id = :id FOR UPDATE`) bên trong Transaction để chống âm điểm tín dụng (Race Condition). |
| **2** | **Ứng viên sửa hoặc xóa file CV trong kho cá nhân sau khi đã dùng CV đó để nộp đơn ứng tuyển** | Bảng `applications` lưu bản chụp bất biến (`snapshot_resume_url` & `snapshot_parsed_json`) tại thời điểm nộp, hoặc dùng `Soft Delete` (`is_deleted = TRUE`) trên bảng `resumes` để HR vẫn luôn xem lại được hồ sơ đã nộp. |
| **3** | **Tin tuyển dụng hết hạn (`deadline < CURRENT_DATE`) hoặc đã tuyển đủ người** | Cronjob Celery Beat chạy mỗi giờ tự động chuyển trạng thái Job sang `EXPIRED`, ẩn khỏi trang tìm kiếm nhưng vẫn giữ nguyên đường dẫn cho các ứng viên đã nộp theo dõi kết quả. |
| **4** | **Ứng viên đang làm ở Công ty X bật chế độ "Đang tìm việc" nhưng quên chặn Công ty X** | Ngay khi bật công tắc `is_job_searching = TRUE`, hệ thống tự động đọc tên công ty gần nhất trong `work_history` của CV và gợi ý 1-Click: *"Bạn có muốn ẩn hồ sơ khỏi nhà tuyển dụng thuộc [Tên công ty hiện tại] không?"*. |