# ĐẶC TẢ CHỨC NĂNG CƠ BẢN (CORE ATS & JOB PORTAL - THAM CHIẾU JOBOKO)
**Dự án:** Hệ thống tuyển dụng thông minh tích hợp sàng lọc hồ sơ và trợ lý phỏng vấn trực tuyến cho nhân lực CNTT tại Hà Nội (SmartHire)  
**Công nghệ:** Next.js 14 (Frontend), FastAPI (Python Backend), PostgreSQL + pgvector (Database), Redis (Caching & Queue).

---

## 1. TỔNG QUAN PHÂN HỆ CƠ BẢN (THAM CHIẾU MÔ HÌNH JOBOKO)
Joboko nổi tiếng tại Việt Nam với triết lý **Job Search Engine + CV Builder + Job Fit Index (Chỉ số phù hợp công việc)**. Đối với phạm vi đề tài nhân lực CNTT tại Hà Nội, hệ thống Core sẽ kế thừa và tối ưu hóa các nhóm chức năng đặc trưng của Joboko, chia làm 3 phân hệ vai trò: **Ứng viên (Candidate)**, **Nhà tuyển dụng (Recruiter/HR)** và **Quản trị viên (System Admin)**.

---

## 2. PHÂN HỆ DÀNH CHO ỨNG VIÊN CNTT (CANDIDATE PORTAL)

### 2.1. Tìm kiếm việc làm CNTT chuyên sâu tại Hà Nội (Smart IT Job Search Engine)
* **Mục đích nghiệp vụ:** Giúp lập trình viên tại Hà Nội tìm kiếm việc làm nhanh chóng theo đúng ngăn xếp công nghệ (Tech Stack), mức lương, khu vực quận/huyện.
* **Bộ lọc đặc thù (Faceted Search Filters):**
  * **Từ khóa / Kỹ năng (Tech Stack):** Python, Java, ReactJS, Next.js, Node.js, FastAPI, Golang, Docker, Kubernetes, AWS, AI/ML, Data Engineer, QA/Tester...
  * **Địa điểm tại Hà Nội (Hanoi District Geo-Filter):** Cầu Giấy (Duy Tân, Tôn Thất Thuyết), Nam Từ Liêm (Mỹ Đình, Keangnam, Mễ Trì), Thanh Xuân, Đống Đa, Hai Bà Trưng, Ba Đình, Hoàng Mai, Hà Đông, Khu CNC Hòa Lạc (Thạch Thất), Gia Lâm...
  * **Cấp bậc (Seniority Level):** Intern / Thực tập sinh, Fresher (0 - 1 năm), Junior (1 - 2 năm), Middle (2 - 4 năm), Senior (4+ năm), Tech Lead / Solution Architect.
  * **Hình thức làm việc (Work Mode):** Onsite toàn thời gian, Hybrid (Linh hoạt), Remote.
  * **Mức lương (Salary Range):** Dưới 10 triệu, 10 - 20 triệu, 20 - 35 triệu, 35 - 50 triệu, Trên 50 triệu, Thỏa thuận (Negotiable), Lương tính theo USD.
* **Logic xử lý Backend:**
  * Sử dụng Full-Text Search của PostgreSQL (`tsvector`) kết hợp đánh chỉ mục `GIN` trên cột `tech_stacks` (kiểu `JSONB`) và `district_id`.
  * Nếu ứng viên đã đăng nhập và có CV mặc định: Hiển thị ngay nhãn **"Độ phù hợp: XX%" (Joboko Match Badge)** ngay trên từng thẻ công việc (Job Card).

### 2.2. Quản lý Hồ sơ & Trình tạo CV chuẩn IT (Joboko-style CV Builder & Manager)
* **Quản lý kho CV cá nhân:**
  * Cho phép tải lên (Upload) tối đa 5 file CV định dạng `.pdf` (Dung lượng $\le 5	ext{MB}$).
  * Chọn 1 CV làm **CV Mặc định (Primary CV)** để hệ thống tự động tính điểm gợi ý việc làm và cho phép Nhà tuyển dụng tìm kiếm (nếu bật chế độ *Cho phép HR tìm thấy hồ sơ*).
