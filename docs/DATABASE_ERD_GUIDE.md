# Hướng Dẫn Tối Ưu Hóa & Xuất Ảnh Sơ Đồ Thực Thể Quan Hệ (ERD) Đẹp Mắt Cho Báo Cáo

Tài liệu này cung cấp 3 giải pháp để biến sơ đồ cơ sở dữ liệu từ dạng chằng chịt, loằng ngoằng thành sơ đồ trực quan, phân tầng nghiệp vụ khoa học và đạt chuẩn thẩm mỹ cao nhất để chụp ảnh dán vào báo cáo đồ án, luận văn hoặc slide thuyết trình.

---

## 🌟 GIẢI PHÁP 1: MỞ CÔNG CỤ TRỰC QUAN HÓA TƯƠNG TÁC (KHUYÊN DÙNG NHẤT)

Dự án đã được tích hợp sẵn công cụ trực quan hóa ERD chuẩn công nghệ cao tại:
👉 **`docs/database_erd_visualizer.html`**

### Cách sử dụng:
1. Mở file [database_erd_visualizer.html](file:///d:/Do%20An/docs/database_erd_visualizer.html) bằng bất kỳ trình duyệt nào (Google Chrome, Microsoft Edge...).
2. **Tính năng nổi bật:**
   - **Phân nhóm 5 miền nghiệp vụ bằng màu sắc rõ nét:**
     - 🟣 **Module 1 (Tím):** Định danh người dùng (`users`, `candidate_profiles`, `notifications`).
     - 🔵 **Module 2 (Xanh dương):** Doanh nghiệp & Việc làm (`companies`, `recruitment_campaigns`, `jobs`).
     - 🟢 **Module 3 (Xanh ngọc):** Động cơ CV số hóa & CV Builder (`resumes`, `cv_builder_documents`, `cv_templates`).
     - 🟠 **Module 4 (Cam):** Đơn ứng tuyển & Gợi ý đối soát AI (`applications`, `saved_jobs`, `recommendation_feedback`, `resume_views_and_unlocks`).
     - 🔴 **Module 5 (Đỏ/Hồng):** Phỏng vấn giọng nói AI Voice & RAG Chatbot (`interview_sessions`, `interview_turns`, `chat_sessions`, `chat_messages`, `knowledge_chunks`).
   - **Bố cục luồng từ Trái sang Phải (Left-to-Right):** Các đường liên kết Foreign Key uốn cong mượt mà, **tuyệt đối không cắt ngang thân bảng**, không bị rối mắt.
   - **Interactive Focus Mode:** Khi bạn di chuột vào bất kỳ bảng nào, hệ thống sẽ tự động làm nổi bật các đường liên kết của bảng đó và làm mờ các bảng khác.
   - **Chuyển đổi giao diện 1 chạm:**
     - 🌙 **Bản Công nghệ (Dark Mode):** Nền xanh đen sâu công nghệ cao, phù hợp trình chiếu slide thuyết trình.
     - ☀️ **Bản In Báo Cáo (White Mode):** Nền trắng tinh khôi, chữ đen đậm nét sắc sảo, viền bảng thanh thoát, tối ưu 100% để dán vào file Word / PDF luận văn in ấn không bị lem mực.
   - **Nút xuất ảnh 4K:** Bấm nút **"📸 Tải Ảnh 4K"** để copy hoặc in sơ đồ sắc nét chuẩn khổ A3/A4.

---

## 🛠️ GIẢI PHÁP 2: CÁCH CHỈNH TRỰC TIẾP TRÊN PHẦN MỀM DB TRONG ẢNH (DBeaver / DataGrip)

Bức ảnh bạn gửi được mở từ công cụ Database Diagram (DBeaver). Sở dĩ sơ đồ bị loằng ngoằng là do DBeaver mặc định dùng kiểu đường cong (Spline) và đặt bảng `users` ở góc phải trong khi hầu hết các bảng đều trỏ khóa ngoại về `users`, tạo thành các đường chéo cắt ngang qua tất cả các bảng ở giữa.

### Các bước sắp xếp lại chỉ trong 2 phút:
1. **Đổi kiểu đường nối sang đường vuông góc (Orthogonal):**
   - Click chuột phải vào khoảng trống bất kỳ trên sơ đồ -> chọn **Routing** (hoặc **Connection Style**) -> đổi từ `Curved / Spline` sang `Orthogonal` (Đường gấp khúc vuông góc). Đường vuông góc sẽ tự động đi men theo mép các bảng chứ không đâm xuyên qua bảng.
2. **Kéo thả lại vị trí các bảng theo cấu trúc 4 Cột Luồng Nghiệp Vụ:**
   - **Cột 1 (Bên trái cùng - Master Identity):** Đặt bảng `users` ở trung tâm cột 1. Đặt `candidate_profiles` ngay bên dưới và `notifications` ở dưới cùng.
   - **Cột 2 (Hồ sơ & Đăng tin):**
     - Nửa trên (Phía Ứng viên): Kéo `resumes` và `cv_builder_documents`.
     - Nửa dưới (Phía Nhà tuyển dụng): Kéo `companies` -> `recruitment_campaigns` -> `jobs`.
   - **Cột 3 (Tương tác nộp đơn & Gợi ý):**
     - Đặt `applications` ở giữa (nhận đường nối từ `jobs` và `resumes`).
     - Đặt các bảng vệ tinh xếp dọc bên dưới: `saved_jobs`, `recommendation_feedback`, `resume_views_and_unlocks`.
   - **Cột 4 (Bên phải cùng - Phỏng vấn AI & Chatbot):**
     - Đặt `interview_sessions` (nối từ `applications`) -> `interview_turns`.
     - Góc dưới xếp cụm Chatbot: `chat_sessions` -> `chat_messages` và `knowledge_chunks`.
3. **Ẩn bớt các cột chi tiết (nếu muốn sơ đồ nhỏ gọn):**
   - Chuột phải vào diagram -> chọn **View Mode** -> **Only PK/FK** (Chỉ hiển thị khóa chính và khóa ngoại). Khi đó các bảng sẽ thu nhỏ lại chỉ còn 3 - 5 dòng, sơ đồ sẽ cực kỳ thoáng và rõ ràng.

---

## 🚀 GIẢI PHÁP 3: DÙNG DBDiagram.io (CÔNG CỤ VẼ ERD ONLINE ĐẸP NHẤT HIỆN NAY)

Bạn có thể tạo sơ đồ ERD chuẩn quốc tế chỉ trong 10 giây bằng cách:
1. Truy cập: **[https://dbdiagram.io](https://dbdiagram.io)**
2. Xóa mẫu mặc định bên cột trái và dán toàn bộ đoạn mã **DBML** dưới đây vào:

```dbml
// ========================================================
// HỆ THỐNG TUYỂN DỤNG IT HÀ NỘI - DATABASE SCHEMA (DBML)
// ========================================================

Table users {
  id uuid [pk]
  email varchar(255) [unique, not null]
  password_hash varchar(255) [not null]
  full_name varchar(255) [not null]
  role varchar(50) [not null, note: 'CANDIDATE, RECRUITER, ADMIN']
  phone varchar(20)
  district_hanoi varchar(100)
  is_active boolean [default: true]
  created_at timestamp
  updated_at timestamp
}

Table candidate_profiles {
  user_id uuid [pk, ref: - users.id]
  headline_title varchar(255)
  current_level varchar(50)
  years_of_experience float
  skills jsonb
  preferred_districts_hanoi varchar[]
  desired_salary_min integer
  desired_work_modes varchar[]
}

Table notifications {
  id uuid [pk]
  user_id uuid [ref: > users.id]
  title varchar(255) [not null]
  content text [not null]
  is_read boolean [default: false]
  created_at timestamp
}

Table companies {
  id uuid [pk]
  recruiter_id uuid [ref: > users.id]
  name varchar(255) [not null]
  tax_code varchar(50)
  district_hanoi varchar(100)
  address_detail text
  is_verified boolean [default: false]
  created_at timestamp
}

Table recruitment_campaigns {
  id uuid [pk]
  company_id uuid [ref: > companies.id]
  recruiter_id uuid [ref: > users.id]
  name varchar(255) [not null]
  status varchar(50)
  start_date timestamp
  end_date timestamp
}

Table jobs {
  id uuid [pk]
  company_id uuid [ref: > companies.id]
  campaign_id uuid [ref: > recruitment_campaigns.id]
  title varchar(255) [not null]
  level varchar(50)
  work_mode varchar(50)
  district_hanoi varchar(100)
  salary_min integer
  salary_max integer
  must_have_skills jsonb
  deadline_at timestamp
  status varchar(50) [note: 'PUBLISHED, CLOSED']
}

Table resumes {
  id uuid [pk]
  candidate_id uuid [ref: > users.id]
  file_name varchar(255) [not null]
  parsed_json jsonb
  normalized_skills jsonb
  total_exp_years float
  is_primary boolean [default: false, note: 'CV Chính dùng đối soát AI']
  is_tampered boolean [default: false, note: 'Kiểm định Mục 2.2']
  risk_score float
  cv_skills_embedding float[]
  created_at timestamp
}

Table cv_builder_documents {
  id uuid [pk]
  candidate_id uuid [ref: > users.id]
  linked_resume_id uuid [ref: > resumes.id]
  title varchar(255)
  template_code varchar(50)
  content_json jsonb
}

Table cv_templates {
  id uuid [pk]
  name varchar(100)
  template_code varchar(50)
  thumbnail_url varchar(500)
  is_active boolean
}

Table applications {
  id uuid [pk]
  job_id uuid [ref: > jobs.id]
  candidate_id uuid [ref: > users.id]
  resume_id uuid [ref: > resumes.id]
  status varchar(50) [note: 'APPLIED, SCREENING, INTERVIEW, OFFER']
  match_score float [note: 'Điểm phù hợp XAI 6 yếu tố']
  is_tampered boolean [default: false]
  risk_score float
  applied_at timestamp
}

Table saved_jobs {
  candidate_id uuid [ref: > users.id]
  job_id uuid [ref: > jobs.id]
  created_at timestamp
  indexes {
    (candidate_id, job_id) [pk]
  }
}

Table recommendation_feedback {
  id uuid [pk]
  candidate_id uuid [ref: > users.id]
  job_id uuid [ref: > jobs.id]
  resume_id uuid [ref: > resumes.id]
  feedback_type varchar(50) [note: 'LIKE, DISMISS']
  reason varchar(255)
}

Table resume_views_and_unlocks {
  id uuid [pk]
  company_id uuid [ref: > companies.id]
  recruiter_id uuid [ref: > users.id]
  candidate_id uuid [ref: > users.id]
  resume_id uuid [ref: > resumes.id]
  action_type varchar(50) [note: 'VIEW, UNLOCK']
}

Table interview_sessions {
  id uuid [pk]
  application_id uuid [unique, ref: - applications.id]
  candidate_id uuid [ref: > users.id]
  job_id uuid [ref: > jobs.id]
  status varchar(50) [note: 'SCHEDULED, IN_PROGRESS, COMPLETED']
  overall_score float
  summary_feedback text
  started_at timestamp
  finished_at timestamp
}

Table interview_turns {
  id uuid [pk]
  session_id uuid [ref: > interview_sessions.id]
  turn_index integer
  question_text text
  candidate_answer text
  score float
  feedback text
}

Table chat_sessions {
  id uuid [pk]
  title varchar(255)
  created_at timestamp
}

Table chat_messages {
  id uuid [pk]
  session_id uuid [ref: > chat_sessions.id]
  role varchar(20) [note: 'USER, ASSISTANT']
  content text
}

Table knowledge_chunks {
  id uuid [pk]
  category varchar(100)
  content text
  embedding vector(768)
}
```

3. **Kết quả:** `dbdiagram.io` sẽ tự động sinh sơ đồ cực kỳ sắc nét, bạn có thể bấm **Export &rarr; Export to PNG / PDF** với chất lượng cao nhất để chèn vào báo cáo.

---

## 📊 GIẢI PHÁP 4: MÃ MERMAID ERD (NHÚNG TRỰC TIẾP VÀO MARKDOWN / NOTION)

```mermaid
erDiagram
    users ||--|| candidate_profiles : "1:1 sở hữu"
    users ||--o{ notifications : "1:N nhận"
    users ||--o{ companies : "1:N đại diện"
    users ||--o{ resumes : "1:N tải lên"
    users ||--o{ cv_builder_documents : "1:N tạo"
    users ||--o{ applications : "1:N nộp đơn"
    users ||--o{ saved_jobs : "1:N lưu"

    companies ||--o{ recruitment_campaigns : "1:N tổ chức"
    companies ||--o{ jobs : "1:N đăng tuyển"
    recruitment_campaigns ||--o{ jobs : "1:N quản lý"

    resumes ||--o{ cv_builder_documents : "1:N liên kết"
    resumes ||--o{ applications : "1:N đính kèm"

    jobs ||--o{ applications : "1:N nhận hồ sơ"
    jobs ||--o{ saved_jobs : "1:N được lưu"
    jobs ||--o{ recommendation_feedback : "1:N phản hồi"

    applications ||--|| interview_sessions : "1:1 phỏng vấn"
    interview_sessions ||--o{ interview_turns : "1:N lượt hỏi đáp"

    chat_sessions ||--o{ chat_messages : "1:N tin nhắn"
```
