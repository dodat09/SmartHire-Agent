# NGÂN HÀNG CÂU HỎI PHỎNG VẤN KỸ THUẬT CNTT VÀ TIÊU CHUẨN ĐÁNH GIÁ TẠI HÀ NỘI
*(Tài liệu tham chiếu chuẩn cho kỳ phỏng vấn trực tuyến AI Socratic và phỏng vấn trực tiếp cùng Tech Lead / Doanh nghiệp đối tác)*

---

## 1. BỘ CÂU HỎI CHUYÊN MÔN BACKEND C# / .NET CORE

### 1.1. Cấp bậc Junior (0 - 2 năm kinh nghiệm)
1. **Câu hỏi 1: Phân biệt `Value Type` và `Reference Type` trong C#?**
   - *Mục tiêu đánh giá:* Khả năng nắm vững quản lý bộ nhớ (Stack vs Heap).
   - *Câu trả lời chuẩn:* `Value Type` (struct, int, bool, float, enum) được cấp phát trực tiếp trên Stack, lưu trữ trực tiếp giá trị và truyền theo kiểu sao chép giá trị (pass-by-value). `Reference Type` (class, interface, string, object, delegate) được cấp phát trên Heap, biến trên Stack chỉ chứa con trỏ địa chỉ trỏ tới vùng nhớ Heap. Khi truyền đối tượng là truyền bản sao của tham chiếu.
2. **Câu hỏi 2: `Dependency Injection (DI)` trong ASP.NET Core hoạt động như thế nào? Phân biệt 3 loại Lifetime: `Transient`, `Scoped`, `Singleton`?**
   - *Mục tiêu đánh giá:* Kiến trúc Clean Code và thiết kế ứng dụng ASP.NET Core.
   - *Câu trả lời chuẩn:*
     - `Transient:` Tạo một thể hiện (instance) mới mỗi khi được yêu cầu. Phù hợp cho các service nhẹ, không lưu trạng thái (stateless).
     - `Scoped:` Tạo một thể hiện duy nhất cho mỗi vòng đời HTTP Request. Tất cả các thành phần trong cùng một request chia sẻ chung một instance. Phù hợp cho Entity Framework `DbContext`.
     - `Singleton:` Tạo một thể hiện duy nhất trong suốt vòng đời của ứng dụng (Application Lifecycle). Phù hợp cho Caching service hoặc Logging service.

### 1.2. Cấp bậc Middle / Senior (2 - 5+ năm kinh nghiệm)
1. **Câu hỏi 1: So sánh `IEnumerable`, `ICollection`, `IList` và `IQueryable` trong LINQ? Khi nào thực thi câu lệnh SQL (Deferred Execution)?**
   - *Câu trả lời chuẩn:* `IQueryable` kế thừa `IEnumerable` nhưng cho phép xây dựng Expression Tree, chuyển đổi câu lệnh C# thành SQL thuần để thực thi trực tiếp trên Database Server, chỉ kéo về những bản ghi thỏa mãn điều kiện. `IEnumerable` thực thi trên bộ nhớ RAM của ứng dụng (In-Memory). Kỹ thuật Deferred Execution chỉ kích hoạt truy vấn xuống DB khi gọi các toán tử như `.ToList()`, `.ToArray()`, `.Count()`, hoặc vòng lặp `foreach`.
2. **Câu hỏi 2: Giải pháp xử lý bài toán Concurrency (Giao dịch đồng thời) trong hệ thống thương mại điện tử hoặc giao dịch tài chính?**
   - *Câu trả lời chuẩn:* Có 2 chiến lược:
     - *Pessimistic Locking (Khóa bi quan):* Dùng `SELECT ... FOR UPDATE` trong cơ sở dữ liệu để khóa bản ghi ngay khi đọc, ngăn chặn tất cả các giao dịch khác sửa đổi cho đến khi commit/rollback. Đảm bảo toàn vẹn tuyệt đối nhưng giảm throughput hệ thống.
     - *Optimistic Locking (Khóa lạc quan):* Bổ sung cột `RowVersion` / `Timestamp` hoặc `VersionNumber`. Khi update kiểm tra `WHERE Version = @OldVersion`. Nếu số lượng bản ghi update bằng 0 tức là đã có giao dịch khác thay đổi trước, ứng dụng rollback và retry. Phù hợp với hệ thống đọc nhiều hơn ghi.

---

## 2. BỘ CÂU HỎI CHUYÊN MÔN BACKEND PYTHON & AI / MACHINE LEARNING

### 2.1. Cấp bậc Junior / Fresher
1. **Câu hỏi 1: Cơ chế bất đồng bộ (Asynchronous) trong Python với `async/await` và `Event Loop` hoạt động ra sao? Điểm khác biệt giữa FastAPI và Django/Flask là gì?**
   - *Câu trả lời chuẩn:* Python sử dụng mô hình đơn luồng bất đồng bộ (Single-threaded Event Loop). Khi gặp tác vụ I/O-bound (đọc ghi DB, gọi HTTP API bên ngoài), từ khóa `await` giải phóng Event Loop để phục vụ các request khác trong lúc chờ kết quả I/O. FastAPI được xây dựng trên Starlette (ASGI) và Pydantic, hỗ trợ xử lý concurrency native cực cao, tự động sinh tài liệu Swagger UI/OpenAPI và xác thực dữ liệu chặt chẽ theo kiểu (Type hints), vượt trội về hiệu năng so với các WSGI framework truyền thống như Django/Flask.