* **Trình tạo CV trực tuyến (IT CV Builder):**
  * Cung cấp 2 mẫu (Template) CV chuẩn ATS dành riêng cho dân IT (bố cục rõ ràng: Summary, Technical Skills chia theo Languages/Frameworks/Databases/Tools, Work Experience, Technical Projects kèm link GitHub/Demo, Education, Certifications).
  * Xuất trực tiếp ra file PDF chuẩn cấu trúc văn bản (không bị lỗi font khi qua máy quét ATS).

### 2.3. Công cụ phân tích CV trước khi ứng tuyển (Joboko Pre-Apply CV Analyzer)
* **Nghiệp vụ:** Trước khi bấm nút "Ứng tuyển", ứng viên có thể bấm **"Đánh giá độ hợp CV với JD này"**.
* **Đầu ra hiển thị cho ứng viên:**
  * Điểm tương thích sơ bộ (ví dụ: `74/100`).
  * Danh sách từ khóa công nghệ JD yêu cầu mà CV đã có (màu xanh) và **còn thiếu** (màu cam) để ứng viên chủ động bổ sung vào CV trước khi nộp chính thức.

### 2.4. Ứng tuyển 1-Click & Theo dõi trạng thái thời gian thực (Application Tracker)
* **Luồng ứng tuyển:** Chọn CV có sẵn hoặc tải CV mới $ightarrow$ Nhập thư giới thiệu ngắn (Cover Letter - có nút hỗ trợ AI viết nháp nhanh từ CV + JD) $ightarrow$ Nộp hồ sơ.
* **Theo dõi tiến trình (Status Timeline):**
  * `PENDING` (Đã nộp) $ightarrow$ `CV_SCREENED` (AI đã chấm điểm hồ sơ) $ightarrow$ `INTERVIEW_INVITED` (Được mời phỏng vấn AI trực tuyến) $ightarrow$ `INTERVIEW_COMPLETED` (Đã hoàn thành phỏng vấn AI) $ightarrow$ `HR_REVIEWING` (HR đang duyệt báo cáo) $ightarrow$ `OFFERED` / `REJECTED`.

---

## 3. PHÂN HỆ DÀNH CHO NHÀ TUYỂN DỤNG (RECRUITER / HR ATS WORKSPACE)

### 3.1. Hồ sơ Công ty CNTT (IT Company Branding Profile)
* Quản lý thông tin công ty: Tên công ty, Logo, Ảnh bìa, Quy mô nhân sự, Loại hình (Product, Outsourcing, Startup, Tập đoàn), Tech Stack chủ đạo của công ty, Địa chỉ văn phòng tại Hà Nội (gắn tọa độ bản đồ), Chế độ đãi ngộ (Lương tháng 13, Bảo hiểm sức khỏe, MacBook cấp phát, Review lương 2 lần/năm...).

### 3.2. Quản lý Chiến dịch & Tin tuyển dụng (Job Requisition & JD Management)
* **Khởi tạo tin tuyển dụng (CRUD JD):**
  * Nhập tiêu đề, mô tả công việc, yêu cầu kỹ năng bắt buộc (`must_have_skills`), kỹ năng ưu tiên (`nice_to_have_skills`), số năm kinh nghiệm tối thiểu (`min_yoe`), quận/huyện làm việc tại Hà Nội.
  * **Cấu hình trọng số chấm điểm tùy chỉnh (Custom Weight Config):** HR có thể giữ mặc định hoặc kéo thanh trượt điều chỉnh trọng số chấm CV cho từng Job (Mặc định: Kỹ năng 40%, Kinh nghiệm 30%, Địa điểm Hà Nội 15%, Học vấn 15%).
  * **Cấu hình kịch bản phỏng vấn AI:** Chọn số lượng câu hỏi kỹ thuật (từ 3 đến 6 câu), thời gian tối đa mỗi câu (2 - 3 phút), bật/tắt bắt buộc mở Camera giám sát.

### 3.3. Bảng Kanban Quản trị Ứng viên (Interactive Applicant Kanban Board)
* **Giao diện:** Bảng kéo thả (Drag-and-Drop) theo từng cột trạng thái.
* **Thẻ ứng viên (Candidate Card) hiển thị nhanh:**
  * Họ tên, Vị trí ứng tuyển, Điểm Matching XAI (`88%` - màu xanh lá), Nhãn cảnh báo nếu phát hiện CV gian lận (`⚠️ Cheat Detected` - màu đỏ), Điểm phỏng vấn STAR (`82/100`).
