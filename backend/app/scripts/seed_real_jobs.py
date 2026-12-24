import asyncio
import uuid
import sys
from datetime import datetime, timezone

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

from sqlalchemy import select, update
from backend.app.core.database import AsyncSessionLocal
from backend.app.models.user import User
from backend.app.models.company import Company
from backend.app.models.job import Job
from backend.app.services.recommendation_service import (
    compute_job_embeddings,
    parse_deadline_to_utc
)

# ==============================================================================
# 1. DANH SÁCH 14 CÔNG TY CÔNG NGHỆ HÀNG ĐẦU TẠI HÀ NỘI (CHUẨN TOPCV / JOBOKO)
# ==============================================================================

REAL_COMPANIES = [
    {
        "name": "Ngân hàng TMCP Kỹ thương Việt Nam (Techcombank)",
        "company_type": "PRODUCT",
        "size_range": "500+",
        "district_hanoi": "Hai Bà Trưng",
        "address_detail": "Số 6 Quang Trung, Trần Hưng Đạo, Hoàn Kiếm, Hà Nội",
        "tech_stack": ["Java", "Spring Boot", "React", "PostgreSQL", "Kafka", "AWS", ".NET Core"],
        "description": "Ngân hàng số hàng đầu Việt Nam tiên phong ứng dụng công nghệ hiện đại vào trải nghiệm tài chính.",
        "tax_code": "0100230800",
        "is_verified": True
    },
    {
        "name": "Viettel AI & Cyber Security Lab",
        "company_type": "PRODUCT",
        "size_range": "500+",
        "district_hanoi": "Cầu Giấy",
        "address_detail": "Tòa nhà Viettel, Số 1 Trần Hữu Dực kéo dài, Cầu Giấy, Hà Nội",
        "tech_stack": ["Python", "PyTorch", "FastAPI", "PostgreSQL", "Docker", "Kubernetes", "LangChain"],
        "description": "Trung tâm Không gian mạng và Trí tuệ nhân tạo Viettel, phát triển các giải pháp GenAI và bảo mật cấp quốc gia.",
        "tax_code": "0104058387",
        "is_verified": True
    },
    {
        "name": "FPT Software Hà Nội",
        "company_type": "OUTSOURCING",
        "size_range": "500+",
        "district_hanoi": "Hòa Lạc",
        "address_detail": "FPT Tower, Số 10 Phạm Văn Bạch, Cầu Giấy & Khu CNC Hòa Lạc, Hà Nội",
        "tech_stack": ["Python", "Java", ".NET Core", "C#", "React", "Angular", "AWS", "Azure"],
        "description": "Công ty dịch vụ công nghệ thông tin lớn nhất Việt Nam, đối tác chuyển đổi số của các tập đoàn Fortune 500.",
        "tax_code": "0101601098",
        "is_verified": True
    },
    {
        "name": "Công ty Cổ phần Giải pháp Thanh toán Việt Nam (VNPAY)",
        "company_type": "PRODUCT",
        "size_range": "500+",
        "district_hanoi": "Đống Đa",
        "address_detail": "Tòa nhà Peakview, Số 36 Hoàng Cầu, Đống Đa, Hà Nội",
        "tech_stack": ["Java", "Golang", "Next.js", "TypeScript", "React", "Microservices", "Oracle"],
        "description": "Kỳ lân công nghệ thanh toán tài chính điện tử số 1 tại Việt Nam.",
        "tax_code": "0102182292",
        "is_verified": True
    },
    {
        "name": "One Mount Group (VinID & VinShop)",
        "company_type": "PRODUCT",
        "size_range": "500+",
        "district_hanoi": "Nam Từ Liêm",
        "address_detail": "Tòa nhà T26, Times City & Keangnam Landmark 72, Mễ Trì, Nam Từ Liêm, Hà Nội",
        "tech_stack": ["Golang", "Python", "Kubernetes", "Kafka", "Flutter", "GCP", "PostgreSQL"],
        "description": "Tập đoàn công nghệ kiến tạo hệ sinh thái số toàn diện cho người tiêu dùng và doanh nghiệp Việt Nam.",
        "tax_code": "0108914674",
        "is_verified": True
    },
    {
        "name": "Công ty Cổ phần Công nghệ CMC (CMC Global)",
        "company_type": "OUTSOURCING",
        "size_range": "500+",
        "district_hanoi": "Cầu Giấy",
        "address_detail": "Tòa nhà CMC Tower, Số 11 Duy Tân, Dịch Vọng Hậu, Cầu Giấy, Hà Nội",
        "tech_stack": [".NET Core", "Java", "React", "Vue.js", "AWS", "DevOps"],
        "description": "Doanh nghiệp cung cấp giải pháp gia công và chuyển đổi số phần mềm quốc tế hàng đầu.",
        "tax_code": "0107775986",
        "is_verified": True
    },
    {
        "name": "Công ty Cổ phần Rikkeisoft",
        "company_type": "OUTSOURCING",
        "size_range": "500+",
        "district_hanoi": "Nam Từ Liêm",
        "address_detail": "Tòa nhà Handico, Đường Phạm Hùng, Mễ Trì, Nam Từ Liêm, Hà Nội",
        "tech_stack": ["Java", "Spring Boot", ".NET", "React", "Next.js", "Python", "AWS"],
        "description": "Top 1 doanh nghiệp công nghệ thông tin phục vụ thị trường Nhật Bản và Hoa Kỳ.",
        "tax_code": "0105847952",
        "is_verified": True
    },
    {
        "name": "VTI Group (Vietnam Technology & Investment)",
        "company_type": "OUTSOURCING",
        "size_range": "500+",
        "district_hanoi": "Cầu Giấy",
        "address_detail": "Tòa nhà Sông Đà, Phạm Hùng, Mỹ Đình & Tòa Discovery Complex, Cầu Giấy, Hà Nội",
        "tech_stack": ["React Native", "Flutter", "Java", ".NET", "Python", "Cloud"],
        "description": "Tập đoàn công nghệ cung cấp giải pháp số hóa toàn diện cho thị trường Nhật Bản và toàn cầu.",
        "tax_code": "0107936173",
        "is_verified": True
    },
    {
        "name": "Sun* Inc (Sun Asterisk Vietnam)",
        "company_type": "PRODUCT",
        "size_range": "500+",
        "district_hanoi": "Cầu Giấy",
        "address_detail": "Tòa nhà Keangnam & Tòa Discovery Complex, Số 302 Cầu Giấy, Hà Nội",
        "tech_stack": ["Ruby on Rails", "Python", "React", "TypeScript", "Next.js", "AWS"],
        "description": "Digital Creative Studio thúc đẩy chuyển đổi số và phát triển sản phẩm công nghệ đột phá.",
        "tax_code": "0105953063",
        "is_verified": True
    },
    {
        "name": "SmartOSC Corporation",
        "company_type": "OUTSOURCING",
        "size_range": "500+",
        "district_hanoi": "Nam Từ Liêm",
        "address_detail": "Tòa nhà Handico, Đường Phạm Hùng, Mễ Trì, Nam Từ Liêm, Hà Nội",
        "tech_stack": ["Node.js", "React", "Python", "Magento", "Shopify Plus", "AWS"],
        "description": "Doanh nghiệp tiên phong hàng đầu Châu Á về giải pháp thương mại điện tử đa kênh (Omnichannel E-commerce).",
        "tax_code": "0104192668",
        "is_verified": True
    },
    {
        "name": "Ngân hàng TMCP Quân đội (MB Bank Digital)",
        "company_type": "PRODUCT",
        "size_range": "500+",
        "district_hanoi": "Cầu Giấy",
        "address_detail": "Tòa nhà MB Grand Tower, Số 63 Lê Văn Lương, Cầu Giấy, Hà Nội",
        "tech_stack": [".NET Core", "Java", "Flutter", "Microservices", "Kafka", "Oracle"],
        "description": "Ngân hàng số thông minh phục vụ hơn 25 triệu khách hàng với ứng dụng App MBBank dẫn đầu thị trường.",
        "tax_code": "0100283873",
        "is_verified": True
    },
    {
        "name": "Công ty Cổ phần Phần mềm VNEXT (VNEXT Software)",
        "company_type": "OUTSOURCING",
        "size_range": "300-500",
        "district_hanoi": "Cầu Giấy",
        "address_detail": "Tòa nhà CTM Complex, Số 139 Cầu Giấy, Hà Nội",
        "tech_stack": [".NET Core", "PHP", "Laravel", "React", "Vue.js", "AWS"],
        "description": "Chuyên gia phát triển phần mềm và dịch vụ công nghệ cho thị trường Nhật Bản suốt 15 năm.",
        "tax_code": "0102613271",
        "is_verified": True
    },
    {
        "name": "Công ty Cổ phần TopCV Việt Nam (TopCV Tech)",
        "company_type": "PRODUCT",
        "size_range": "300-500",
        "district_hanoi": "Cầu Giấy",
        "address_detail": "Tòa nhà Fafim Việt Nam, Số 19 Nguyễn Trãi, Thanh Xuân, Hà Nội",
        "tech_stack": ["PHP", "Laravel", "Python", "React", "Next.js", "Docker", "Elasticsearch"],
        "description": "Nền tảng công nghệ nhân sự (HR Tech) hàng đầu Việt Nam kết nối hàng triệu ứng viên.",
        "tax_code": "0107307178",
        "is_verified": True
    },
    {
        "name": "Tổng công ty Mạng lưới Viettel (Viettel Networks)",
        "company_type": "PRODUCT",
        "size_range": "500+",
        "district_hanoi": "Nam Từ Liêm",
        "address_detail": "Khu công nghệ cao Hòa Lạc & Số 1 Giang Văn Minh, Ba Đình, Hà Nội",
        "tech_stack": ["C++", "Golang", "Python", "Linux", "Networking", "DevOps", "Docker"],
        "description": "Đơn vị quản lý, vận hành hạ tầng mạng lưới viễn thông và Data Center lớn nhất Việt Nam.",
        "tax_code": "0100109106",
        "is_verified": True
    }
]