### 2.2. Cấp bậc Middle / Senior
1. **Câu hỏi 1: Kiến trúc RAG (Retrieval-Augmented Generation) giải quyết vấn đề ảo giác (Hallucination) của LLM như thế nào? Thiết kế một Hybrid Search RAG hiệu quả?**
   - *Câu trả lời chuẩn:* LLM thuần túy chỉ có tri thức tĩnh tại thời điểm huấn luyện và dễ sinh thông tin sai lệch tự tin (Hallucination). RAG bổ sung bước Truy xuất (Retrieval) ngữ cảnh từ kho tài liệu tin cậy (Knowledge Base) và tiêm vào Prompt của LLM trước khi sinh câu trả lời (Generation). Một kiến trúc Hybrid Search RAG tối ưu kết hợp:
     - *Lexical Search (BM25 / Full-Text TSVECTOR):* Tìm kiếm chính xác theo từ khóa kỹ thuật, mã lỗi, tên điều luật, số hiệu văn bản.
     - *Dense Vector Semantic Search (Embedding):* Tìm kiếm theo ý nghĩa và ngữ cảnh tương đồng.
     - *Thuật toán Re-ranking (RRF - Reciprocal Rank Fusion hoặc Cross-Encoder):* Hợp nhất và chấm điểm lại Top K đoạn văn phù hợp nhất trước khi đưa vào context window của LLM.

---

## 3. BỘ CÂU HỎI CHUYÊN MÔN FRONTEND REACT / NEXT.JS & TYPESCRIPT

### 3.1. Các câu hỏi trọng tâm
1. **Câu hỏi 1: Server Components (RSC) và Client Components trong Next.js App Router khác nhau như thế nào? Khi nào cần dùng directive `"use client"`?**
   - *Câu trả lời chuẩn:* Mặc định trong App Router, tất cả component là Server Components, được render trên server, không tải thêm mã JavaScript runtime xuống trình duyệt client, giúp giảm Bundle Size và tăng điểm Core Web Vitals (FCP, LCP). Chỉ thêm `"use client"` khi component cần: Tương tác người dùng với Event Listeners (`onClick`, `onChange`), Quản lý state và lifecycle (`useState`, `useEffect`), hoặc Sử dụng Browser APIs (`window`, `localStorage`).
2. **Câu hỏi 2: Phân biệt `useCallback`, `useMemo` và `React.memo`? Các sai lầm phổ biến khi tối ưu hiệu năng trong React?**
   - *Câu trả lời chuẩn:* `React.memo` là Higher-Order Component ghi nhớ kết quả render của component khi props không thay đổi. `useMemo` ghi nhớ giá trị tính toán tốn kém (expensive calculation). `useCallback` ghi nhớ định nghĩa hàm (function reference) giữa các lần render để tránh kích hoạt re-render của component con nhận hàm đó qua prop. Sai lầm phổ biến là lạm dụng bọc tất cả các hàm và biến đơn giản trong `useCallback`/`useMemo`, gây tốn kém thêm bộ nhớ so sánh dependency array mà không mang lại cải thiện hiệu năng đo đếm được.

---

## 4. BỘ CÂU HỎI PHỎNG VẤN HÀNH VI (BEHAVIORAL STAR QUESTIONS)

1. **Câu hỏi: "Hãy kể về một sự cố hệ thống nghiêm trọng (Production Incident) mà bạn từng gặp phải và cách bạn cùng đội ngũ giải quyết?"**
   - *Tiêu chí đánh giá:* Khả năng bình tĩnh chịu áp lực, tư duy điều tra nguyên nhân gốc rễ (Root Cause Analysis), tinh thần trách nhiệm và tinh thần đồng đội.
   - *Khung trả lời khuyến nghị:*
     - **S (Tình huống):** Dự án gì, lúc đó xảy ra hiện tượng gì (ví dụ: CPU database chạm 100%, API nghẽn cổ chai).
     - **T (Nhiệm vụ):** Mục tiêu cần phục hồi dịch vụ trong bao lâu để không gián đoạn khách hàng.
     - **A (Hành động):** Các bước khoanh vùng lỗi (kiểm tra log, trace truy vấn chậm, áp dụng giải pháp tạm thời hotfix / rollback, sau đó tối ưu triệt để thêm index hoặc bổ sung Redis cache).
     - **R (Kết quả):** Hệ thống hoạt động ổn định trở lại, độ trễ giảm bao nhiêu %, và bài học kinh nghiệm được tài liệu hóa (Post-mortem document).