* **Chế độ Tuyển dụng Ẩn danh (Blind Hiring Mode Toggle):**
  * Một công tắc trên góc màn hình Kanban: Khi bật lên, toàn bộ Họ tên, Ảnh đại diện, Giới tính, Ngày sinh, Tên trường đại học của ứng viên được làm mờ/ẩn thành mã định danh (`Candidate #A892`) để HR đánh giá thuần túy dựa trên năng lực kỹ thuật.

### 3.4. Kho dữ liệu Ứng viên Chủ động (Talent Pool Search)
* Cho phép HR gõ truy vấn tìm kiếm các ứng viên đang bật chế độ "Đang tìm việc" tại Hà Nội dựa trên tổ hợp kỹ năng và số năm kinh nghiệm.

---

## 4. THIẾT KẾ CƠ SỞ DỮ LIỆU CỐT LÕI (POSTGRESQL + PGVECTOR SCHEMA)

```sql
-- Kích hoạt extension vector cho PostgreSQL
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Bảng Người dùng (Users)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(20) CHECK (role IN ('CANDIDATE', 'RECRUITER', 'ADMIN')) NOT NULL,
    phone VARCHAR(20),
    district_hanoi VARCHAR(100), -- Quận/Huyện tại Hà Nội
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Bảng Công ty (Companies)
CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recruiter_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    company_type VARCHAR(50) CHECK (company_type IN ('PRODUCT', 'OUTSOURCING', 'HYBRID', 'STARTUP')),
    size_range VARCHAR(50),
    district_hanoi VARCHAR(100) NOT NULL,
    address_detail TEXT,
    tech_stack JSONB DEFAULT '[]',
    description TEXT,
    logo_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Bảng Tin tuyển dụng (Jobs)
CREATE TABLE jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    level VARCHAR(50) CHECK (level IN ('INTERN', 'FRESHER', 'JUNIOR', 'MIDDLE', 'SENIOR', 'LEAD')),
    work_mode VARCHAR(30) CHECK (work_mode IN ('ONSITE', 'HYBRID', 'REMOTE')),
    district_hanoi VARCHAR(100) NOT NULL,
    salary_min INT,
    salary_max INT,
    min_experience_years FLOAT DEFAULT 0,
    must_have_skills JSONB NOT NULL, -- ["Python", "FastAPI", "PostgreSQL"]
    nice_to_have_skills JSONB DEFAULT '[]',
    description TEXT NOT NULL,
    requirements TEXT NOT NULL,
    scoring_weights JSONB DEFAULT '{"skill": 0.4, "exp": 0.3, "location": 0.15, "edu": 0.15}',
    jd_embedding vector(1536), -- Vector nhúng của yêu cầu công việc
    status VARCHAR(20) DEFAULT 'PUBLISHED',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Bảng Hồ sơ CV Ứng viên (Resumes)
CREATE TABLE resumes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    candidate_id UUID REFERENCES users(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    raw_text TEXT,
    parsed_json JSONB, -- Toàn bộ thông tin bóc tách theo Pydantic Schema
    normalized_skills JSONB DEFAULT '[]',
    total_exp_years FLOAT DEFAULT 0,
    is_tampered BOOLEAN DEFAULT FALSE, -- Cờ phát hiện gian lận chữ ẩn/prompt injection
    tamper_reasons JSONB DEFAULT '[]',
    cv_embedding vector(1536), -- Vector nhúng của hồ sơ ứng viên
    is_primary BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Bảng Đơn ứng tuyển & Điểm XAI (Applications)
CREATE TABLE applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
    candidate_id UUID REFERENCES users(id) ON DELETE CASCADE,
    resume_id UUID REFERENCES resumes(id) ON DELETE SET NULL,
    status VARCHAR(30) DEFAULT 'PENDING',
    xai_total_score FLOAT,
    xai_breakdown JSONB, -- Chi tiết điểm từng phần + giải thích + missing_skills
    targeted_questions JSONB DEFAULT '[]', -- Câu hỏi sinh tự động từ lỗ hổng kỹ năng
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```
