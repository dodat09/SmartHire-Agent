# CHƯƠNG 3: PHÂN TÍCH VÀ THIẾT KẾ HỆ THỐNG

> **Đề tài:** Hệ thống tuyển dụng thông minh tích hợp sàng lọc hồ sơ và trợ lý phỏng vấn trực tuyến cho nhân lực CNTT tại Hà Nội (**SmartHire**)  
> **Kiến trúc công nghệ:** Next.js 14 (App Router, TypeScript, TailwindCSS) · FastAPI (Python >= 3.11, Async SQLAlchemy 2.0, Pydantic v2) · PostgreSQL 16 + `pgvector` · Redis 7 + Celery · Groq Whisper STT / OpenAI-Gemini LLM / Edge-TTS / MediaPipe WASM.

---

## MỤC LỤC CHƯƠNG 3

- [TỔNG QUAN PHƯƠNG PHÁP LUẬN & PHÂN HỆ (3 QUY TẮC THIẾT KẾ)](#tổng-quan-phương-pháp-luận--phân-hệ-3-quy-tắc-thiết-kế)
- [3.1. Khảo sát và đặc tả yêu cầu hệ thống](#31-khảo-sát-và-đặc-tả-yêu-cầu-hệ-thống)
  - [3.1.1. Mô tả bài toán nghiệp vụ](#311-mô-tả-bài-toán-nghiệp-vụ)
  - [3.1.2. Xác định các tác nhân (Actors)](#312-xác-định-các-tác-nhân-actors)
  - [3.1.3. Yêu cầu chức năng (Functional Requirements)](#313-yêu-cầu-chức-năng-functional-requirements)
  - [3.1.4. Yêu cầu phi chức năng (Non-functional Requirements)](#314-yêu-cầu-phi-chức-năng-non-functional-requirements)
- [3.2. Phân tích hệ thống qua biểu đồ UML](#32-phân-tích-hệ-thống-qua-biểu-đồ-uml)
  - [3.2.1. Tổng hợp và mã hóa các Use Case](#321-tổng-hợp-và-mã-hóa-các-use-case)
  - [3.2.2. Biểu đồ Use Case (Use Case Diagrams)](#322-biểu-đồ-use-case-use-case-diagrams)
  - [3.2.3. Đặc tả chi tiết các Use Case trọng tâm (7 Core Features)](#323-đặc-tả-chi-tiết-các-use-case-trọng-tâm-7-core-features)
  - [3.2.4. Biểu đồ hoạt động (Activity Diagrams)](#324-biểu-đồ-hoạt-động-activity-diagrams)
  - [3.2.5. Biểu đồ tuần tự (Sequence Diagrams)](#325-biểu-đồ-tuần-tự-sequence-diagrams)
  - [3.2.6. Biểu đồ lớp (Class Diagram)](#326-biểu-đồ-lớp-class-diagram)
- [3.3. Thiết kế Cơ sở dữ liệu (Database Design)](#33-thiết-kế-cơ-sở-dữ-liệu-database-design)
  - [3.3.1. Mô hình thực thể liên kết (ERD)](#331-mô-hình-thực-thể-liên-kết-erd)
  - [3.3.2. Mô hình dữ liệu quan hệ (Relational Schema)](#332-mô-hình-dữ-liệu-quan-hệ-relational-schema)
  - [3.3.3. Từ điển dữ liệu (Data Dictionary)](#333-từ-điển-dữ-liệu-data-dictionary)
- [3.4. Thiết kế kiến trúc và giao diện người dùng (UI/UX)](#34-thiết-kế-kiến-trúc-và-giao-diện-người-dùng-uiux)
  - [3.4.1. Kiến trúc tổng thể hệ thống](#341-kiến-trúc-tổng-thể-hệ-thống)
  - [3.4.2. Sơ đồ điều hướng trang (Sitemap)](#342-sơ-đồ-điều-hướng-trang-sitemap)
  - [3.4.3. Thiết kế giao diện chi tiết (Wireframe / Mockup)](#343-thiết-kế-giao-diện-chi-tiết-wireframe--mockup)
- [3.5. Thiết kế giao diện lập trình ứng dụng (API Design)](#35-thiết-kế-giao-diện-lập-trình-ứng-dụng-api-design)
  - [3.5.1. Quy chuẩn thiết kế API](#351-quy-chuẩn-thiết-kế-api)
  - [3.5.2. Đặc tả chi tiết các API theo phân hệ](#352-đặc-tả-chi-tiết-các-api-theo-phân-hệ)

---

## TỔNG QUAN PHƯƠNG PHÁP LUẬN & PHÂN HỆ (3 QUY TẮC THIẾT KẾ)

Để đảm bảo tính nhất quán, dễ theo dõi và khả năng truy vết xuyên suốt từ phân tích yêu cầu (Chương 3) sang kiểm thử hệ thống (Chương 4), toàn bộ thiết kế của **SmartHire** tuân thủ 3 quy tắc sau:

1. **Quy tắc 1 – Gom nhóm theo 4 Phân hệ (Module Decomposition):**
   - **PH-01 – Phân hệ Quản trị Nền tảng & Tuyển dụng Cốt lõi (Core ATS & Identity):** Xác thực JWT/RBAC, hồ sơ công ty, quản lý tin tuyển dụng (JD), kho CV, ứng tuyển 1-Click, bảng Kanban ứng viên và chế độ Blind Hiring.
   - **PH-02 – Phân hệ Bóc tách CV & Sàng lọc Thông minh (AI Resume Parsing & Hybrid Matching):** Bóc tách CV đa cột (Recursive XY-Cut), phát hiện gian lận PDF/chữ trắng WCAG/Prompt Injection, sàng lọc lai ghép (Hard Filters + Vector Cosine `pgvector` + XAI giải thích) và gợi ý việc làm IT theo địa bàn Hà Nội.
   - **PH-03 – Phân hệ Trợ lý Phỏng vấn AI & Giám sát Liêm chính (AI Voice Interview & Gaze Proctoring):** Hiệu chuẩn ánh mắt 5 điểm & theo dõi liêm chính tại biên (MediaPipe WASM + EMA), phỏng vấn giọng nói thời gian thực qua WebSocket (Groq Whisper STT + Socratic FSM + Edge-TTS), chấm điểm khung STAR có trích dẫn bằng chứng, biểu đồ Radar 5 trục và xuất PDF Candidate Passport.
   - **PH-04 – Phân hệ Tra cứu Tri thức & Báo cáo Quản trị (Hybrid RAG Chatbot & Analytics):** Chatbot Hybrid RAG (`pgvector` HNSW + `tsvector` GIN) kết hợp Agentic Function Calling tìm việc thời gian thực, quản lý kho tri thức doanh nghiệp và bảng điều khiển thống kê tuyển dụng.
2. **Quy tắc 2 – Phân loại mức độ (CRUD vs Core Features):**
   - Toàn bộ hệ thống gồm **20 Use Case**. Các chức năng CRUD/nghiệp vụ tiêu chuẩn được tổng hợp trong bảng danh sách và biểu đồ Use Case phân rã.
   - Chọn **7 tính năng lõi (Core Features)** có hàm lượng thuật toán và luồng xử lý phức tạp (`UC-CORE-05`, `UC-CORE-06`, `UC-CORE-07`, `UC-CORE-10`, `UC-CORE-11`, `UC-CORE-12`, `UC-CORE-14`) để viết đặc tả chi tiết, vẽ Activity Diagram và Sequence Diagram.
3. **Quy tắc 3 – Đồng bộ mã định danh (Traceability):**
   - Mỗi Use Case (`UC-01` đến `UC-20`) ánh xạ 1-1 sang mã kịch bản kiểm thử (`TC-01` đến `TC-20`) ở Chương 4.

---

## 3.1. Khảo sát và đặc tả yêu cầu hệ thống

### 3.1.1. Mô tả bài toán nghiệp vụ

Thị trường tuyển dụng nhân lực CNTT tại Hà Nội tập trung mật độ cao tại các cụm công nghệ trọng điểm như Cầu Giấy (Duy Tân, Tôn Thất Thuyết), Nam Từ Liêm (Mỹ Đình, Keangnam, Mễ Trì), Thanh Xuân, Đống Đa, Ba Đình và Khu Công nghệ cao Hòa Lạc. Trong quy trình tuyển dụng truyền thống, nhà tuyển dụng (HR/Recruiter) và ứng viên gặp 3 điểm nghẽn lớn:

1. **Sai lệch ngữ nghĩa khi bóc tách CV đa cột & nguy cơ gian lận ATS:** Phần lớn CV ngành CNTT trình bày theo bố cục 2 cột (cột trái chứa kỹ năng, cột phải chứa kinh nghiệm). Các trình đọc byte tuần tự truyền thống ghép nhầm văn bản giữa các cột. Đồng thời, một số ứng viên chèn văn bản ẩn màu trắng (White-text stuffing) hoặc câu lệnh Prompt Injection nhằm thao túng điểm đánh giá tự động.
2. **Thiếu minh bạch và thiếu đặc thù địa bàn trong khớp nối hồ sơ:** Các hệ thống lọc từ khóa đơn thuần bỏ sót ứng viên có kỹ năng tương đương về ngữ nghĩa, không giải thích được lý do đạt/trượt (Black-box AI) và chưa tối ưu theo yếu tố địa lý quận/huyện tại Hà Nội cũng như ngăn xếp công nghệ (Tech Stack) thực tế.
3. **Chi phí phỏng vấn sàng lọc vòng 1 cao và rủi ro thiếu liêm chính từ xa:** Tổ chức phỏng vấn sơ loại thủ công tiêu tốn thời gian của đội ngũ kỹ thuật (Tech Lead/Senior), trong khi phỏng vấn trực tuyến từ xa dễ phát sinh gian lận (liếc tài liệu phụ, chuyển tab, có người nhắc bài).

**Giải pháp SmartHire:** Xây dựng nền tảng tuyển dụng thông minh khép kín từ bước bóc tách CV an toàn (Recursive XY-Cut + Anti-Tamper) $\rightarrow$ sàng lọc đa chiều giải thích được (Hybrid Matching + XAI) $\rightarrow$ phỏng vấn giọng nói thích ứng theo phương pháp Socratic kèm giám sát liêm chính tại biên (Edge WASM) $\rightarrow$ chấm điểm năng lực STAR và xuất báo cáo `Candidate Passport` chuẩn hóa.

---

### 3.1.2. Xác định các tác nhân (Actors)

| STT | Tên tác nhân | Loại tác nhân | Vai trò và trách nhiệm cụ thể |
| :-: | :--- | :--- | :--- |
| 1 | **Ứng viên CNTT (`CANDIDATE`)** | Người dùng chính | Đăng ký/đăng nhập, tìm kiếm việc làm IT tại Hà Nội, tạo/tải lên CV (tối đa 5 CV), kiểm tra độ hợp CV-JD trước khi nộp, ứng tuyển 1-Click, hiệu chuẩn ánh mắt 5 giây, tham gia phỏng vấn thoại AI trực tuyến và tương tác Chatbot tra cứu việc làm. |
| 2 | **Nhà tuyển dụng (`RECRUITER` / `HR`)** | Người dùng chính | Quản lý hồ sơ công ty CNTT, đăng tin tuyển dụng (JD) kèm trọng số chấm điểm và kịch bản phỏng vấn AI, quản lý ứng viên trên bảng Kanban (hỗ trợ Blind Hiring Mode), xem báo cáo XAI/STAR/Radar 5 trục, xem nhật ký liêm chính và tải PDF `Candidate Passport`. |
| 3 | **Quản trị viên (`ADMIN`)** | Người dùng chính | Quản trị tài khoản người dùng, kiểm duyệt doanh nghiệp và tin tuyển dụng, giám sát vận hành và nhật ký toàn hệ thống. |
| 4 | **Hạ tầng AI Cloud (`AI_SERVICES`)** | Hệ thống bên thứ 3 | Cung cấp dịch vụ suy luận: Groq LPU (`whisper-large-v3-turbo`) cho STT, OpenAI/Google Gemini cho LLM Socratic/STAR/Embeddings 1536 chiều, Edge-TTS (`vi-VN-NamMinhNeural` / `vi-VN-HoaiMyNeural`) cho tổng hợp giọng nói. |
| 5 | **Hệ thống Xử lý Bất đồng bộ (`ASYNC_WORKERS`)** | Hệ thống nội bộ | Celery Workers kết hợp Redis 7 thực thi các tác vụ CPU-bound/I/O nặng (bóc tách PDF XY-Cut, tạo vector embedding, chấm điểm STAR sau phỏng vấn, kết xuất PDF WeasyPrint). |

---

### 3.1.3. Yêu cầu chức năng (Functional Requirements)

#### Phân hệ 1 (PH-01): Quản trị Nền tảng & Tuyển dụng Cốt lõi
- **FR-01 (Xác thực & Phân quyền RBAC):** Đăng ký, đăng nhập, cấp phát và làm mới JWT Token; phân quyền chặt chẽ theo 3 vai trò `CANDIDATE`, `RECRUITER`, `ADMIN`.
- **FR-02 (Hồ sơ Công ty & Địa bàn):** Cho phép HR quản lý thông tin doanh nghiệp (loại hình Product/Outsourcing/Startup, quy mô, Tech Stack chủ đạo, địa chỉ văn phòng tại các quận/huyện Hà Nội).
- **FR-03 (Quản lý Tin tuyển dụng - JD):** Tạo/cập nhật JD với cấp bậc (`INTERN` đến `LEAD`), hình thức (`ONSITE`, `HYBRID`, `REMOTE`), mức lương, kỹ năng bắt buộc (`must_have_skills`), kỹ năng ưu tiên (`nice_to_have_skills`), cấu hình trọng số chấm điểm và cấu hình số câu hỏi/camera phỏng vấn.
- **FR-04 (Quản lý Kho CV & Ứng tuyển):** Cho phép ứng viên quản lý tối đa 5 CV PDF ($\le 5\text{ MB}$), chọn CV mặc định (`is_primary`), tạo CV từ trình tạo chuẩn ATS, ứng tuyển 1-Click kèm hỗ trợ nháp Cover Letter và theo dõi tiến trình (`PENDING` $\rightarrow$ `CV_SCREENED` $\rightarrow$ `INTERVIEW_INVITED` $\rightarrow$ `INTERVIEW_COMPLETED` $\rightarrow$ `HR_REVIEWING` $\rightarrow$ `OFFERED`/`REJECTED`).
- **FR-05 (Bảng Kanban & Blind Hiring):** Cho phép HR kéo thả ứng viên giữa các trạng thái; hỗ trợ bật/tắt chế độ **Tuyển dụng Ẩn danh (Blind Hiring)** để ẩn họ tên, ảnh, trường đại học thành mã định danh.

#### Phân hệ 2 (PH-02): Bóc tách CV & Sàng lọc Thông minh
- **FR-06 (Bóc tách CV đa cột):** Giải mã PDF thành tọa độ Descartes $\mathbb{R}^2$ qua `PyMuPDF`, khôi phục thứ tự đọc đa cột bằng thuật toán **Recursive XY-Cut** và ép kiểu đầu ra LLM theo Pydantic JSON Schema.
- **FR-07 (Phòng thủ chống gian lận CV):** Kiểm tra độ tương phản màu chữ/nền theo chuẩn WCAG 2.1 để phát hiện chữ trắng ẩn và quét mẫu Prompt Injection; gắn cờ `is_tampered` kèm `tamper_reasons`.
- **FR-08 (Sàng lọc & Khớp nối Hybrid XAI):** Lọc cứng theo địa bàn Hà Nội, số năm kinh nghiệm tối thiểu, kỹ năng bắt buộc; tính độ tương đồng Cosine trên `pgvector` (1536 chiều); xuất điểm tổng hợp (`xai_total_score`), phân rã điểm 4 trụ cột và danh sách `missing_skills`.
- **FR-09 (Đánh giá Pre-Apply & Gợi ý việc làm):** Cho phép ứng viên kiểm tra nhanh mức độ phù hợp CV-JD trước khi nộp và hiển thị nhãn `% Match` trên danh sách việc làm IT tại Hà Nội.

#### Phân hệ 3 (PH-03): Trợ lý Phỏng vấn AI & Giám sát Liêm chính
- **FR-10 (Hiệu chuẩn & Giám sát tại biên):** Thực hiện hiệu chuẩn ánh mắt 5 điểm trong 5 giây đầu (`Initial Gaze Calibration`); chạy MediaPipe Face Mesh (478 landmarks) qua WebAssembly ngay trên trình duyệt, làm mượt nhiễu bằng bộ lọc EMA và chỉ gửi siêu dữ liệu cảnh báo (`GAZE_AVERTED` > 3.5s, `TAB_SWITCH`, `MULTI_FACE`) qua WebSocket.
- **FR-11 (Phỏng vấn Thoại AI thời gian thực):** Truyền luồng âm thanh hai chiều qua WebSocket (`Web Audio API` $\rightarrow$ `Groq Whisper STT` $\rightarrow$ `Socratic FSM Agent` tại Redis $\rightarrow$ `Edge-TTS`), đặt câu hỏi đào sâu thích ứng theo lỗ hổng kỹ năng.
- **FR-12 (Chấm điểm STAR & Radar 5 trục):** Sau khi kết thúc phiên, Celery Worker đánh giá câu trả lời theo 4 tiêu chí STAR (Situation, Task, Action, Result) kèm trích dẫn nguyên văn (`exact_quote`), tính điểm liêm chính (`integrity_score`) và tổng hợp biểu đồ Radar 5 trục.
- **FR-13 (Xuất báo cáo Candidate Passport):** Kết xuất hồ sơ năng lực PDF chuyên nghiệp (1–2 trang) cho HR tải xuống.

#### Phân hệ 4 (PH-04): Tra cứu Tri thức & Báo cáo Quản trị
- **FR-14 (Chatbot Hybrid RAG & Tool Calling):** Kết hợp tìm kiếm Vector (`pgvector` HNSW) và Full-Text Search (`tsvector` GIN) với thuật toán xếp hạng RRF để trả lời chính sách tuyển dụng có trích dẫn nguồn, đồng thời dùng Function Calling truy vấn việc làm IT theo quận Hà Nội và kiểm tra tiến độ hồ sơ (Zero-Trust JWT Binding).
- **FR-15 (Quản trị Tri thức & Thống kê):** Cho phép HR nạp tài liệu văn hóa/chính sách công ty (`Semantic Chunking`) và theo dõi biểu đồ phễu tuyển dụng trên Dashboard.

---

### 3.1.4. Yêu cầu phi chức năng (Non-functional Requirements)

| Nhóm yêu cầu | Chỉ tiêu kỹ thuật | Cơ chế đảm bảo trong thiết kế |
| :--- | :--- | :--- |
| **Hiệu năng (Performance)** | - REST API thông thường: thời gian phản hồi $\le 200\text{ ms}$ (P95).<br>- Phản hồi thoại AI (TTFA - Time To First Audio): $< 2.0\text{ s}$ (STT $200\text{–}400\text{ ms}$ + LLM Streaming + Edge-TTS).<br>- Hỗ trợ tối thiểu 50 phiên WebSocket đồng thời và 500 req/s. | FastAPI ASGI bất đồng bộ (`async/await` 100% I/O), tách tác vụ nặng sang Celery + Redis, dùng `pgvector` HNSW index. |
| **Bảo mật & Quyền riêng tư (Security & Privacy)** | - Mã hóa mật khẩu `bcrypt` + salt; JWT Access Token (30 phút) & Refresh Token HttpOnly.<br>- Tuân thủ Nghị định 13/2023/NĐ-CP về dữ liệu cá nhân.<br>- Chống SQL Injection và Prompt Injection. | RBAC theo vai trò trên mọi endpoint; MediaPipe chạy cục bộ tại trình duyệt (WASM), **không** gửi hay lưu video thô về server; Pydantic v2 validation & parameterized SQL. |
| **Tính tương thích & Sẵn sàng (Compatibility & Availability)** | - Giao diện Responsive trên Desktop & Mobile.<br>- Hỗ trợ Chrome, Edge, Firefox, Safari có WebGL & Web Audio API.<br>- Độ sẵn sàng mục tiêu $\ge 99.5\%$. | Next.js 14 App Router (SSR + CSR), cô lập lỗi xử lý PDF hỏng trong Celery Worker để không ảnh hưởng Web Server chính. |

---

## 3.2. Phân tích hệ thống qua biểu đồ UML

### 3.2.1. Tổng hợp và mã hóa các Use Case

Bảng tổng hợp **20 Use Case** toàn hệ thống và ánh xạ sang **Test Case** cho Chương 4:

| Mã UC | Tên Use Case | Phân hệ | Loại | Độ ưu tiên | Tác nhân chính | Mã TC (Chương 4) |
| :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| **UC-01** | Đăng ký, Đăng nhập & Phân quyền RBAC | PH-01 | CRUD/Auth | Cao | Candidate, Recruiter, Admin | **TC-01** |
| **UC-02** | Quản lý Hồ sơ Công ty & Địa bàn Hà Nội | PH-01 | CRUD | Trung bình | Recruiter | **TC-02** |
| **UC-03** | Khởi tạo & Đăng tin Tuyển dụng (JD) | PH-01 | CRUD | Cao | Recruiter | **TC-03** |
| **UC-04** | Quản lý Bảng Kanban & Blind Hiring Mode | PH-01 | CRUD | Cao | Recruiter | **TC-04** |
| **UC-CORE-05** | **Bóc tách CV đa cột & Phòng chống gian lận PDF** | **PH-02** | **Core** | **Rất cao** | Candidate, Async Worker | **TC-05** |
| **UC-CORE-06** | **Sàng lọc & Khớp nối Hồ sơ đa chiều (Hybrid XAI)** | **PH-02** | **Core** | **Rất cao** | Recruiter, Async Worker | **TC-06** |
| **UC-CORE-07** | **Gợi ý việc làm IT theo Tech Stack & Quận Hà Nội** | **PH-02** | **Core** | **Cao** | Candidate | **TC-07** |
| **UC-08** | Quản lý Kho CV cá nhân & Trình tạo CV chuẩn ATS | PH-01 | CRUD | Cao | Candidate | **TC-08** |
| **UC-09** | Ứng tuyển 1-Click & Nháp Cover Letter AI | PH-01 | Nghiệp vụ | Cao | Candidate | **TC-09** |
| **UC-CORE-10** | **Hiệu chuẩn Ánh mắt & Giám sát Liêm chính (WASM)** | **PH-03** | **Core** | **Rất cao** | Candidate | **TC-10** |
| **UC-CORE-11** | **Điều phối Phiên phỏng vấn Thoại AI (WebSocket)** | **PH-03** | **Core** | **Rất cao** | Candidate, AI Services | **TC-11** |
| **UC-CORE-12** | **Chấm điểm STAR & Xuất PDF Candidate Passport** | **PH-03** | **Core** | **Rất cao** | Recruiter, Async Worker | **TC-12** |
| **UC-13** | Xem Báo cáo Năng lực & Biểu đồ Radar 5 trục | PH-03 | Nghiệp vụ | Cao | Recruiter | **TC-13** |
| **UC-CORE-14** | **Tra cứu Tri thức & Tìm việc qua Agentic Chatbot** | **PH-04** | **Core** | **Cao** | Candidate, AI Services | **TC-14** |
| **UC-15** | Quản lý Tài liệu Tri thức Doanh nghiệp (RAG) | PH-04 | CRUD | Trung bình | Recruiter | **TC-15** |
| **UC-16** | Bảng điều khiển Thống kê Tuyển dụng (Dashboard) | PH-04 | Báo cáo | Trung bình | Recruiter | **TC-16** |
| **UC-17** | Quản trị Người dùng & Phê duyệt Tin đăng | PH-01 | CRUD | Trung bình | Admin | **TC-17** |
| **UC-18** | Kiểm tra độ hợp CV-JD trước khi nộp (Pre-Apply) | PH-02 | Nghiệp vụ | Cao | Candidate | **TC-18** |
| **UC-19** | Cấu hình Trọng số Phỏng vấn & Câu hỏi AI | PH-03 | Nghiệp vụ | Trung bình | Recruiter | **TC-19** |
| **UC-20** | Truy xuất Nhật ký Kiểm toán Liêm chính (Audit Log) | PH-03 | Báo cáo | Trung bình | Recruiter | **TC-20** |

---

### 3.2.2. Biểu đồ Use Case (Use Case Diagrams)

#### a) Biểu đồ Use Case Tổng quát
```mermaid
flowchart LR
    Candidate([Ứng viên CNTT])
    Recruiter([Nhà tuyển dụng / HR])
    Admin([Quản trị viên])
    AI([AI Cloud Services])

    subgraph SmartHire["Hệ thống Tuyển dụng Thông minh SmartHire"]
        PH1["PH-01: Quản trị Nền tảng & Core ATS<br/>(UC-01..04, UC-08, UC-09, UC-17)"]
        PH2["PH-02: Bóc tách CV & Sàng lọc XAI<br/>(UC-CORE-05..07, UC-18)"]
        PH3["PH-03: Phỏng vấn AI & Liêm chính<br/>(UC-CORE-10..12, UC-13, UC-19, UC-20)"]
        PH4["PH-04: Chatbot Hybrid RAG & Thống kê<br/>(UC-CORE-14, UC-15, UC-16)"]
    end

    Candidate --> PH1
    Candidate --> PH2
    Candidate --> PH3
    Candidate --> PH4

    Recruiter --> PH1
    Recruiter --> PH2
    Recruiter --> PH3
    Recruiter --> PH4

    Admin --> PH1
    PH2 -.-> AI
    PH3 -.-> AI
    PH4 -.-> AI
```

#### b) Biểu đồ Use Case Phân rã theo 4 Phân hệ
- **Phân hệ 1 (PH-01 – Core ATS & Identity):**
  - `UC-03 (Đăng tin JD)` $\ll include \gg$ `Cấu hình kỹ năng & địa bàn Hà Nội`.
  - `UC-04 (Quản lý Kanban)` $\ll extend \gg$ `Bật chế độ Blind Hiring Mode`.
  - `UC-09 (Ứng tuyển 1-Click)` $\ll extend \gg$ `Sinh nháp Cover Letter bằng AI`.
- **Phân hệ 2 (PH-02 – Bóc tách CV & Sàng lọc XAI):**
  - `UC-CORE-05 (Bóc tách CV đa cột)` $\ll include \gg$ `Kiểm tra chữ trắng WCAG & Prompt Injection`.
  - `UC-CORE-06 (Sàng lọc Hybrid XAI)` $\ll include \gg$ `Lọc cứng (Hard Filter)` và `Tính Cosine Vector (pgvector)`.
  - `UC-18 (Pre-Apply CV Check)` $\ll include \gg$ `Phân tích missing_skills`.
- **Phân hệ 3 (PH-03 – Phỏng vấn AI & Liêm chính):**
  - `UC-CORE-11 (Phỏng vấn Thoại AI)` $\ll include \gg$ `UC-CORE-10 (Hiệu chuẩn & Giám sát ánh mắt WASM)`.
  - `UC-CORE-11` $\ll extend \gg$ `UC-CORE-12 (Chấm điểm STAR & Xuất PDF Candidate Passport)`.
- **Phân hệ 4 (PH-04 – Chatbot RAG & Thống kê):**
  - `UC-CORE-14 (Chatbot Tư vấn)` $\ll include \gg$ `Hybrid Search RRF (pgvector + tsvector)` và `Agentic Function Calling`.

---

### 3.2.3. Đặc tả chi tiết các Use Case trọng tâm (7 Core Features)

#### 1. UC-CORE-05: Bóc tách CV đa cột & Phòng chống gian lận PDF
| Thành phần | Nội dung đặc tả |
| :--- | :--- |
| **Mã & Tên UC** | `UC-CORE-05` – Bóc tách CV đa cột & Phòng chống gian lận PDF |
| **Tác nhân** | Ứng viên (`CANDIDATE`), `ASYNC_WORKERS` (Celery + Redis), `AI_SERVICES` (LLM + Embedding) |
| **Tiền điều kiện** | Ứng viên đã đăng nhập; tệp CV định dạng `.pdf` (hoặc `.docx`), dung lượng $\le 5\text{ MB}$. |
| **Hậu điều kiện** | Bản ghi `resumes` lưu thành công `parsed_json`, `normalized_skills`, `cv_embedding` (1536d) và cờ `is_tampered`. |
| **Luồng chính** | 1. Ứng viên chọn file CV và bấm tải lên (`POST /api/v1/resumes/upload`).<br>2. FastAPI lưu file vào Object Storage, tạo bản ghi trạng thái `PROCESSING`, đẩy job vào hàng đợi Redis và trả về `202 Accepted` kèm `task_id`.<br>3. Celery Worker đọc PDF bằng `PyMuPDF (fitz)`, trích xuất các Text Span kèm Bounding Box $(x_{\min}, y_{\min}, x_{\max}, y_{\max})$, font và màu sắc.<br>4. Chạy thuật toán **Recursive XY-Cut** chiếu tọa độ lên trục $Ox, Oy$ để tìm khoảng trống (Gutter), khôi phục đúng thứ tự đọc từ cột trái sang cột phải.<br>5. Bộ **Anti-Tamper** tính tỷ lệ tương phản màu chữ/nền theo WCAG 2.1: $\text{Ratio} = \frac{L_1 + 0.05}{L_2 + 0.05}$; nếu $\text{Ratio} < 1.2$ thì đánh dấu chữ ẩn. Đồng thời quét mẫu Prompt Injection.<br>6. Gọi LLM với Structured Outputs ép kiểu Pydantic Schema để trích xuất học vấn, kinh nghiệm, kỹ năng, tổng số năm kinh nghiệm (`total_exp_years`).<br>7. Gọi Embedding API sinh vector 1536 chiều và lưu vào cột `cv_embedding` trong PostgreSQL. |
| **Luồng ngoại lệ** | - **4a. PDF dạng ảnh scan không có lớp text:** Worker đánh dấu lỗi cấu trúc và thông báo ứng viên tải bản PDF chuẩn văn bản.<br>- **5a. Phát hiện gian lận:** Gán `is_tampered = True`, ghi chi tiết lý do vào `tamper_reasons` để cảnh báo trên bảng Kanban của HR. |

#### 2. UC-CORE-06: Sàng lọc & Khớp nối Hồ sơ đa chiều (Hybrid XAI Matching)
| Thành phần | Nội dung đặc tả |
| :--- | :--- |
| **Mã & Tên UC** | `UC-CORE-06` – Sàng lọc & Khớp nối Hồ sơ đa chiều (Hybrid XAI Matching) |
| **Tác nhân** | Nhà tuyển dụng (`RECRUITER`), `ASYNC_WORKERS` |
| **Tiền điều kiện** | Tin tuyển dụng đã có `jd_embedding`, `must_have_skills`, `scoring_weights`; có hồ sơ ứng tuyển hợp lệ. |
| **Hậu điều kiện** | Bảng `applications` được cập nhật `xai_total_score`, `xai_breakdown`, `targeted_questions` và chuyển trạng thái `CV_SCREENED`. |
| **Luồng chính** | 1. HR kích hoạt sàng lọc cho một tin tuyển dụng (`POST /api/v1/matching/screen-job/{job_id}`) hoặc hệ thống chạy tự động khi ứng viên nộp đơn.<br>2. **Tầng 1 – Hard Filter:** Lọc theo điều kiện tiên quyết (địa bàn làm việc tại Hà Nội, `total_exp_years >= min_experience_years`, các kỹ năng bắt buộc).<br>3. **Tầng 2 – Vector Semantic Search:** Tính độ tương đồng Cosine giữa `cv_embedding` và `jd_embedding` trực tiếp trên PostgreSQL `pgvector`.<br>4. **Tầng 3 – XAI Weighted Scoring:** Tổng hợp điểm theo trọng số cấu hình trên JD (mặc định: Kỹ năng 40%, Kinh nghiệm 30%, Địa điểm Hà Nội 15%, Học vấn 15%).<br>5. Sinh danh sách kỹ năng khớp (`matched_skills`), kỹ năng còn thiếu (`missing_skills`) và tự động tạo câu hỏi gợi ý phỏng vấn (`targeted_questions`) nhắm vào lỗ hổng kỹ năng. |
| **Luồng ngoại lệ** | - **2a. Không đạt Hard Filter:** Hệ thống vẫn lưu điểm phân tích lý do loại minh bạch (ví dụ: thiếu `min_yoe`) thay vì loại im lặng. |

#### 3. UC-CORE-07: Gợi ý việc làm IT theo Tech Stack & Địa bàn Hà Nội
| Thành phần | Nội dung đặc tả |
| :--- | :--- |
| **Mã & Tên UC** | `UC-CORE-07` – Gợi ý việc làm IT theo Tech Stack & Địa bàn Hà Nội |
| **Tác nhân** | Ứng viên (`CANDIDATE`) |
| **Tiền điều kiện** | Ứng viên truy cập cổng việc làm (nếu đã đăng nhập và có `Primary CV` sẽ dùng vector CV để xếp hạng). |
| **Hậu điều kiện** | Trả về danh sách tin tuyển dụng phù hợp kèm nhãn `% Match` và giải thích ngắn gọn. |
| **Luồng chính** | 1. Ứng viên chọn bộ lọc đặc thù: Quận/Huyện Hà Nội (Cầu Giấy, Nam Từ Liêm, Hòa Lạc...), Tech Stack, cấp bậc, hình thức làm việc, mức lương.<br>2. Backend thực thi truy vấn kết hợp `tsvector` Full-Text Search + chỉ mục `GIN` trên cột JSONB `must_have_skills` và `district_hanoi`.<br>3. Nếu có `Primary CV`, kết hợp phép tính khoảng cách vector `pgvector` để sắp xếp thứ tự ưu tiên và gắn **Match Badge (`XX%`)** lên từng Job Card. |
| **Luồng ngoại lệ** | - **2a. Không có kết quả khớp hoàn toàn:** Hệ thống mở rộng bán kính sang các quận lân cận tại Hà Nội hoặc gợi ý vị trí có cùng Tech Stack chính. |

#### 4. UC-CORE-10: Hiệu chuẩn Ánh mắt & Giám sát Liêm chính tại biên (WASM)
| Thành phần | Nội dung đặc tả |
| :--- | :--- |
| **Mã & Tên UC** | `UC-CORE-10` – Hiệu chuẩn Ánh mắt & Giám sát Liêm chính tại biên |
| **Tác nhân** | Ứng viên (`CANDIDATE`), Browser Client (`MediaPipe Face Mesh WASM`) |
| **Tiền điều kiện** | Tin tuyển dụng bật yêu cầu Camera giám sát; ứng viên cấp quyền Webcam trên trình duyệt. |
| **Hậu điều kiện** | Thiết lập ngưỡng chuẩn cá nhân $(R_{x\_\min}, R_{x\_\max}, R_{y\_\min}, R_{y\_\max})$ và ghi nhận các sự kiện vi phạm vào `proctoring_logs`. |
| **Luồng chính** | 1. Trước khi vào phòng phỏng vấn, giao diện hiển thị 5 điểm mốc (4 góc + tâm màn hình) trong 5 giây.<br>2. MediaPipe Face Mesh (478 điểm mốc) chạy cục bộ bằng WebAssembly/WebGL để đo dải tọa độ con ngươi chuẩn của riêng ứng viên (khử sai số do góc đặt webcam laptop).<br>3. Trong khi phỏng vấn, bộ lọc trung bình trượt hàm mũ (**EMA Smoothing**) khử nhiễu rung mắt tự nhiên.<br>4. Nếu hướng nhìn lệch ngoài ngưỡng liên tục $> 3.5\text{ giây}$, hoặc phát hiện nhiều khuôn mặt (`MULTI_FACE`), hoặc chuyển tab trình duyệt (`TAB_SWITCH`), Client gửi gói JSON telemetry nhẹ qua WebSocket lên server lưu vào `proctoring_logs`. |
| **Luồng ngoại lệ** | - **1a. Mất khuôn mặt trong khung hình hoặc che camera:** Hệ thống tạm dừng bộ đếm câu hỏi và hiển thị cảnh báo yêu cầu điều chỉnh lại góc camera. |

#### 5. UC-CORE-11: Điều phối Phiên phỏng vấn Thoại AI thời gian thực (WebSocket)
| Thành phần | Nội dung đặc tả |
| :--- | :--- |
| **Mã & Tên UC** | `UC-CORE-11` – Điều phối Phiên phỏng vấn Thoại AI thời gian thực |
| **Tác nhân** | Ứng viên (`CANDIDATE`), `AI_SERVICES` (Groq Whisper, LLM, Edge-TTS) |
| **Tiền điều kiện** | Phiên phỏng vấn trạng thái `SCHEDULED`, đã hoàn thành hiệu chuẩn thiết bị (Micro & Webcam). |
| **Hậu điều kiện** | Toàn bộ hội thoại được lưu vào `interview_questions`, trạng thái phiên chuyển sang `INTERVIEW_COMPLETED`. |
| **Luồng chính** | 1. Trình duyệt mở kết nối `WSS /ws/v1/interview/{session_id}`.<br>2. **Web Audio API** lấy mẫu âm thanh từ Micro thành các Audio Chunks đẩy liên tục qua WebSocket.<br>3. Backend chuyển tiếp âm thanh sang **Groq Whisper STT** (`whisper-large-v3-turbo`) gỡ băng tiếng Việt pha thuật ngữ IT trong $200\text{–}400\text{ ms}$.<br>4. Máy trạng thái hữu hạn (**Socratic FSM**) lưu trong Redis xác định pha hội thoại (Mở đầu $\rightarrow$ Câu hỏi kỹ thuật $\rightarrow$ Đào sâu Socratic $\rightarrow$ Kết thúc).<br>5. LLM sinh câu hỏi phản hồi theo cơ chế **Streaming**; từng cụm token đầu tiên được đẩy ngay sang **Edge-TTS** tạo Audio Chunks phát ngược về trình duyệt ứng viên.<br>6. Lặp lại cho đến khi hoàn thành đủ số câu hỏi cấu hình của JD (3–6 câu). |
| **Luồng ngoại lệ** | - **Mất kết nối WebSocket đột ngột:** Trạng thái FSM tại Redis được giữ trong 5 phút để ứng viên kết nối lại đúng câu hỏi đang dở. |

#### 6. UC-CORE-12: Tự động chấm điểm STAR & Xuất báo cáo Candidate Passport
| Thành phần | Nội dung đặc tả |
| :--- | :--- |
| **Mã & Tên UC** | `UC-CORE-12` – Tự động chấm điểm STAR & Xuất báo cáo Candidate Passport |
| **Tác nhân** | Nhà tuyển dụng (`RECRUITER`), `ASYNC_WORKERS` (Celery), `AI_SERVICES` (LLM) |
| **Tiền điều kiện** | Phiên phỏng vấn đã hoàn thành (`INTERVIEW_COMPLETED`), có đầy đủ transcript và `proctoring_logs`. |
| **Hậu điều kiện** | Lưu điểm STAR từng câu, điểm Radar 5 trục, `integrity_score`, và đường dẫn file PDF `passport_pdf_url` trong bảng `applications`. |
| **Luồng chính** | 1. Khi phiên phỏng vấn kết thúc, FastAPI kích hoạt Celery Task đánh giá hậu kỳ.<br>2. Worker gửi transcript từng câu hỏi cho LLM chấm điểm theo 4 thành tố **STAR** (Situation, Task, Action, Result) kèm ràng buộc **bắt buộc trích dẫn câu nói nguyên văn (`exact_quote`)** làm bằng chứng.<br>3. Hệ thống tính điểm liêm chính `integrity_score` (bắt đầu từ 100, trừ điểm theo số lần `TAB_SWITCH`, `GAZE_AVERTED`, `MULTI_FACE`).<br>4. Tổng hợp điểm **Biểu đồ Radar 5 trục** (Chuyên môn kỹ thuật, Tư duy giải quyết vấn đề, Giao tiếp, Xử lý áp lực, Độ tin cậy & Liêm chính).<br>5. Khi HR yêu cầu tải báo cáo (`GET .../passport-pdf`), hệ thống kết xuất file PDF 1–2 trang qua WeasyPrint/React-PDF. |
| **Luồng ngoại lệ** | - **2a. Câu trả lời quá ngắn hoặc lạc đề:** LLM ghi nhận bằng chứng thiếu thành tố Action/Result và gán điểm thấp kèm nhận xét cụ thể cho HR. |

#### 7. UC-CORE-14: Tra cứu Tri thức & Tìm việc làm qua Agentic Chatbot
| Thành phần | Nội dung đặc tả |
| :--- | :--- |
| **Mã & Tên UC** | `UC-CORE-14` – Tra cứu Tri thức & Tìm việc làm qua Agentic Chatbot |
| **Tác nhân** | Ứng viên (`CANDIDATE`), `AI_SERVICES` (LLM Function Calling) |
| **Tiền điều kiện** | Bảng `knowledge_chunks` đã được nạp dữ liệu và đánh chỉ mục HNSW + GIN; người dùng mở khung chat. |
| **Hậu điều kiện** | Trả về câu trả lời chính xác kèm nguồn trích dẫn (`citations`) hoặc danh sách Job Cards thực tế; lưu lịch sử hội thoại. |
| **Luồng chính** | 1. Người dùng gửi câu hỏi qua `POST /api/v1/chat/message` (kèm JWT nếu đã đăng nhập).<br>2. **Intent Router** phân loại ý định:<br>   - *Nhánh 1 (Hỏi chính sách/quy định phỏng vấn):* Thực thi **Hybrid Search** trên `knowledge_chunks` kết hợp `pgvector` Cosine (HNSW) và `tsvector` Full-Text Search (GIN), trộn hạng bằng **Reciprocal Rank Fusion (RRF)**.<br>   - *Nhánh 2 (Tìm việc làm IT / Tra cứu trạng thái hồ sơ cá nhân):* LLM gọi hàm (**Function Calling**) truy vấn SQL có tham số an toàn, áp dụng **Zero-Trust JWT Binding** (chỉ trả dữ liệu hồ sơ của chính `user_id` trong Token).<br>3. LLM tổng hợp câu trả lời chống ảo giác (Anti-Hallucination), đính kèm `citations` hoặc danh sách thẻ công việc tương tác. |
| **Luồng ngoại lệ** | - **2a. Không tìm thấy tài liệu tri thức liên quan:** Chatbot từ chối suy đoán và hướng dẫn người dùng liên hệ bộ phận HR. |

---

### 3.2.4. Biểu đồ hoạt động (Activity Diagrams)

Dưới đây là 2 sơ đồ hoạt động tiêu biểu nhất thể hiện rõ phân luồng theo Swimlane (có thể áp dụng tương tự cho 5 Core Use Case còn lại):

#### a) Activity Diagram – UC-CORE-05: Bóc tách CV đa cột & Chống gian lận PDF
```mermaid
flowchart TD
    Start([Bắt đầu: Ứng viên tải CV PDF]) --> Upload["FastAPI nhận file & lưu Object Storage"]
    Upload --> Enqueue["Đẩy task vào Redis Queue & trả 202 Accepted"]
    Enqueue --> PyMuPDF["Celery Worker đọc PDF bằng PyMuPDF (Tọa độ R^2)"]
    PyMuPDF --> CheckText{"Có lớp văn bản (Text layer)?"}
    CheckText -- Không --> ErrScan(["Báo lỗi: File scan ảnh không hỗ trợ"])
    CheckText -- Có --> XYCut["Chạy thuật toán Recursive XY-Cut tách cột"]
    XYCut --> AntiTamper["Kiểm tra tương phản WCAG < 1.2 & Prompt Injection"]
    AntiTamper --> IsTampered{"Phát hiện gian lận?"}
    IsTampered -- Có --> FlagCheat["Gắn cờ is_tampered = True & lưu tamper_reasons"]
    IsTampered -- Không --> LLMParse["LLM ép kiểu JSON theo Pydantic Schema"]
    FlagCheat --> LLMParse
    LLMParse --> Embed["Sinh Embedding Vector 1536 chiều"]
    Embed --> SaveDB["Lưu PostgreSQL + pgvector (COMPLETED)"]
    SaveDB --> End([Kết thúc])
```

#### b) Activity Diagram – UC-CORE-11 & UC-CORE-10: Phỏng vấn Thoại AI & Giám sát Liêm chính
```mermaid
flowchart TD
    Start([Bắt đầu vào phòng phỏng vấn]) --> Calib["Hiệu chuẩn ánh mắt 5 điểm trong 5 giây (MediaPipe WASM)"]
    Calib --> ConnectWS["Mở kết nối WebSocket & Web Audio API"]
    ConnectWS --> LoopCheck{"Còn câu hỏi trong FSM?"}
    LoopCheck -- Không --> TriggerEval["Kích hoạt Celery Worker chấm điểm STAR & Radar"]
    TriggerEval --> End([Kết thúc phiên phỏng vấn])
    LoopCheck -- Có --> Parallel["Song song: Thu âm Micro & Theo dõi Gaze EMA tại Client"]
    Parallel --> GazeCheck{"Lệch mắt > 3.5s / Chuyển tab?"}
    GazeCheck -- Có --> SendLog["Gửi JSON telemetry lưu proctoring_logs"]
    GazeCheck -- Không --> AudioStream["Đẩy Audio Chunks qua WebSocket"]
    SendLog --> AudioStream
    AudioStream --> STT["Groq Whisper STT gỡ băng (200-400ms)"]
    STT --> FSM["Socratic FSM (Redis) + LLM Streaming sinh câu hỏi đào sâu"]
    FSM --> TTS["Edge-TTS tổng hợp Audio Chunks phát về Client"]
    TTS --> LoopCheck
```

---

### 3.2.5. Biểu đồ tuần tự (Sequence Diagrams)

Biểu đồ tuần tự chuẩn 5 thành phần (**Actor $\rightarrow$ View/UI $\rightarrow$ Controller/Router $\rightarrow$ Service $\rightarrow$ DB/External**) cho **UC-CORE-06 (Hybrid XAI Matching)** và **UC-CORE-14 (Agentic RAG Chatbot)**:

#### a) Sequence Diagram – UC-CORE-06: Sàng lọc & Khớp nối Hybrid XAI
```mermaid
sequenceDiagram
    autonumber
    actor HR as Nhà tuyển dụng
    participant UI as Next.js JobsView
    participant API as FastAPI MatchingRouter
    participant Svc as HybridMatchingService
    participant DB as PostgreSQL + pgvector

    HR->>UI: Bấm "Chạy sàng lọc hồ sơ"
    UI->>API: POST /api/v1/matching/screen-job/{job_id} (JWT)
    API->>Svc: execute_hybrid_matching(job_id)
    Svc->>DB: Lấy thông tin JD (weights, must_have, jd_embedding)
    DB-->>Svc: JobRequirement
    Svc->>DB: Tầng 1 - Hard Filter (Quận Hà Nội, min_yoe, must_have)
    Svc->>DB: Tầng 2 - Vector Search (1 - (cv_embedding <=> jd_embedding))
    DB-->>Svc: Danh sách ứng viên & điểm Cosine
    Svc->>Svc: Tầng 3 - Tính điểm XAI 4 trụ cột & missing_skills
    Svc->>DB: Cập nhật bảng applications (xai_total_score, xai_breakdown)
    DB-->>Svc: OK
    Svc-->>API: MatchResultList
    API-->>UI: 200 OK (JSON XAI Breakdown)
    UI-->>HR: Hiển thị bảng xếp hạng ứng viên minh bạch
```

#### b) Sequence Diagram – UC-CORE-14: Tra cứu Tri thức & Tìm việc qua Chatbot
```mermaid
sequenceDiagram
    autonumber
    actor User as Ứng viên
    participant UI as ChatWidget (Next.js)
    participant API as FastAPI ChatRouter
    participant Agent as RAGAgentService
    participant DB as PostgreSQL (pgvector + tsvector)
    participant LLM as OpenAI / Gemini API

    User->>UI: Nhập câu hỏi tìm việc / quy định
    UI->>API: POST /api/v1/chat/message (JWT + message)
    API->>Agent: process_message(user_id, message)
    Agent->>LLM: Intent Routing & Function Calling Decision
    alt Nhánh 1: Tra cứu quy định công ty (Hybrid RAG)
        Agent->>DB: Hybrid Search (HNSW Vector + GIN tsvector + RRF)
        DB-->>Agent: Top-K knowledge_chunks + citations
    else Nhánh 2: Tìm việc Hà Nội / Xem tiến độ hồ sơ
        Agent->>DB: Thực thi SQL có tham số (Zero-Trust user_id filter)
        DB-->>Agent: Danh sách Jobs / Application status
    end
    Agent->>LLM: Tổng hợp câu trả lời Anti-Hallucination
    LLM-->>Agent: Response text
    Agent->>DB: Lưu chat_messages
    Agent-->>API: ChatResponse (text, matched_jobs, citations)
    API-->>UI: 200 OK
    UI-->>User: Hiển thị câu trả lời & Job Cards tương tác
```

---

### 3.2.6. Biểu đồ lớp (Class Diagram)

Kiến trúc hướng đối tượng theo mô hình phân lớp (`Router/Controller` $\rightarrow$ `Service/AI Pipeline` $\rightarrow$ `ORM Entity`):

```mermaid
classDiagram
    class User {
        +UUID id
        +String email
        +String role
        +String district_hanoi
        +Boolean is_active
    }
    class Company {
        +UUID id
        +UUID recruiter_id
        +String name
        +String company_type
        +String district_hanoi
        +JSONB tech_stack
    }
    class Job {
        +UUID id
        +UUID company_id
        +String title
        +String level
        +String work_mode
        +String district_hanoi
        +JSONB must_have_skills
        +JSONB scoring_weights
        +Vector jd_embedding
    }
    class Resume {
        +UUID id
        +UUID candidate_id
        +String file_url
        +JSONB parsed_json
        +Float total_exp_years
        +Boolean is_tampered
        +Vector cv_embedding
    }
    class Application {
        +UUID id
        +UUID job_id
        +UUID candidate_id
        +UUID resume_id
        +String status
        +Float xai_total_score
        +JSONB xai_breakdown
        +JSONB star_radar_scores
        +Int integrity_score
        +String passport_pdf_url
    }
    class InterviewSession {
        +UUID id
        +UUID application_id
        +String status
        +Text overall_evaluation
    }
    class InterviewQuestion {
        +UUID id
        +UUID session_id
        +Int question_order
        +Text question_text
        +Text candidate_answer_transcript
        +Float star_situation_score
        +Text star_evidence_quote
    }
    class ProctoringLog {
        +UUID id
        +UUID session_id
        +String event_type
        +Float timestamp_offset_seconds
        +Float duration_seconds
    }
    class KnowledgeChunk {
        +UUID id
        +UUID company_id
        +String doc_title
        +Text chunk_content
        +Vector chunk_embedding
    }

    User "1" --> "0..1" Company : quản lý
    User "1" --> "0..5" Resume : sở hữu
    Company "1" --> "0..*" Job : đăng tuyển
    Company "1" --> "0..*" KnowledgeChunk : sở hữu tri thức
    Job "1" --> "0..*" Application : nhận hồ sơ
    Resume "1" --> "0..*" Application : đính kèm
    Application "1" --> "0..1" InterviewSession : có phiên
    InterviewSession "1" --> "1..*" InterviewQuestion : gồm câu hỏi
    InterviewSession "1" --> "0..*" ProctoringLog : ghi nhận vi phạm
```

**Các lớp Dịch vụ & AI Pipeline chính (`backend/app/services/` & `backend/app/ai/`):**
- `ResumeParserService` & `AntiTamperDetector`: Đọc tọa độ `PyMuPDF`, thực thi `Recursive XY-Cut`, kiểm tra WCAG 2.1 và Prompt Injection.
- `HybridMatchingService`: Lọc cứng, tính Cosine Similarity trên `pgvector`, tổng hợp điểm XAI và sinh `targeted_questions`.
- `SocraticDialogManager`: Quản lý máy trạng thái hữu hạn (FSM) trên Redis, điều phối luồng STT $\rightarrow$ LLM $\rightarrow$ TTS.
- `STAREvaluationService` & `PassportPDFGenerator`: Chấm điểm 4 thành tố STAR có trích dẫn chứng cứ, tính `integrity_score`, xuất PDF.
- `RAGAgentService`: Định tuyến ý định, Hybrid Search RRF và Agentic Function Calling.

---

## 3.3. Thiết kế Cơ sở dữ liệu (Database Design)

### 3.3.1. Mô hình thực thể liên kết (ERD)

Cơ sở dữ liệu của hệ thống **SmartHire** được thiết kế gồm **20 bảng** lưu trữ trên nền tảng **PostgreSQL 16 + pgvector**, phân nhóm theo đúng 4 phân hệ nghiệp vụ để đảm bảo tính toàn vẹn dữ liệu (ACID) và khả năng mở rộng cho các truy vấn Vector/Full-Text Search.

#### a) Sơ đồ thực thể liên kết tổng thể (ERD)

```mermaid
erDiagram
    users ||--o| candidate_profiles : "1:1 sở hữu"
    users ||--o{ notifications : "1:N nhận"
    users ||--o{ companies : "1:N quản lý"
    users ||--o{ recruitment_campaigns : "1:N tạo"
    users ||--o{ resumes : "1:N tải lên"
    users ||--o{ cv_builder_documents : "1:N soạn thảo"
    users ||--o{ applications : "1:N nộp đơn"
    users ||--o{ saved_jobs : "1:N lưu tin"
    users ||--o{ recommendation_feedback : "1:N phản hồi"
    users ||--o{ resume_views_and_unlocks : "1:N xem/mở khóa"
    users ||--o{ interview_sessions : "1:N tham gia"
    users ||--o{ chat_sessions : "1:N hội thoại"
    users ||--o{ admin_audit_logs : "1:N thực hiện"

    companies ||--o{ recruitment_campaigns : "1:N tổ chức"
    companies ||--o{ jobs : "1:N đăng tuyển"
    companies ||--o{ resume_views_and_unlocks : "1:N thực hiện"
    recruitment_campaigns ||--o{ jobs : "1:N gom nhóm"

    jobs ||--o{ applications : "1:N nhận hồ sơ"
    jobs ||--o{ saved_jobs : "1:N được lưu"
    jobs ||--o{ recommendation_feedback : "1:N được đánh giá"
    jobs ||--o{ interview_sessions : "1:N gắn với"

    resumes ||--o{ applications : "1:N đính kèm"
    resumes ||--o{ cv_builder_documents : "1:N liên kết"
    resumes ||--o{ resume_views_and_unlocks : "1:N được xem"
    resumes ||--o{ recommendation_feedback : "1:N đối chiếu"

    cv_templates ||--o{ cv_builder_documents : "1:N áp dụng mẫu"

    applications ||--o| interview_sessions : "1:1 phỏng vấn"
    interview_sessions ||--o{ interview_turns : "1:N lượt hỏi đáp"

    chat_sessions ||--o{ chat_messages : "1:N chứa tin nhắn"
```

#### b) Danh sách đầy đủ và mô tả chi tiết nghiệp vụ 20 bảng dữ liệu

##### Nhóm 1: Phân hệ Quản trị Nền tảng & Tuyển dụng Cốt lõi (PH-01)
| STT | Tên bảng | Khóa chính / Khóa ngoại tiêu biểu | Mô tả chi tiết nghiệp vụ |
| :-: | :--- | :--- | :--- |
| 1 | `users` | PK: `id` | Lưu trữ thông tin định danh tài khoản của toàn bộ người dùng (`CANDIDATE`, `RECRUITER`, `ADMIN`), mật khẩu mã hóa `bcrypt`, trạng thái hoạt động (`is_active`), số điện thoại và quận/huyện cư trú tại Hà Nội. |
| 2 | `candidate_profiles` | PK/FK: `user_id` $\rightarrow$ `users.id` | Mở rộng thông tin nghề nghiệp cho ứng viên CNTT (quan hệ 1-1 với `users`): chức danh mục tiêu (`headline_title`), cấp bậc hiện tại (`INTERN`–`LEAD`), số năm kinh nghiệm, kỹ năng JSONB, các quận mong muốn tại Hà Nội, mức lương kỳ vọng và hình thức làm việc (`ONSITE`/`HYBRID`/`REMOTE`). |
| 3 | `companies` | PK: `id`, FK: `recruiter_id` | Lưu trữ hồ sơ doanh nghiệp CNTT tại Hà Nội: tên công ty, mã số thuế (`tax_code`), loại hình (`PRODUCT`, `OUTSOURCING`, `STARTUP`), quy mô nhân sự, Tech Stack chủ đạo, địa chỉ chi tiết theo quận/huyện và cờ xác thực (`is_verified`) do Admin duyệt. |
| 4 | `recruitment_campaigns` | PK: `id`, FK: `company_id`, `recruiter_id` | Quản lý các chiến dịch tuyển dụng theo đợt/dự án (ví dụ: *Tuyển dụng Fresher Java Q4*), lưu thời gian bắt đầu/kết thúc và trạng thái chiến dịch để gom nhóm nhiều tin tuyển dụng (`jobs`). |
| 5 | `jobs` | PK: `id`, FK: `company_id`, `campaign_id` | Lưu trữ chi tiết tin tuyển dụng (JD): tiêu đề, cấp bậc, hình thức làm việc, quận/huyện Hà Nội, khoảng lương, `must_have_skills`, `nice_to_have_skills`, cấu hình trọng số chấm điểm (`scoring_weights`), cấu hình phỏng vấn AI và vector nhúng `jd_embedding` phục vụ tìm kiếm ngữ nghĩa. |
| 6 | `saved_jobs` | PK kép: `(candidate_id, job_id)` | Bảng trung gian (quan hệ N-N) cho phép ứng viên đánh dấu lưu/yêu thích các tin tuyển dụng để xem lại hoặc nộp hồ sơ sau. |
| 7 | `cv_templates` | PK: `id` | Danh mục các mẫu thiết kế CV chuẩn ATS dành riêng cho ngành CNTT (`template_code`, tên mẫu, ảnh xem trước, trạng thái kích hoạt). |
| 8 | `cv_builder_documents` | PK: `id`, FK: `candidate_id`, `linked_resume_id` | Lưu trữ cấu trúc nội dung JSON (`content_json`) của các bản CV do ứng viên tự soạn thảo trên Trình tạo CV trực tuyến (IT CV Builder) trước hoặc sau khi xuất ra file PDF lưu ở `resumes`. |
| 9 | `notifications` | PK: `id`, FK: `user_id` | Lưu trữ thông báo hệ thống thời gian thực gửi tới người dùng (ví dụ: bóc tách CV hoàn tất, có lời mời phỏng vấn AI, HR chuyển trạng thái trên Kanban) kèm trạng thái đã đọc (`is_read`). |
| 10 | `master_categories` | PK: `id` | Quản lý các danh mục chuẩn dùng chung toàn hệ thống (Danh sách Quận/Huyện Hà Nội, Từ điển Tech Stack chuẩn hóa, Cấp bậc IT) giúp đồng bộ bộ lọc tìm kiếm và chuẩn hóa dữ liệu AI. |
| 11 | `admin_audit_logs` | PK: `id`, FK: `admin_id` | Ghi nhận nhật ký kiểm toán các thao tác quản trị cấp cao của `ADMIN` (phê duyệt/từ chối công ty, khóa tài khoản, duyệt tin tuyển dụng, chỉnh sửa danh mục) phục vụ truy vết bảo mật. |

##### Nhóm 2: Phân hệ Bóc tách CV & Sàng lọc Thông minh (PH-02)
| STT | Tên bảng | Khóa chính / Khóa ngoại tiêu biểu | Mô tả chi tiết nghiệp vụ |
| :-: | :--- | :--- | :--- |
| 12 | `resumes` | PK: `id`, FK: `candidate_id` | Lưu trữ kho CV của ứng viên (tối đa 5 CV/ứng viên): đường dẫn file PDF, văn bản thô, dữ liệu bóc tách chuẩn hóa (`parsed_json`), kỹ năng đã chuẩn hóa (`normalized_skills`), tổng số năm kinh nghiệm, cờ CV mặc định (`is_primary`), kết quả kiểm tra chống gian lận (`is_tampered`, `risk_score`, `tamper_reasons`) và vector nhúng `cv_embedding`. |
| 13 | `applications` | PK: `id`, FK: `job_id`, `candidate_id`, `resume_id` | Bảng trung tâm liên kết Ứng viên – Tin tuyển dụng – CV: theo dõi trạng thái tuyển dụng trên bảng Kanban, lưu tổng điểm tương thích (`xai_total_score`), phân rã lý do 4/6 trụ cột (`xai_breakdown`), câu hỏi gợi ý (`targeted_questions`), điểm Radar 5 trục, điểm liêm chính (`integrity_score`) và URL báo cáo PDF `passport_pdf_url`. |
| 14 | `recommendation_feedback` | PK: `id`, FK: `candidate_id`, `job_id`, `resume_id` | Lưu trữ phản hồi tường minh của ứng viên (`LIKE` / `DISMISS` kèm lý do) đối với các tin tuyển dụng do AI gợi ý, làm dữ liệu đầu vào tinh chỉnh độ chính xác của mô hình gợi ý việc làm Hà Nội. |
| 15 | `resume_views_and_unlocks` | PK: `id`, FK: `company_id`, `recruiter_id`, `resume_id` | Theo dõi lịch sử nhà tuyển dụng xem hoặc mở khóa thông tin liên hệ của ứng viên trong Kho dữ liệu Ứng viên Chủ động (Talent Pool), phục vụ kiểm soát hạn mức và bảo vệ quyền riêng tư. |

##### Nhóm 3: Phân hệ Trợ lý Phỏng vấn AI & Giám sát Liêm chính (PH-03)
| STT | Tên bảng | Khóa chính / Khóa ngoại tiêu biểu | Mô tả chi tiết nghiệp vụ |
| :-: | :--- | :--- | :--- |
| 16 | `interview_sessions` | PK: `id`, FK: `application_id` (Unique), `candidate_id`, `job_id` | Quản lý vòng đời của một phiên phỏng vấn thoại AI gắn với đơn ứng tuyển (`SCHEDULED` $\rightarrow$ `IN_PROGRESS` $\rightarrow$ `COMPLETED`), lưu cấu hình hiệu chuẩn ánh mắt, điểm tổng kết, nhận xét tổng quan cho HR (`summary_feedback`), điểm liêm chính và nhật ký vi phạm proctoring trong phiên. |
| 17 | `interview_turns` | PK: `id`, FK: `session_id` | Lưu chi tiết từng lượt hỏi – đáp theo thứ tự (`turn_index`) trong phiên phỏng vấn Socratic: nội dung câu hỏi AI sinh ra, transcript câu trả lời của ứng viên, điểm đánh giá theo khung STAR (Situation, Task, Action, Result), trích dẫn nguyên văn bằng chứng (`exact_quote`) và nhận xét chi tiết. |

##### Nhóm 4: Phân hệ Tra cứu Tri thức & Báo cáo Quản trị (PH-04)
| STT | Tên bảng | Khóa chính / Khóa ngoại tiêu biểu | Mô tả chi tiết nghiệp vụ |
| :-: | :--- | :--- | :--- |
| 18 | `knowledge_chunks` | PK: `id` | Lưu trữ các phân đoạn tri thức tuyển dụng/văn hóa doanh nghiệp đã qua bước `Semantic Chunking`, kèm vector nhúng (`embedding`) và chỉ mục toàn văn bản (`tsv_content`) phục vụ truy vấn Hybrid Search RRF cho Chatbot RAG. |
| 19 | `chat_sessions` | PK: `id`, FK: `user_id` (Nullable cho khách) | Quản lý từng phiên hội thoại riêng biệt của người dùng với Chatbot SmartHire, lưu tiêu đề cuộc trò chuyện và thời điểm khởi tạo để hiển thị lại lịch sử chat. |
| 20 | `chat_messages` | PK: `id`, FK: `session_id` | Lưu toàn bộ tin nhắn trao đổi theo từng lượt (`USER` / `ASSISTANT`) trong một phiên chat, kèm danh sách công cụ Function Calling đã kích hoạt và nguồn trích dẫn (`citations`) để đảm bảo tính minh bạch, chống ảo giác. |

---

### 3.3.2. Mô hình dữ liệu quan hệ (Relational Schema)

Hệ thống hợp nhất dữ liệu quan hệ có cấu trúc, dữ liệu bán cấu trúc (`JSONB`), chỉ mục toàn văn bản (`tsvector`) và không gian Vector 1536 chiều (`pgvector`) trong **PostgreSQL 16**:

```sql
CREATE EXTENSION IF NOT EXISTS vector;

-- 1. Bảng Người dùng (users)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(20) CHECK (role IN ('CANDIDATE', 'RECRUITER', 'ADMIN')) NOT NULL,
    phone VARCHAR(20),
    district_hanoi VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Bảng Công ty (companies)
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

-- 3. Bảng Tin tuyển dụng (jobs)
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
    must_have_skills JSONB NOT NULL,
    nice_to_have_skills JSONB DEFAULT '[]',
    description TEXT NOT NULL,
    requirements TEXT NOT NULL,
    scoring_weights JSONB DEFAULT '{"skill": 0.4, "exp": 0.3, "location": 0.15, "edu": 0.15}',
    jd_embedding vector(1536),
    status VARCHAR(20) DEFAULT 'PUBLISHED',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Bảng Hồ sơ CV Ứng viên (resumes)
CREATE TABLE resumes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    candidate_id UUID REFERENCES users(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    raw_text TEXT,
    parsed_json JSONB,
    normalized_skills JSONB DEFAULT '[]',
    total_exp_years FLOAT DEFAULT 0,
    is_tampered BOOLEAN DEFAULT FALSE,
    tamper_reasons JSONB DEFAULT '[]',
    cv_embedding vector(1536),
    is_primary BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Bảng Đơn ứng tuyển & Điểm XAI/STAR (applications)
CREATE TABLE applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES jobs(id) ON DELETE CASCADE,
    candidate_id UUID REFERENCES users(id) ON DELETE CASCADE,
    resume_id UUID REFERENCES resumes(id) ON DELETE SET NULL,
    status VARCHAR(30) DEFAULT 'PENDING',
    xai_total_score FLOAT,
    xai_breakdown JSONB,
    targeted_questions JSONB DEFAULT '[]',
    star_radar_scores JSONB,
    integrity_score INT DEFAULT 100,
    passport_pdf_url TEXT,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Bảng Phiên phỏng vấn AI (interview_sessions)
CREATE TABLE interview_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id UUID UNIQUE REFERENCES applications(id) ON DELETE CASCADE,
    status VARCHAR(30) DEFAULT 'SCHEDULED',
    started_at TIMESTAMP,
    ended_at TIMESTAMP,
    overall_evaluation TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Bảng Câu hỏi & Đánh giá STAR (interview_questions)
CREATE TABLE interview_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES interview_sessions(id) ON DELETE CASCADE,
    question_order INT NOT NULL,
    question_text TEXT NOT NULL,
    candidate_answer_transcript TEXT,
    star_situation_score FLOAT,
    star_task_score FLOAT,
    star_action_score FLOAT,
    star_result_score FLOAT,
    star_evidence_quote TEXT,
    feedback TEXT
);

-- 8. Bảng Nhật ký Giám sát Liêm chính (proctoring_logs)
CREATE TABLE proctoring_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID REFERENCES interview_sessions(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- GAZE_AVERTED, TAB_SWITCH, MULTI_FACE
    timestamp_offset_seconds FLOAT NOT NULL,
    duration_seconds FLOAT NOT NULL,
    confidence_score FLOAT,
    metadata JSONB
);

-- 9. Bảng Tri thức RAG Doanh nghiệp (knowledge_chunks)
CREATE TABLE knowledge_chunks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    doc_title VARCHAR(255) NOT NULL,
    chunk_content TEXT NOT NULL,
    chunk_embedding vector(1536),
    tsv_content tsvector GENERATED ALWAYS AS (to_tsvector('simple', chunk_content)) STORED,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

### 3.3.3. Từ điển dữ liệu (Data Dictionary)

Dưới đây là từ điển dữ liệu chi tiết cho các bảng trọng tâm của hệ thống:

#### Bảng `resumes` (Hồ sơ CV Ứng viên)
| Tên trường | Kiểu dữ liệu | Kích thước | Ràng buộc | Mô tả ý nghĩa |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | 16 bytes | PK, Not Null | Khóa chính định danh bản ghi CV |
| `candidate_id` | `UUID` | 16 bytes | FK (`users.id`), Not Null | Mã ứng viên sở hữu CV |
| `file_name` | `VARCHAR` | 255 | Not Null | Tên gốc tệp tin PDF tải lên |
| `file_url` | `TEXT` | - | Not Null | Đường dẫn lưu trữ file trên Object Storage |
| `parsed_json` | `JSONB` | - | Nullable | Dữ liệu bóc tách chuẩn hóa theo Pydantic Schema |
| `normalized_skills` | `JSONB` | - | Default `'[]'` | Danh sách kỹ năng IT đã chuẩn hóa |
| `total_exp_years` | `FLOAT` | 4 bytes | Default `0` | Tổng số năm kinh nghiệm suy xuất từ CV |
| `is_tampered` | `BOOLEAN` | 1 byte | Default `FALSE` | Cờ cảnh báo phát hiện chữ trắng/Prompt Injection |
| `tamper_reasons` | `JSONB` | - | Default `'[]'` | Chi tiết các bằng chứng gian lận phát hiện được |
| `cv_embedding` | `vector(1536)` | 6144 bytes | Nullable | Vector ngữ nghĩa 1536 chiều của hồ sơ |
| `is_primary` | `BOOLEAN` | 1 byte | Default `FALSE` | Đánh dấu CV mặc định dùng để gợi ý việc làm |

#### Bảng `applications` (Đơn ứng tuyển & Kết quả XAI/STAR)
| Tên trường | Kiểu dữ liệu | Kích thước | Ràng buộc | Mô tả ý nghĩa |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | 16 bytes | PK, Not Null | Khóa chính đơn ứng tuyển |
| `job_id` | `UUID` | 16 bytes | FK (`jobs.id`), Not Null | Mã tin tuyển dụng |
| `candidate_id` | `UUID` | 16 bytes | FK (`users.id`), Not Null | Mã ứng viên |
| `resume_id` | `UUID` | 16 bytes | FK (`resumes.id`), Nullable | CV sử dụng khi nộp đơn |
| `status` | `VARCHAR` | 30 | Default `'PENDING'` | Trạng thái trên Kanban (`PENDING`, `CV_SCREENED`, `INTERVIEW_INVITED`, `INTERVIEW_COMPLETED`, `HR_REVIEWING`, `OFFERED`, `REJECTED`) |
| `xai_total_score` | `FLOAT` | 4 bytes | Nullable | Điểm tương thích tổng hợp CV–JD (thang 100) |
| `xai_breakdown` | `JSONB` | - | Nullable | Điểm chi tiết 4 trụ cột & `missing_skills` |
| `targeted_questions` | `JSONB` | - | Default `'[]'` | Câu hỏi gợi ý sinh tự động từ lỗ hổng kỹ năng |
| `star_radar_scores` | `JSONB` | - | Nullable | Điểm 5 trục năng lực phục vụ vẽ biểu đồ Radar |
| `integrity_score` | `INT` | 4 bytes | Default `100` | Điểm liêm chính (khởi tạo 100, trừ theo vi phạm) |
| `passport_pdf_url` | `TEXT` | - | Nullable | Đường dẫn tải báo cáo PDF `Candidate Passport` |

#### Bảng `proctoring_logs` (Nhật ký Giám sát Liêm chính)
| Tên trường | Kiểu dữ liệu | Kích thước | Ràng buộc | Mô tả ý nghĩa |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | 16 bytes | PK, Not Null | Khóa chính bản ghi sự kiện vi phạm |
| `session_id` | `UUID` | 16 bytes | FK (`interview_sessions.id`) | Mã phiên phỏng vấn AI |
| `event_type` | `VARCHAR` | 50 | Not Null | Loại vi phạm (`GAZE_AVERTED`, `TAB_SWITCH`, `MULTI_FACE`) |
| `timestamp_offset_seconds` | `FLOAT` | 4 bytes | Not Null | Thời điểm xảy ra tính từ lúc bắt đầu phiên (giây) |
| `duration_seconds` | `FLOAT` | 4 bytes | Not Null | Thời lượng kéo dài của hành vi vi phạm (giây) |
| `confidence_score` | `FLOAT` | 4 bytes | Nullable | Độ tin cậy từ mô hình MediaPipe WASM |

---

## 3.4. Thiết kế kiến trúc và giao diện người dùng (UI/UX)

### 3.4.1. Kiến trúc tổng thể hệ thống

Hệ thống được thiết kế theo mô hình **Modular Monolith bất đồng bộ kết hợp Xử lý tại biên (Edge Computing)**:

```text
+-----------------------------------------------------------------------------------+
|               TẦNG TRÌNH CHIẾU & CLIENT-SIDE EDGE (Next.js 14)                    |
|  [SEO Job Pages (SSR)]   [Applicant Kanban]   [Web Audio API]   [MediaPipe WASM]  |
+------------------------------------------+----------------------------------------+
                                           | HTTP (REST) / WSS (WebSocket)
+------------------------------------------v----------------------------------------+
|                     TẦNG API GATEWAY (FastAPI Async ASGI)                         |
|      [JWT / RBAC Security]   [Pydantic v2 DTO]   [WebSocket Interview Router]     |
+---------------------+--------------------------------------+----------------------+
                      |                                      |
                      v                                      v
+-------------------------------------+   +-----------------------------------------+
|     ASYNC WORKERS & CACHE           |   |       AI CLOUD INFERENCE ENGINES        |
|  - Redis 7: FSM Interview State     |   |  - Groq LPU: Whisper STT (200-400ms)    |
|  - Celery: XY-Cut PDF Parser Worker |   |  - OpenAI/Gemini: Socratic & STAR Eval  |
|  - WeasyPrint: PDF Export Worker    |   |  - Edge-TTS: Voice Synthesizer          |
+---------------------+---------------+   +-----------------------------------------+
                      |
                      v
+-----------------------------------------------------------------------------------+
|               TẦNG CƠ SỞ DỮ LIỆU HỢP NHẤT (PostgreSQL 16 + pgvector)             |
|   [Relational Tables (ACID)]   [JSONB + GIN]   [Vector 1536 Embeddings (HNSW)]    |
+-----------------------------------------------------------------------------------+
```

---

### 3.4.2. Sơ đồ điều hướng trang (Sitemap)

```text
SmartHire Web Application (Next.js 14 App Router)
├── Công khai & Ứng viên (Candidate Portal)
│   ├── / (Trang chủ & Khung Chatbot Hybrid RAG)
│   ├── /jobs (Tìm kiếm việc làm IT Hà Nội theo Quận, Tech Stack, Lương)
│   │   └── /jobs/[id] (Chi tiết JD & Pre-Apply CV Check)
│   ├── /candidate/resumes (Quản lý kho tối đa 5 CV & Trình tạo CV chuẩn ATS)
│   ├── /candidate/applications (Theo dõi trạng thái ứng tuyển thời gian thực)
│   └── /interview/[session_id] (Kiểm tra Micro/Cam -> Hiệu chuẩn 5s -> Phòng phỏng vấn AI)
├── Nhà tuyển dụng (Recruiter ATS Workspace)
│   ├── /recruiter/dashboard (Thống kê phễu tuyển dụng & chỉ số hiệu suất)
│   ├── /recruiter/company (Quản lý hồ sơ công ty CNTT & địa chỉ Hà Nội)
│   ├── /recruiter/jobs (Tạo/Sửa JD, cấu hình trọng số chấm điểm & câu hỏi AI)
│   ├── /recruiter/kanban/[job_id] (Bảng Kanban kéo thả + Công tắc Blind Hiring Mode)
│   ├── /recruiter/applications/[app_id] (Điểm XAI, Radar 5 trục, Audit Log, Tải PDF Passport)
│   └── /recruiter/knowledge (Quản lý tài liệu tri thức Chatbot RAG)
└── Quản trị viên (Admin Console)
    ├── /admin/users (Quản lý & khóa/mở tài khoản)
    └── /admin/jobs (Kiểm duyệt tin tuyển dụng & doanh nghiệp)
```

---

### 3.4.3. Thiết kế giao diện chi tiết (Wireframe / Mockup)

1. **Nhóm màn hình Ứng viên (Candidate Portal):**
   - **Cổng tìm kiếm việc làm Hà Nội:** Thanh tìm kiếm từ khóa + Bộ lọc bên trái (Quận/Huyện Hà Nội, Tech Stack, Level, Work Mode, Mức lương). Mỗi Job Card hiển thị nhãn `Độ phù hợp: XX%` nếu ứng viên đã có Primary CV.
   - **Phòng phỏng vấn Thoại AI:** Chính giữa là vòng tròn sóng âm (Audio Visualizer) thể hiện trạng thái AI đang nghe/đang nói kèm phụ đề câu hỏi theo thời gian thực; góc phải hiển thị khung Webcam nhỏ với lưới điểm mốc MediaPipe và trạng thái hiệu chuẩn ánh mắt.
2. **Nhóm màn hình Nhà tuyển dụng (Recruiter ATS Workspace):**
   - **Bảng Kanban Ứng viên:** Chia cột theo tiến trình (`PENDING` $\rightarrow$ `OFFERED`). Trên mỗi thẻ hiển thị điểm XAI (xanh lá), điểm STAR và nhãn cảnh báo đỏ (`⚠️ Cheat Detected` nếu `is_tampered = True` hoặc vi phạm webcam). Góc trên có công tắc **Blind Hiring Mode** để ẩn danh tính cá nhân ứng viên.
   - **Chi tiết Báo cáo Candidate Passport:** Bố cục 2 cột gồm Biểu đồ Radar 5 trục (Recharts), bảng điểm STAR kèm trích dẫn `exact_quote`, nhật ký thời gian vi phạm liêm chính và nút tải xuống file PDF 1–2 trang.

---

## 3.5. Thiết kế giao diện lập trình ứng dụng (API Design)

### 3.5.1. Quy chuẩn thiết kế API

- **Kiến trúc giao tiếp:** RESTful API (`HTTP/HTTPS`) cho nghiệp vụ CRUD, sàng lọc, báo cáo; WebSocket (`WSS`) cho luồng âm thanh và telemetry phỏng vấn thời gian thực.
- **Định dạng dữ liệu:** `application/json` (UTF-8), xác thực schema đầu vào/đầu ra bằng **Pydantic v2**.
- **Cơ chế xác thực:** Header `Authorization: Bearer <access_token>`.
- **Bảng mã lỗi HTTP chuẩn:**

| Mã HTTP | Ý nghĩa | Ngữ cảnh sử dụng trong SmartHire |
| :---: | :--- | :--- |
| `200` | `OK` | Truy vấn dữ liệu, chạy sàng lọc XAI, trả lời Chatbot thành công |
| `201` | `Created` | Tạo mới JD, tạo đơn ứng tuyển, đăng ký tài khoản thành công |
| `202` | `Accepted` | Tiếp nhận file CV PDF và đẩy vào hàng đợi Celery bất đồng bộ |
| `400` | `Bad Request` | File vượt quá 5MB, sai định dạng PDF, tham số truy vấn không hợp lệ |
| `401` | `Unauthorized` | Thiếu Token hoặc JWT Access Token đã hết hạn |
| `403` | `Forbidden` | Sai vai trò RBAC (ví dụ Candidate gọi API của Recruiter/Admin) |
| `422` | `Unprocessable Entity` | Lỗi kiểm tra kiểu dữ liệu Pydantic v2 |
| `500` | `Internal Server Error` | Lỗi kết nối dịch vụ AI hoặc cơ sở dữ liệu |

---

### 3.5.2. Đặc tả chi tiết các API theo phân hệ

#### Phân hệ 1 (PH-01): Quản trị Nền tảng & Tuyển dụng Cốt lõi
| Method | Endpoint | Mô tả chức năng | Role |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | Đăng nhập và cấp cặp JWT Token | Public |
| `POST` | `/api/v1/jobs` | Tạo tin tuyển dụng kèm trọng số `scoring_weights` | `RECRUITER` |
| `GET` | `/api/v1/jobs` | Tìm kiếm việc làm theo quận Hà Nội, Tech Stack, mức lương | Public / `CANDIDATE` |
| `POST` | `/api/v1/applications` | Ứng tuyển 1-Click vào tin tuyển dụng | `CANDIDATE` |
| `PATCH` | `/api/v1/applications/{app_id}/status` | Chuyển trạng thái ứng viên trên bảng Kanban | `RECRUITER` |

#### Phân hệ 2 (PH-02): Bóc tách CV & Sàng lọc Thông minh
- **Endpoint 1:** `POST /api/v1/resumes/upload` (`CANDIDATE`) – Tải lên CV PDF để bóc tách bất đồng bộ.
  - **Request:** `Content-Type: multipart/form-data`, trường `file`.
  - **Response (`202 Accepted`):**
```json
{
  "code": 202,
  "message": "CV file accepted for asynchronous parsing",
  "data": {
    "task_id": "c8a14782-b7e2-411a-8bb7-a10c9a632145",
    "file_name": "NguyenVanA_Backend_CV.pdf",
    "status": "PROCESSING"
  }
}
```
- **Endpoint 2:** `POST /api/v1/matching/screen-job/{job_id}` (`RECRUITER`) – Chạy thuật toán Hybrid XAI Matching.
  - **Response (`200 OK`):**
```json
{
  "job_id": "8f3b6c20-7a5d-4f63-9d48-3d1498b31a20",
  "total_candidates": 1,
  "results": [
    {
      "application_id": "550e8400-e29b-41d4-a716-446655440000",
      "candidate_id": "a1b2c3d4-0000-1111-2222-333344445555",
      "xai_total_score": 84.5,
      "is_tampered": false,
      "breakdown": {
        "skill_score": 88.0,
        "experience_score": 85.0,
        "location_score": 100.0,
        "education_score": 70.0
      },
      "matched_skills": ["Python", "FastAPI", "PostgreSQL", "Docker"],
      "missing_skills": ["Kubernetes", "Redis Cluster"]
    }
  ]
}
```

#### Phân hệ 3 (PH-03): Trợ lý Phỏng vấn AI & Giám sát Liêm chính
- `POST /api/v1/interview/sessions/{session_id}/calibrate` (`CANDIDATE`): Lưu dải ngưỡng hiệu chuẩn ánh mắt 5 giây.
- `WSS /ws/v1/interview/{session_id}` (`CANDIDATE`): Kênh song công truyền Audio Chunks (Web Audio API $\leftrightarrow$ Edge-TTS) và sự kiện giám sát liêm chính:
```json
{
  "type": "PROCTORING_EVENT",
  "event": "GAZE_AVERTED",
  "duration": 3.8,
  "confidence": 0.94
}
```
- `POST /api/v1/interview/sessions/{session_id}/evaluate-star` (`SYSTEM` / `RECRUITER`): Kích hoạt chấm điểm STAR kèm bằng chứng và tính Radar 5 trục.
- `GET /api/v1/interview/applications/{app_id}/passport-pdf` (`RECRUITER`): Tải xuống tệp PDF `Candidate Passport`.

#### Phân hệ 4 (PH-04): Chatbot Hybrid RAG & Báo cáo Quản trị
- **Endpoint 1:** `POST /api/v1/chat/message` (`CANDIDATE` / Public) – Gửi tin nhắn tới Agentic Chatbot.
  - **Request Body:**
```json
{
  "message": "Tìm cho tôi các vị trí Backend Python tại khu vực Cầu Giấy mức lương trên 20 triệu",
  "conversation_id": "99a0b1c2-3344-5566-7788-99aabbccddeeff"
}
```
  - **Response (`200 OK`):**
```json
{
  "response_text": "Dưới đây là vị trí Backend Python phù hợp tại quận Cầu Giấy đang tuyển dụng:",
  "intent": "JOB_SEARCH_TOOL",
  "tool_invoked": "search_jobs_by_criteria",
  "matched_jobs": [
    {
      "job_id": "8f3b6c20-7a5d-4f63-9d48-3d1498b31a20",
      "title": "Senior Python Backend Engineer",
      "company": "Công ty Công nghệ Alpha",
      "location": "Duy Tân, Cầu Giấy, Hà Nội",
      "salary": "25 - 35 triệu"
    }
  ],
  "citations": []
}
```
- **Endpoint 2:** `GET /api/v1/analytics/recruiter/pipeline-metrics` (`RECRUITER`) – Lấy số liệu thống kê phễu tuyển dụng cho Dashboard.