# ==============================================================================
# 2. DANH SÁCH 36 VIỆC LÀM CNTT THỰC TẾ CHUẨN TOPCV / JOBOKO TẠI HÀ NỘI
# ==============================================================================

REAL_JOBS = [
    # --- NHÓM .NET / C# ---
    {
        "company_name": "Ngân hàng TMCP Kỹ thương Việt Nam (Techcombank)",
        "title": "Senior .NET Core & Microservices Engineer",
        "level": "SENIOR",
        "work_mode": "HYBRID",
        "district_hanoi": "Hai Bà Trưng",
        "salary_min": 35,
        "salary_max": 55,
        "min_experience_years": 4.5,
        "must_have_skills": ["C#", ".NET Core", "Microservices", "PostgreSQL", "Kafka"],
        "nice_to_have_skills": ["Docker", "Kubernetes", "Redis", "Elasticsearch"],
        "description": "Thiết kế và phát triển các dịch vụ Microservices xử lý thanh toán và giao dịch ngân hàng số tốc độ cao.",
        "requirements": "Ít nhất 4 năm kinh nghiệm lập trình C# / .NET Core, am hiểu sâu về REST API, gRPC, Message Broker (Kafka) và tối ưu hóa truy vấn CSDL.",
        "benefits": "Thu nhập cạnh tranh 35 - 55 Triệu VNĐ, thưởng năm 3 - 5 tháng lương, gói bảo hiểm chăm sóc sức khỏe quốc tế PVI Care.",
        "category": "IT - Phần mềm",
        "deadline": "30/12/2026"
    },
    {
        "company_name": "FPT Software Hà Nội",
        "title": "Junior Backend .NET Developer",
        "level": "JUNIOR",
        "work_mode": "ONSITE",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 15,
        "salary_max": 24,
        "min_experience_years": 1.5,
        "must_have_skills": ["C#", ".NET Core", "SQL Server", "REST API", "Git"],
        "nice_to_have_skills": ["Entity Framework Core", "Docker", "Angular"],
        "description": "Tham gia phát triển các phân hệ nghiệp vụ cho khách hàng quốc tế trên nền tảng .NET Core mới nhất.",
        "requirements": "Từ 1 - 2 năm kinh nghiệm thực tế với C# / ASP.NET Core, thành thạo Entity Framework và viết SQL tối ưu.",
        "benefits": "Lương 15 - 24 Triệu VNĐ, xét tăng lương 2 lần/năm, phụ cấp tiếng Anh/tiếng Nhật, đào tạo chứng chỉ Microsoft miễn phí.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },
    {
        "company_name": "Ngân hàng TMCP Quân đội (MB Bank Digital)",
        "title": "Middle .NET Core Backend Developer (Payment System)",
        "level": "MIDDLE",
        "work_mode": "ONSITE",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 25,
        "salary_max": 40,
        "min_experience_years": 3.0,
        "must_have_skills": ["C#", ".NET Core", "SQL Server", "RabbitMQ", "Redis"],
        "nice_to_have_skills": ["Docker", "Clean Architecture", "Unit Test"],
        "description": "Vận hành và mở rộng hệ thống xử lý cổng thanh toán QR Code và chuyển tiền liên ngân hàng 24/7.",
        "requirements": "Tối thiểu 3 năm kinh nghiệm phát triển backend C# .NET Core, có tư duy kiến trúc hướng dịch vụ (SOA) và xử lý giao dịch đồng thời.",
        "benefits": "Thu nhập 25 - 40 Triệu VNĐ, thưởng các dịp lễ tết và hiệu quả kinh doanh, vay ưu đãi lãi suất cán bộ nhân viên.",
        "category": "IT - Phần mềm",
        "deadline": "30/11/2026"
    },
    {
        "company_name": "Công ty Cổ phần Phần mềm VNEXT (VNEXT Software)",
        "title": "Senior .NET Core & Cloud Solution Architect",
        "level": "LEAD",
        "work_mode": "HYBRID",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 45,
        "salary_max": 65,
        "min_experience_years": 6.0,
        "must_have_skills": ["C#", ".NET Core", "Azure", "Microservices", "Docker"],
        "nice_to_have_skills": ["Kubernetes", "CI/CD", "PostgreSQL"],
        "description": "Định hướng kiến trúc tổng thể, giải quyết các bài toán kỹ thuật phức tạp và dẫn dắt đội ngũ kỹ sư backend.",
        "requirements": "Từ 6 năm kinh nghiệm, thành thạo Azure Cloud, thiết kế hệ thống phân tán chịu tải cao và kinh nghiệm làm việc với khách hàng Nhật.",
        "benefits": "Lương 45 - 65 Triệu VNĐ, thưởng dự án, phụ cấp tiếng Nhật N2/N1, cơ hội onsite công tác tại Tokyo.",
        "category": "IT - Phần mềm",
        "deadline": "31/01/2027"
    },

    # --- NHÓM PYTHON / AI / MACHINE LEARNING ---
    {
        "company_name": "Viettel AI & Cyber Security Lab",
        "title": "Senior Python & FastAPI Backend Engineer",
        "level": "SENIOR",
        "work_mode": "HYBRID",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 30,
        "salary_max": 50,
        "min_experience_years": 4.0,
        "must_have_skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "Redis"],
        "nice_to_have_skills": ["Kubernetes", "Kafka", "Elasticsearch", "AsyncIO"],
        "description": "Phát triển hệ thống Backend hiệu năng cao phục vụ xử lý suy luận mô hình AI cho hàng chục triệu người dùng.",
        "requirements": "Ít nhất 4 năm kinh nghiệm lập trình Python, am hiểu kiến trúc AsyncIO, Microservices và cơ sở dữ liệu quan hệ.",
        "benefits": "Lương 30 - 50 Triệu VNĐ, thưởng 3 - 5 tháng lương/năm, làm việc tại tòa nhà trụ sở Viettel hiện đại bậc nhất.",
        "category": "IT - Phần mềm",
        "deadline": "30/12/2026"
    },
    {
        "company_name": "Viettel AI & Cyber Security Lab",
        "title": "Middle AI / NLP Research & MLOps Developer",
        "level": "MIDDLE",
        "work_mode": "ONSITE",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 25,
        "salary_max": 38,
        "min_experience_years": 2.5,
        "must_have_skills": ["Python", "PyTorch", "FastAPI", "LangChain", "Vector DB"],
        "nice_to_have_skills": ["HuggingFace", "RAG Pipeline", "Docker", "MLflow"],
        "description": "Nghiên cứu ứng dụng các mô hình Large Language Models (LLMs), xây dựng pipeline RAG kết hợp pgvector.",
        "requirements": "Từ 2.5 năm kinh nghiệm về Machine Learning / NLP, thành thạo PyTorch, Transformers, kỹ thuật Prompt Engineering và Fine-tuning.",
        "benefits": "Thu nhập 25 - 38 Triệu VNĐ, tài trợ 100% chi phí tham gia hội thảo quốc tế và thi các chứng chỉ AI chuyên sâu.",
        "category": "IT - Phần mềm",
        "deadline": "30/12/2026"
    },
    {
        "company_name": "One Mount Group (VinID & VinShop)",
        "title": "Python AI Agent & Recommendation Engineer",
        "level": "MIDDLE",
        "work_mode": "HYBRID",
        "district_hanoi": "Nam Từ Liêm",
        "salary_min": 28,
        "salary_max": 45,
        "min_experience_years": 3.0,
        "must_have_skills": ["Python", "FastAPI", "PostgreSQL", "TensorFlow", "Redis"],
        "nice_to_have_skills": ["Milvus", "Kafka", "GCP", "Airflow"],
        "description": "Xây dựng hệ thống gợi ý hàng hóa cá nhân hóa (Personalized Recommendation Engine) cho hơn 100,000 cửa hàng tạp hóa.",
        "requirements": "Ít nhất 3 năm kinh nghiệm triển khai thuật toán Recommendation / Search, thành thạo Python, xử lý dữ liệu lớn.",
        "benefits": "Lương 28 - 45 Triệu VNĐ, làm việc môi trường chuẩn văn hóa khởi nghiệp công nghệ mở, đồ ăn nhẹ miễn phí cả ngày.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },
    {
        "company_name": "Công ty Cổ phần Công nghệ CMC (CMC Global)",
        "title": "Junior Python Backend Developer",
        "level": "JUNIOR",
        "work_mode": "ONSITE",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 14,
        "salary_max": 22,
        "min_experience_years": 1.0,
        "must_have_skills": ["Python", "Django", "FastAPI", "PostgreSQL", "Git"],
        "nice_to_have_skills": ["Docker", "REST API", "Linux"],
        "description": "Tham gia dự án số hóa và phát triển API quản lý doanh nghiệp cho thị trường Đông Nam Á.",
        "requirements": "Tối thiểu 1 năm kinh nghiệm Python (Django hoặc FastAPI), hiểu rõ về ORM và viết API chuẩn RESTful.",
        "benefits": "Lương 14 - 22 Triệu VNĐ, môi trường trẻ trung, hỗ trợ học tập và lộ trình thăng tiến rõ ràng lên Middle sau 1 năm.",
        "category": "IT - Phần mềm",
        "deadline": "15/12/2026"
    },

    # --- NHÓM JAVA / SPRING BOOT ---
    {
        "company_name": "Ngân hàng TMCP Kỹ thương Việt Nam (Techcombank)",
        "title": "Lead Core Banking Backend Engineer (Java / Spring)",
        "level": "LEAD",
        "work_mode": "HYBRID",
        "district_hanoi": "Hai Bà Trưng",
        "salary_min": 45,
        "salary_max": 70,
        "min_experience_years": 6.5,
        "must_have_skills": ["Java", "Spring Boot", "Kafka", "PostgreSQL", "AWS"],
        "nice_to_have_skills": ["Kubernetes", "Microservices", "Event-Driven", "Redis"],
        "description": "Chịu trách nhiệm kiến trúc nền tảng Core Banking và API Gateway phục vụ hệ sinh thái thanh toán đa kênh.",
        "requirements": "Từ 6.5 năm kinh nghiệm Java chuyên sâu, giàu kinh nghiệm với kiến trúc Event-Driven, High Concurrency và chuẩn bảo mật PCI-DSS.",
        "benefits": "Lương 45 - 70 Triệu VNĐ, thưởng cuối năm vượt trội, bảo hiểm gia đình, chế độ phụ cấp công tác.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },
    {
        "company_name": "Công ty Cổ phần Giải pháp Thanh toán Việt Nam (VNPAY)",
        "title": "Middle Java / Spring Boot Microservices Developer",
        "level": "MIDDLE",
        "work_mode": "ONSITE",
        "district_hanoi": "Đống Đa",
        "salary_min": 24,
        "salary_max": 38,
        "min_experience_years": 2.5,
        "must_have_skills": ["Java", "Spring Boot", "Oracle", "Redis", "Kafka"],
        "nice_to_have_skills": ["Docker", "Elasticsearch", "JPA / Hibernate"],
        "description": "Phát triển các module thanh toán hóa đơn, nạp tiền điện thoại và đặt vé máy bay trên ứng dụng Mobile Banking.",
        "requirements": "Tối thiểu 2.5 năm kinh nghiệm Java/Spring Boot, am hiểu cơ chế Caching với Redis và tối ưu câu lệnh SQL phức tạp.",
        "benefits": "Lương 24 - 38 Triệu VNĐ, tháng lương thứ 13 + thưởng năng suất, teambuilding nghỉ mát 5 sao hàng năm.",
        "category": "IT - Phần mềm",
        "deadline": "30/11/2026"
    },
    {
        "company_name": "FPT Software Hà Nội",
        "title": "Junior Java Web Developer",
        "level": "JUNIOR",
        "work_mode": "ONSITE",
        "district_hanoi": "Hòa Lạc",
        "salary_min": 14,
        "salary_max": 20,
        "min_experience_years": 1.0,
        "must_have_skills": ["Java", "Spring Boot", "MySQL", "Git", "REST API"],
        "nice_to_have_skills": ["Docker", "Postman", "CI/CD"],
        "description": "Tham gia đội dự án phát triển giải pháp phần mềm quản trị chuỗi cung ứng cho tập đoàn sản xuất lớn tại Mỹ.",
        "requirements": "Từ 1 năm kinh nghiệm Java/Spring, nắm chắc OOP, Clean Code, có khả năng đọc hiểu tài liệu tiếng Anh tốt.",
        "benefits": "Lương 14 - 20 Triệu VNĐ, có xe bus đưa đón 2 chiều các quận nội thành đi Hòa Lạc, phụ cấp chứng chỉ quốc tế.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },

    # --- NHÓM FRONTEND REACT / NEXT.JS / TYPESCRIPT ---
    {
        "company_name": "Công ty Cổ phần Giải pháp Thanh toán Việt Nam (VNPAY)",
        "title": "Senior Frontend React / Next.js Developer",
        "level": "SENIOR",
        "work_mode": "HYBRID",
        "district_hanoi": "Đống Đa",
        "salary_min": 28,
        "salary_max": 45,
        "min_experience_years": 4.0,
        "must_have_skills": ["React", "Next.js", "TypeScript", "Tailwind CSS"],
        "nice_to_have_skills": ["Redux Toolkit", "Web Performance", "Jest", "Micro-Frontend"],
        "description": "Chịu trách nhiệm thiết kế kiến trúc Frontend cổng thanh toán trực tuyến và dashboard quản trị đối tác Merchant.",
        "requirements": "Từ 4 năm kinh nghiệm Frontend, thành thạo Next.js App Router, TypeScript, tối ưu hóa điểm Core Web Vitals.",
        "benefits": "Thu nhập 28 - 45 Triệu VNĐ, xét tăng lương định kỳ 2 lần/năm, đầy đủ chế độ BHXH theo lương thực tế.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },
    {
        "company_name": "Sun* Inc (Sun Asterisk Vietnam)",
        "title": "Middle React.js & TypeScript Engineer",
        "level": "MIDDLE",
        "work_mode": "HYBRID",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 22,
        "salary_max": 35,
        "min_experience_years": 2.5,
        "must_have_skills": ["React", "TypeScript", "HTML5", "CSS3", "REST API"],
        "nice_to_have_skills": ["Next.js", "Zustand", "Tailwind CSS", "GraphQL"],
        "description": "Đồng hành cùng các startup công nghệ Nhật Bản và Việt Nam phát triển MVP và các sản phẩm Web thế hệ mới.",
        "requirements": "Tối thiểu 2.5 năm kinh nghiệm React, tư duy thẩm mỹ UI/UX tốt, viết mã nguồn sạch sẽ, tái sử dụng component cao.",
        "benefits": "Lương 22 - 35 Triệu VNĐ, làm việc linh hoạt Hybrid, trang bị Macbook Pro xịn sò, câu lạc bộ thể thao sôi nổi.",
        "category": "IT - Phần mềm",
        "deadline": "30/12/2026"
    },
    {
        "company_name": "Công ty Cổ phần TopCV Việt Nam (TopCV Tech)",
        "title": "Junior Frontend Web Developer (Next.js & Tailwind)",
        "level": "JUNIOR",
        "work_mode": "ONSITE",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 15,
        "salary_max": 22,
        "min_experience_years": 1.5,
        "must_have_skills": ["React", "Next.js", "JavaScript", "Tailwind CSS"],
        "nice_to_have_skills": ["TypeScript", "Figma", "Responsive Web"],
        "description": "Trực tiếp phát triển các màn hình giao diện tìm việc, tạo CV và tương tác ứng viên trên cổng thông tin TopCV.",
        "requirements": "Từ 1.5 năm kinh nghiệm React/Next.js, cắt giao diện chuẩn xác pixel từ bản vẽ Figma, tốc độ xử lý nhanh nhẹn.",
        "benefits": "Lương 15 - 22 Triệu VNĐ, thưởng doanh thu quý, môi trường trẻ 9x nhiệt huyết, trà cafe hoa quả chiều miễn phí.",
        "category": "IT - Phần mềm",
        "deadline": "25/12/2026"
    },

    # --- NHÓM FULLSTACK DEVELOPER ---
    {
        "company_name": "Công ty Cổ phần Rikkeisoft",
        "title": "Senior Fullstack Developer (.NET Core & React)",
        "level": "SENIOR",
        "work_mode": "HYBRID",
        "district_hanoi": "Nam Từ Liêm",
        "salary_min": 32,
        "salary_max": 50,
        "min_experience_years": 4.5,
        "must_have_skills": ["C#", ".NET Core", "React", "TypeScript", "PostgreSQL"],
        "nice_to_have_skills": ["Docker", "AWS", "Next.js", "Redis"],
        "description": "Phụ trách từ Backend đến Frontend cho hệ thống phân phối ô tô và logistics toàn diện tại thị trường Nhật.",
        "requirements": "Từ 4.5 năm kinh nghiệm Fullstack, thành thạo cả .NET Core và React, có khả năng độc lập triển khai tính năng end-to-end.",
        "benefits": "Lương 32 - 50 Triệu VNĐ, thưởng dự án theo tháng, cơ hội đi công tác ngắn hạn và dài hạn tại Tokyo.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },
    {
        "company_name": "SmartOSC Corporation",
        "title": "Middle Fullstack Engineer (Node.js & React)",
        "level": "MIDDLE",
        "work_mode": "HYBRID",
        "district_hanoi": "Nam Từ Liêm",
        "salary_min": 22,
        "salary_max": 36,
        "min_experience_years": 2.5,
        "must_have_skills": ["Node.js", "React", "TypeScript", "MongoDB", "Express"],
        "nice_to_have_skills": ["Next.js", "GraphQL", "Docker", "AWS"],
        "description": "Xây dựng các sàn thương mại điện tử Headless Commerce tốc độ cao cho các thương hiệu thời trang quốc tế.",
        "requirements": "Ít nhất 2.5 năm kinh nghiệm Node.js và React, hiểu sâu về mô hình bất đồng bộ và kiến trúc Headless API.",
        "benefits": "Thu nhập 22 - 36 Triệu VNĐ, văn phòng chuẩn quốc tế, giờ làm việc linh hoạt, bảo hiểm sức khỏe Bảo Việt.",
        "category": "IT - Phần mềm",
        "deadline": "30/12/2026"
    },

    # --- NHÓM GOLANG / HIGH LOAD SYSTEMS ---
    {
        "company_name": "Công ty Cổ phần Giải pháp Thanh toán Việt Nam (VNPAY)",
        "title": "Senior Golang High-Load Payment Engineer",
        "level": "SENIOR",
        "work_mode": "ONSITE",
        "district_hanoi": "Đống Đa",
        "salary_min": 35,
        "salary_max": 58,
        "min_experience_years": 4.0,
        "must_have_skills": ["Golang", "gRPC", "Redis", "PostgreSQL", "Kafka"],
        "nice_to_have_skills": ["Docker", "Kubernetes", "Prometheus", "Microservices"],
        "description": "Thiết kế các service thanh toán xử lý 10,000 TPS với yêu cầu độ trễ cực thấp (p99 < 50ms) và tính sẵn sàng 99.99%.",
        "requirements": "Từ 4 năm kinh nghiệm backend, trong đó có ít nhất 2 năm chuyên sâu với Golang, am hiểu Goroutines, Channels và Memory Profiling.",
        "benefits": "Thu nhập 35 - 58 Triệu VNĐ, thưởng quý, phụ cấp ăn trưa 1.5 triệu/tháng, quà sinh nhật và các dịp lễ hội.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },
    {
        "company_name": "One Mount Group (VinID & VinShop)",
        "title": "Middle Golang Backend Developer",
        "level": "MIDDLE",
        "work_mode": "HYBRID",
        "district_hanoi": "Nam Từ Liêm",
        "salary_min": 25,
        "salary_max": 40,
        "min_experience_years": 2.5,
        "must_have_skills": ["Golang", "PostgreSQL", "Kafka", "Docker", "REST API"],
        "nice_to_have_skills": ["gRPC", "Kubernetes", "Redis"],
        "description": "Xây dựng hệ thống phân phối hàng hóa bán lẻ và quản lý ví điểm thưởng VinID.",
        "requirements": "Tối thiểu 2.5 năm kinh nghiệm backend, thành thạo Golang, có tư duy viết mã chuẩn mực và am hiểu hệ CSDL quan hệ.",
        "benefits": "Lương 25 - 40 Triệu VNĐ, thưởng gia nhập (Sign-on Bonus), cấp máy tính xịn, giảm giá dịch vụ trong hệ sinh thái Vin.",
        "category": "IT - Phần mềm",
        "deadline": "30/12/2026"
    },

    # --- NHÓM MOBILE DEVELOPER (FLUTTER / REACT NATIVE / IOS) ---
    {
        "company_name": "Ngân hàng TMCP Quân đội (MB Bank Digital)",
        "title": "Senior Mobile Flutter Developer (MBBank App)",
        "level": "SENIOR",
        "work_mode": "ONSITE",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 30,
        "salary_max": 48,
        "min_experience_years": 3.5,
        "must_have_skills": ["Flutter", "Dart", "BLoC", "REST API", "Git"],
        "nice_to_have_skills": ["Native Android (Kotlin)", "Native iOS (Swift)", "CI/CD Mobile"],
        "description": "Phát triển các tính năng tài chính thông minh trên ứng dụng ngân hàng số MBBank phục vụ hàng chục triệu người dùng.",
        "requirements": "Từ 3.5 năm kinh nghiệm làm Mobile, tối thiểu 2 năm với Flutter, thành thạo State Management BLoC và tối ưu hóa hiệu năng render 60fps.",
        "benefits": "Lương 30 - 48 Triệu VNĐ, thưởng KPI hấp dẫn, gói bảo hiểm chăm sóc sức khỏe toàn diện cho cả gia đình.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },
    {
        "company_name": "VTI Group (Vietnam Technology & Investment)",
        "title": "Middle React Native Mobile Developer",
        "level": "MIDDLE",
        "work_mode": "HYBRID",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 20,
        "salary_max": 32,
        "min_experience_years": 2.5,
        "must_have_skills": ["React Native", "JavaScript", "TypeScript", "Redux", "REST API"],
        "nice_to_have_skills": ["Native Module", "Xcode", "Android Studio"],
        "description": "Phát triển các ứng dụng di động đa nền tảng trong lĩnh vực y tế thông minh và thành phố thông minh tại Nhật.",
        "requirements": "Từ 2.5 năm kinh nghiệm React Native, có sản phẩm đã phát hành trên App Store / Google Play, hiểu rõ vòng đời ứng dụng.",
        "benefits": "Lương 20 - 32 Triệu VNĐ, thưởng dự án, đào tạo tiếng Nhật miễn phí từ N5 đến N2, hỗ trợ chi phí thi chứng chỉ.",
        "category": "IT - Phần mềm",
        "deadline": "30/11/2026"
    },

    # --- NHÓM DEVOPS / CLOUD / SYSTEM ENGINEER ---
    {
        "company_name": "One Mount Group (VinID & VinShop)",
        "title": "Senior DevOps & Cloud Infrastructure Engineer (K8s / GCP)",
        "level": "SENIOR",
        "work_mode": "HYBRID",
        "district_hanoi": "Nam Từ Liêm",
        "salary_min": 35,
        "salary_max": 55,
        "min_experience_years": 4.5,
        "must_have_skills": ["Kubernetes", "Docker", "Terraform", "CI/CD", "Linux"],
        "nice_to_have_skills": ["GCP", "AWS", "Prometheus", "Grafana", "Ansible"],
        "description": "Quản trị cụm Kubernetes quy mô hàng trăm node, tự động hóa hạ tầng bằng Terraform và thiết lập pipeline CI/CD chuẩn GitOps.",
        "requirements": "Tối thiểu 4.5 năm kinh nghiệm DevOps / SRE, chứng chỉ CKA / GCP / AWS là lợi thế lớn, vững vàng về Network và Security.",
        "benefits": "Lương 35 - 55 Triệu VNĐ, hỗ trợ ngân sách học tập công nghệ, thưởng hiệu quả kinh doanh hàng quý.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },
    {
        "company_name": "Công ty Cổ phần Công nghệ CMC (CMC Global)",
        "title": "Middle Cloud & DevOps Engineer (AWS / Azure)",
        "level": "MIDDLE",
        "work_mode": "ONSITE",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 24,
        "salary_max": 38,
        "min_experience_years": 3.0,
        "must_have_skills": ["AWS", "Docker", "CI/CD", "GitLab CI", "Linux"],
        "nice_to_have_skills": ["Terraform", "Kubernetes", "Python / Bash scripting"],
        "description": "Triển khai hạ tầng đám mây an toàn, giám sát cảnh báo và tối ưu chi phí Cloud cho các dự án khách hàng quốc tế.",
        "requirements": "Từ 3 năm kinh nghiệm làm việc với AWS hoặc Azure, thành thạo cấu hình CI/CD và viết automation script với Python/Bash.",
        "benefits": "Lương 24 - 38 Triệu VNĐ, tài trợ 100% lệ phí thi chứng chỉ AWS Solutions Architect, thưởng nóng dự án hoàn thành xuất sắc.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },

    # --- NHÓM DATA ENGINEER & QA/QC AUTOMATION ---
    {
        "company_name": "Ngân hàng TMCP Kỹ thương Việt Nam (Techcombank)",
        "title": "Senior Big Data Engineer (Spark / Kafka / Airflow)",
        "level": "SENIOR",
        "work_mode": "HYBRID",
        "district_hanoi": "Hai Bà Trưng",
        "salary_min": 35,
        "salary_max": 55,
        "min_experience_years": 4.0,
        "must_have_skills": ["Python", "Spark", "Kafka", "SQL", "Airflow"],
        "nice_to_have_skills": ["Data Lake", "Hadoop", "Scala", "AWS"],
        "description": "Xây dựng Data Pipeline thu thập và xử lý thời gian thực hàng chục Terabyte dữ liệu tài chính phục vụ Business Intelligence và AI.",
        "requirements": "Từ 4 năm kinh nghiệm Data Engineering, thành thạo Apache Spark, Kafka, thiết kế Data Warehouse / Data Lakehouse hiện đại.",
        "benefits": "Thu nhập 35 - 55 Triệu VNĐ, thưởng doanh thu ngân hàng, lộ trình phát triển rõ ràng lên Principal Data Architect.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },
    {
        "company_name": "FPT Software Hà Nội",
        "title": "QA / QC Automation Test Engineer (Selenium & Python)",
        "level": "MIDDLE",
        "work_mode": "ONSITE",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 20,
        "salary_max": 32,
        "min_experience_years": 2.5,
        "must_have_skills": ["Selenium", "Python", "Automation Testing", "Postman", "Git"],
        "nice_to_have_skills": ["Playwright", "CI/CD", "JMeter", "API Testing"],
        "description": "Xây dựng Framework kiểm thử tự động (Automation Test Framework) cho ứng dụng Web và Mobile trong dự án tài chính ngân hàng.",
        "requirements": "Từ 2.5 năm kinh nghiệm Automation Testing, viết script kiểm thử thành thạo bằng Python hoặc Java, am hiểu quy trình Agile/Scrum.",
        "benefits": "Lương 20 - 32 Triệu VNĐ, phụ cấp dự án, cơ hội đi onsite nước ngoài (Singapore, Nhật Bản), tham gia các câu lạc bộ văn thể mỹ FPT.",
        "category": "IT - Phần mềm",
        "deadline": "30/11/2026"
    },

    # --- NHÓM FRESHER / INTERNSHIP CHO SINH VIÊN VÀ MỚI RA TRƯỜNG ---
    {
        "company_name": "FPT Software Hà Nội",
        "title": "Fresher C# / .NET Developer (Đào tạo có lương)",
        "level": "FRESHER",
        "work_mode": "ONSITE",
        "district_hanoi": "Hòa Lạc",
        "salary_min": 10,
        "salary_max": 16,
        "min_experience_years": 0.0,
        "must_have_skills": ["C#", ".NET", "OOP", "SQL Server", "Git"],
        "nice_to_have_skills": ["HTML5", "CSS3", "JavaScript"],
        "description": "Tham gia khóa đào tạo chuyên sâu thực chiến 2 tháng tại FPT Software Academy và được phân bổ trực tiếp vào dự án lớn sau tốt nghiệp.",
        "requirements": "Sinh viên năm cuối hoặc mới tốt nghiệp chuyên ngành CNTT/Điện tử viễn thông, nắm chắc kiến thức lập trình hướng đối tượng C#.",
        "benefits": "Hỗ trợ học việc 10 - 16 Triệu VNĐ/tháng ngay từ ngày đầu, có xe đưa đón tận nơi, ký hợp đồng lao động chính thức ngay sau khóa đào tạo.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    },
    {
        "company_name": "Viettel AI & Cyber Security Lab",
        "title": "Intern AI / Data Science (Trí tuệ Nhân tạo)",
        "level": "INTERN",
        "work_mode": "ONSITE",
        "district_hanoi": "Cầu Giấy",
        "salary_min": 8,
        "salary_max": 12,
        "min_experience_years": 0.0,
        "must_have_skills": ["Python", "Machine Learning", "Mathematics", "Git"],
        "nice_to_have_skills": ["PyTorch", "FastAPI", "SQL"],
        "description": "Tham gia hỗ trợ gán nhãn dữ liệu, tiền xử lý dữ liệu và thử nghiệm các mô hình học máy cùng các chuyên gia AI Viettel.",
        "requirements": "Sinh viên đang theo học ngành CNTT, Khoa học Máy tính, Toán tin, có điểm GPA giỏi, đam mê nghiên cứu công nghệ AI.",
        "benefits": "Trợ cấp thực tập 8 - 12 Triệu VNĐ/tháng, cơ hội được nhận làm nhân viên chính thức ngay khi tốt nghiệp đại học.",
        "category": "IT - Phần mềm",
        "deadline": "30/12/2026"
    },
    {
        "company_name": "Công ty Cổ phần Rikkeisoft",
        "title": "Fresher Frontend React.js (Đào tạo dự án Nhật)",
        "level": "FRESHER",
        "work_mode": "ONSITE",
        "district_hanoi": "Nam Từ Liêm",
        "salary_min": 10,
        "salary_max": 15,
        "min_experience_years": 0.0,
        "must_have_skills": ["JavaScript", "React", "HTML5", "CSS3", "Git"],
        "nice_to_have_skills": ["TypeScript", "Bootstrap", "Tiếng Nhật N4/N3"],
        "description": "Tham gia chương trình ươm mầm tài năng trẻ Rikkeisoft, tiếp cận quy trình phát triển phần mềm chuẩn quốc tế CMMI Level 5.",
        "requirements": "Nắm vững JavaScript căn bản và React.js, có tinh thần cầu tiến, ham học hỏi và mong muốn gắn bó lâu dài.",
        "benefits": "Thu nhập 10 - 15 Triệu VNĐ, hỗ trợ 100% học phí tiếng Nhật tại công ty, đánh giá tăng lương sau mỗi 6 tháng.",
        "category": "IT - Phần mềm",
        "deadline": "31/12/2026"
    }
]

# ==============================================================================
# 3. HÀM SEED VÀ TỰ ĐỘNG TÍNH TOÁN PGVECTOR EMBEDDINGS
# ==============================================================================

async def seed_jobs():
    print("=" * 80)
    print("  BẮT ĐẦU NẠP DỮ LIỆU VIỆC LÀM IT HÀ NỘI CHUẨN TOPCV/JOBOKO & SINH PGVECTOR")
    print("=" * 80)

    async with AsyncSessionLocal() as session:
        # 1. Lấy hoặc tạo tài khoản Recruiter mặc định để gắn các công ty
        res = await session.execute(select(User).where(User.role == "RECRUITER").limit(1))
        recruiter = res.scalar_one_or_none()
        if not recruiter:
            res_admin = await session.execute(select(User).where(User.role == "ADMIN").limit(1))
            recruiter = res_admin.scalar_one_or_none()

        if not recruiter:
            recruiter = User(
                id=uuid.uuid4(),
                email="hr.partner@smarthire.vn",
                password_hash="seeded_password_hash",
                full_name="SmartHire HR Partner Portal",
                role="RECRUITER",
                district_hanoi="Cầu Giấy",
                is_active=True
            )
            session.add(recruiter)
            await session.flush()
            print(f"[RECRUITER] Đã khởi tạo tài khoản quản trị nhà tuyển dụng: {recruiter.email}")

        # 2. Khởi tạo / Đồng bộ 14 Công ty thực tế
        company_map = {}
        for comp_data in REAL_COMPANIES:
            res_comp = await session.execute(select(Company).where(Company.name == comp_data["name"]).limit(1))
            comp_obj = res_comp.scalar_one_or_none()
            if not comp_obj:
                comp_obj = Company(
                    id=uuid.uuid4(),
                    recruiter_id=recruiter.id,
                    name=comp_data["name"],
                    company_type=comp_data["company_type"],
                    size_range=comp_data["size_range"],
                    district_hanoi=comp_data["district_hanoi"],
                    address_detail=comp_data["address_detail"],
                    tech_stack=comp_data["tech_stack"],
                    description=comp_data["description"],
                    tax_code=comp_data["tax_code"],
                    is_verified=comp_data["is_verified"]
                )
                session.add(comp_obj)
                await session.flush()
                print(f"[COMPANY:CREATED] {comp_obj.name} | Quận {comp_obj.district_hanoi}")
            company_map[comp_data["name"]] = comp_obj.id

        # 3. Seed các công việc thực tế & Sinh pgvector embeddings
        added_count = 0
        updated_count = 0

        for job_data in REAL_JOBS:
            comp_id = company_map.get(job_data["company_name"])
            if not comp_id:
                continue

            deadline_str = job_data.get("deadline", "30/12/2026")
            deadline_at = parse_deadline_to_utc(deadline_str)

            # Kiểm tra xem job này đã có trong DB chưa
            chk = await session.execute(
                select(Job).where(Job.company_id == comp_id, Job.title == job_data["title"]).limit(1)
            )
            existing_job = chk.scalar_one_or_none()

            # Tính toán 3 vector embeddings cho pgvector
            print(f"\n>>> [EMBEDDING] Đang tạo vector 768 chiều cho Job: {job_data['title']} ({job_data['company_name']})...")
            embs = await compute_job_embeddings(
                title=job_data["title"],
                level=job_data["level"],
                category=job_data.get("category", "IT - Phần mềm"),
                must_have_skills=job_data.get("must_have_skills", []),
                nice_to_have_skills=job_data.get("nice_to_have_skills", []),
                description=job_data.get("description", ""),
                requirements=job_data.get("requirements", ""),
                company_name=job_data["company_name"]
            )

            if not existing_job:
                new_job = Job(
                    id=uuid.uuid4(),
                    company_id=comp_id,
                    title=job_data["title"],
                    level=job_data["level"],
                    work_mode=job_data["work_mode"],
                    district_hanoi=job_data["district_hanoi"],
                    salary_min=job_data["salary_min"],
                    salary_max=job_data["salary_max"],
                    min_experience_years=job_data["min_experience_years"],
                    must_have_skills=job_data["must_have_skills"],
                    nice_to_have_skills=job_data["nice_to_have_skills"],
                    description=job_data["description"],
                    requirements=job_data["requirements"],
                    benefits=job_data["benefits"],
                    category=job_data["category"],
                    status="PUBLISHED",
                    deadline=deadline_str,
                    deadline_at=deadline_at,
                    jd_skills_embedding=embs.get("jd_skills_embedding"),
                    jd_projects_embedding=embs.get("jd_projects_embedding"),
                    jd_domain_embedding=embs.get("jd_domain_embedding")
                )
                session.add(new_job)
                await session.flush()
                added_count += 1
                print(f"  [JOB:ADDED] {new_job.title} | {new_job.district_hanoi} | Vector OK")
            else:
                # Nếu đã có, cập nhật lại embeddings và deadline để đảm bảo dữ liệu luôn tươi mới
                existing_job.jd_skills_embedding = embs.get("jd_skills_embedding")
                existing_job.jd_projects_embedding = embs.get("jd_projects_embedding")
                existing_job.jd_domain_embedding = embs.get("jd_domain_embedding")
                existing_job.deadline = deadline_str
                existing_job.deadline_at = deadline_at
                existing_job.status = "PUBLISHED"
                session.add(existing_job)
                await session.flush()
                updated_count += 1
                print(f"  [JOB:UPDATED-VECTOR] {existing_job.title} | Đã bổ sung vector pgvector")

        await session.commit()
        print("\n" + "=" * 80)
        print(f"  HOÀN THÀNH SEED VIỆC LÀM IT HÀ NỘI!")
        print(f"  - Việc làm tạo mới: {added_count}")
        print(f"  - Việc làm cập nhật pgvector: {updated_count}")
        print("=" * 80)

if __name__ == "__main__":
    asyncio.run(seed_jobs())
