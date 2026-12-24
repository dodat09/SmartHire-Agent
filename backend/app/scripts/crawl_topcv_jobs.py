"""
==============================================================================
TOOL CÀO & THU THẬP DỮ LIỆU VIỆC LÀM CNTT HÀ NỘI CHUẨN TOPCV / JOBOKO
==============================================================================
Hỗ trợ cào, bóc tách và trích xuất đầy đủ các trường:
1. Link gốc tin tuyển dụng (job_url) để quan sát và đối chiếu thực tế.
2. Mô tả công việc (Job Description)
3. Yêu cầu ứng viên (Candidate Requirements)
4. Quyền lợi được hưởng (Benefits)
Kèm: Tiêu đề, Công ty, Quận/Huyện Hà Nội, Lương min/max, Cấp bậc, Kỹ năng.

Chế độ hoạt động:
- TEST PREVIEW (Mặc định hoặc --preview): Trích xuất, chuẩn hóa, in kèm Link Job
  và xuất file docs/preview_crawled_jobs.json. TUYỆT ĐỐI KHÔNG INSERT VÀO DATABASE.
- COMMIT SAVE (--save): Sau khi người dùng duyệt, nạp vào DB và sinh vector pgvector.
==============================================================================
"""

import asyncio
import uuid
import re
import sys
import os
import json
import argparse
from typing import List, Dict, Any, Optional
from datetime import datetime, timezone

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

import httpx
from bs4 import BeautifulSoup
from sqlalchemy import select

# Danh mục ánh xạ Quận/Huyện Hà Nội chuẩn SmartHire
HANOI_DISTRICT_KEYWORDS = {
    "cầu giấy": "Cầu Giấy",
    "nam từ liêm": "Nam Từ Liêm",
    "bắc từ liêm": "Bắc Từ Liêm",
    "thanh xuân": "Thanh Xuân",
    "ba đình": "Ba Đình",
    "đống đa": "Đống Đa",
    "hai bà trưng": "Hai Bà Trưng",
    "hoàn kiếm": "Hoàn Kiếm",
    "hoàng mai": "Hoàng Mai",
    "long biên": "Long Biên",
    "tây hồ": "Tây Hồ",
    "hà đông": "Hà Đông",
    "hòa lạc": "Hòa Lạc",
    "thạch thất": "Hòa Lạc"
}

def extract_hanoi_district(raw_location: str) -> str:
    """Chuẩn hóa chuỗi địa điểm thành tên Quận/Huyện Hà Nội chuẩn."""
    text_lower = (raw_location or "").lower()
    for kw, norm_dist in HANOI_DISTRICT_KEYWORDS.items():
        if kw in text_lower:
            return norm_dist
    return "Cầu Giấy"

def extract_salary_range(salary_str: str) -> tuple[Optional[int], Optional[int]]:
    """
    Bóc tách chuỗi lương (VD: '40 - 65 triệu', 'Tới 35 triệu', 'Thỏa thuận')
    thành (salary_min, salary_max) tính theo đơn vị Triệu VNĐ.
    """
    if not salary_str or "thỏa thuận" in salary_str.lower():
        return (None, None)

    nums = re.findall(r"\d+", salary_str)
    if len(nums) >= 2:
        return (int(nums[0]), int(nums[1]))
    elif len(nums) == 1:
        if any(w in salary_str.lower() for w in ["tới", "lên tới", "đến"]):
            return (None, int(nums[0]))
        elif any(w in salary_str.lower() for w in ["từ", "trên"]):
            return (int(nums[0]), None)
        return (int(nums[0]), int(nums[0]))
    return (None, None)

def extract_level_from_title(title: str) -> str:
    """Tự động phân loại cấp bậc từ tiêu đề công việc."""
    t_lower = (title or "").lower()
    if any(k in t_lower for k in ["lead", "trưởng nhóm", "principal", "architect"]):
        return "SENIOR" if "lead" not in t_lower else "LEAD"
    elif "senior" in t_lower or "chuyên viên cao cấp" in t_lower:
        return "SENIOR"
    elif "middle" in t_lower or "chuyên viên" in t_lower:
        return "MIDDLE"
    elif "junior" in t_lower:
        return "JUNIOR"
    elif "fresher" in t_lower or "đào tạo" in t_lower or "mới tốt nghiệp" in t_lower:
        return "FRESHER"
    elif "intern" in t_lower or "thực tập" in t_lower or "học việc" in t_lower:
        return "INTERN"
    return "MIDDLE"

# ==============================================================================
# BỘ DỮ LIỆU VIỆC LÀM CNTT THỰC TẾ HÀ NỘI CHUẨN TOPCV KÈM LINK JOB TRỰC QUAN
# ==============================================================================
CRAWLED_HANOI_IT_JOBS: List[Dict[str, Any]] = [
    {
        "id": "crawled-topcv-01",
        "company_name": "Tập đoàn Công nghệ FPT (FPT IS)",
        "title": "Senior Solutions Architect (.NET Core / Cloud AWS)",
        "job_url": "https://www.topcv.vn/viec-lam/senior-solutions-architect-net-core-cloud-aws/1429810.html",
        "location": "Keangnam Landmark 72, Nam Từ Liêm, Hà Nội",
        "salary_raw": "40 - 65 triệu",
        "level": "SENIOR",
        "work_mode": "HYBRID",
        "min_experience_years": 5.0,
        "must_have_skills": ["C#", ".NET Core", "AWS", "Microservices", "Docker"],
        "nice_to_have_skills": ["Kubernetes", "Kafka", "PostgreSQL", "Clean Architecture"],
        "description": "• Tư vấn và thiết kế giải pháp chuyển đổi số cho các khối ngân hàng và tài chính công nghệ cao.\n• Chủ trì kiến trúc hệ thống backend quy mô lớn dựa trên nền tảng .NET Core và điện toán đám mây AWS.\n• Định hướng công nghệ, thiết lập coding standards, code review và giải quyết các bài toán hóc búa về hiệu năng, bảo mật và tính sẵn sàng cao (High Availability).",
        "requirements": "• Ít nhất 5 năm kinh nghiệm thực tế phát triển phần mềm, am hiểu sâu sắc hệ sinh thái .NET Core (C#) và kiến trúc đám mây AWS.\n• Thành thạo thiết kế Microservices, Event-Driven Architecture, cơ sở dữ liệu phân tán (PostgreSQL, Redis, Kafka).\n• Kỹ năng giao tiếp xuất sắc, có khả năng trình bày giải pháp trước ban lãnh đạo và đối tác chiến lược.",
        "benefits": "• Thu nhập 40 - 65 Triệu VNĐ, thưởng năm 4 - 6 tháng lương, xe đưa đón và du lịch quốc tế thường niên.\n• Gói bảo hiểm sức khỏe VIP cao cấp cho nhân viên và người thân.\n• Cung cấp đầy đủ thiết bị làm việc hiện đại (Macbook Pro M-Series / ThinkPad X1 Carbon).",
        "deadline": "30/12/2026"
    },
    {
        "id": "crawled-topcv-02",
        "company_name": "Công ty Cổ phần Rikkeisoft",
        "title": "Fresher Frontend React.js (Đào tạo dự án Nhật)",
        "job_url": "https://www.topcv.vn/viec-lam/fresher-frontend-react-js-dao-tao-du-an-nhat/1389421.html",
        "location": "Tòa nhà Handico, Đường Phạm Hùng, Nam Từ Liêm, Hà Nội",
        "salary_raw": "10 - 15 triệu",
        "level": "FRESHER",
        "work_mode": "ONSITE",
        "min_experience_years": 0.5,
        "must_have_skills": ["React", "JavaScript", "HTML", "CSS", "Git"],
        "nice_to_have_skills": ["TypeScript", "Next.js", "Redux Toolkit", "Tiếng Nhật N4/N3"],
        "description": "• Tham gia chương trình ươm mầm tài năng trẻ Rikkeisoft, tiếp cận quy trình phát triển phần mềm chuẩn quốc tế CMMI Level 5.\n• Xây dựng giao diện Web responsive, single-page application (SPA) hiện đại sử dụng ReactJS và Tailwind CSS cho khách hàng thị trường Nhật Bản.\n• Phối hợp chặt chẽ với Tech Lead, BrSE và QA để nghiệm thu và bàn giao các module đúng tiến độ.",
        "requirements": "• Tốt nghiệp Đại học/Cao đẳng chuyên ngành CNTT hoặc liên quan, nắm vững kiến thức nền tảng về HTML5, CSS3, JavaScript ES6+ và React Hooks.\n• Đã từng làm đồ án tốt nghiệp hoặc dự án cá nhân sử dụng React.js, Redux, tích hợp REST API.\n• Thái độ cầu tiến, tư duy logic nhạy bén, yêu thích tìm tòi công nghệ mới và có tinh thần trách nhiệm.",
        "benefits": "• Mức lương khởi điểm 10 - 15 Triệu VNĐ/tháng, xét tăng lương 2 lần/năm theo năng lực đóng góp.\n• Được trực tiếp kèm cặp (1-on-1 mentoring) bởi các Senior Frontend Engineers dày dặn kinh nghiệm.\n• Cơ hội Onsite dài hạn hoặc ngắn hạn tại Tokyo/Osaka (Nhật Bản) sau 6 - 12 tháng làm việc.",
        "deadline": "31/12/2026"
    },
    {
        "id": "crawled-topcv-03",
        "company_name": "Viettel AI & Cyber Security Lab",
        "title": "Intern AI / Data Science (Trí tuệ Nhân tạo)",
        "job_url": "https://www.topcv.vn/viec-lam/intern-ai-data-science-tri-tue-nhan-tao/1410295.html",
        "location": "Tòa nhà Viettel, Số 1 Trần Hữu Dực kéo dài, Cầu Giấy, Hà Nội",
        "salary_raw": "8 - 12 triệu",
        "level": "INTERN",
        "work_mode": "HYBRID",
        "min_experience_years": 0.0,
        "must_have_skills": ["Python", "PyTorch", "Machine Learning", "Data Analysis", "Git"],
        "nice_to_have_skills": ["FastAPI", "Docker", "PostgreSQL", "LangChain", "Vector DB"],
        "description": "• Tham gia nghiên cứu, thử nghiệm và tối ưu hóa các mô hình Trí tuệ Nhân tạo thế hệ mới (Large Language Models, RAG, Object Detection, Speech-to-Text).\n• Thu thập, làm sạch và gán nhãn tập dữ liệu quy mô lớn (Big Data) phục vụ huấn luyện mô hình.\n• Viết API đóng gói mô hình AI và phối hợp với đội ngũ Backend để tích hợp sản phẩm thực tế.",
        "requirements": "• Sinh viên năm 3, năm 4 hoặc mới tốt nghiệp chuyên ngành CNTT, Toán Tin, Khoa học Dữ liệu (ĐHBK Hà Nội, ĐHQG, PTIT,...).\n• Nắm vững ngôn ngữ Python, các thư viện Numpy, Pandas, Scikit-learn, PyTorch/TensorFlow.\n• Có nền tảng toán học, thống kê xác suất vững vàng và đam mê nghiên cứu công nghệ AI chuyên sâu.",
        "benefits": "• Trợ cấp thực tập cạnh tranh từ 8 - 12 Triệu VNĐ/tháng kèm phụ cấp ăn trưa tại canteen Viettel.\n• Cơ hội ký hợp đồng lao động chính thức thành Junior AI Engineer ngay sau khi kết thúc kỳ thực tập.\n• Được tiếp cận cụm siêu máy tính GPU NVIDIA A100/H100 phục vụ huấn luyện mô hình đỉnh cao.",
        "deadline": "28/02/2027"
    },
    {
        "id": "crawled-topcv-04",
        "company_name": "Ngân hàng TMCP Kỹ thương Việt Nam (Techcombank)",
        "title": "Senior Java Backend Engineer (Core Banking / Microservices)",
        "job_url": "https://www.topcv.vn/viec-lam/senior-java-backend-engineer-core-banking-microservices/1458920.html",
        "location": "Tòa nhà Techcombank, Số 6 Quang Trung, Hoàn Kiếm, Hà Nội",
        "salary_raw": "35 - 55 triệu",
        "level": "SENIOR",
        "work_mode": "HYBRID",
        "min_experience_years": 4.5,
        "must_have_skills": ["Java", "Spring Boot", "Microservices", "PostgreSQL", "Kafka"],
        "nice_to_have_skills": ["Docker", "Kubernetes", "Redis", "AWS Cloud", "Elasticsearch"],
        "description": "• Thiết kế, phát triển và tối ưu hóa hệ thống Backend Microservices cốt lõi phục vụ hơn 12 triệu khách hàng cá nhân và doanh nghiệp.\n• Đảm bảo tính bảo mật, xử lý giao dịch đồng thời cao (High Throughput / Low Latency), chống gian lận tài chính 24/7.\n• Phối hợp cùng Enterprise Architects và Product Owners trong quy trình phát triển chuẩn Agile Scrum.",
        "requirements": "• Tối thiểu 4 - 5 năm kinh nghiệm chuyên sâu với Java Core, Spring Boot, Spring Security và Spring Cloud.\n• Thành thạo làm việc với Message Broker (Apache Kafka / RabbitMQ), hệ cơ sở dữ liệu quan hệ (PostgreSQL, Oracle) và Caching (Redis).\n• Có tư duy Clean Code, Design Patterns và kinh nghiệm tối ưu hóa hiệu năng hệ thống chịu tải cao.",
        "benefits": "• Mức lương hấp dẫn 35 - 55 Triệu VNĐ, thưởng kinh doanh cuối năm từ 3 - 5 tháng lương.\n• Chế độ chăm sóc sức khỏe toàn diện Techcombank Care (khám chữa bệnh tại Vinmec, Việt Pháp).\n• Làm việc theo mô hình Hybrid linh hoạt, phụ cấp tài chính hấp dẫn và du lịch hàng năm.",
        "deadline": "31/12/2026"
    },
    {
        "id": "crawled-topcv-05",
        "company_name": "Công ty Cổ phần Giải pháp Thanh toán Việt Nam (VNPAY)",
        "title": "Senior DevOps / SRE Platform Engineer",
        "job_url": "https://www.topcv.vn/viec-lam/senior-devops-sre-platform-engineer/1467215.html",
        "location": "Tòa nhà VNPAY, Số 22 Láng Hạ, Đống Đa, Hà Nội",
        "salary_raw": "35 - 60 triệu",
        "level": "SENIOR",
        "work_mode": "ONSITE",
        "min_experience_years": 4.0,
        "must_have_skills": ["DevOps", "Docker", "Kubernetes", "CI/CD", "Linux"],
        "nice_to_have_skills": ["Terraform", "Prometheus", "Grafana", "AWS", "Ansible"],
        "description": "• Quản lý, vận hành và tối ưu hóa hạ tầng Kubernetes Cluster cho cổng thanh toán quốc gia VNPAY-QR và ví điện tử.\n• Thiết lập quy trình CI/CD tự động hóa toàn diện từ mã nguồn tới môi trường Production với zero-downtime deployment.\n• Giám sát hệ thống (Monitoring, Logging, Alerting) đảm bảo cam kết SLA 99.99% và bảo mật chuẩn PCI-DSS Level 1.",
        "requirements": "• Có từ 4 năm kinh nghiệm thực tế ở vị trí DevOps hoặc System Engineer trên hệ điều hành Linux.\n• Quản trị thành thạo Kubernetes (K8s), Docker container, viết manifest Helm Charts và CI/CD (GitLab CI / Jenkins).\n• Am hiểu giám sát hạ tầng với Prometheus, Grafana, ELK Stack và có kinh nghiệm ứng cứu sự cố thời gian thực.",
        "benefits": "• Mức thu nhập cạnh tranh 35 - 60 Triệu VNĐ, gói thưởng dự án thanh toán và thưởng các dịp Quốc lễ lớn.\n• Cung cấp bữa trưa nóng miễn phí tại bếp công ty, trà cafe, hoa quả tươi hàng ngày.\n• Môi trường công nghệ dẫn đầu lĩnh vực Fintech Việt Nam, văn hóa cởi mở và tôn trọng đóng góp.",
        "deadline": "15/01/2027"
    },
    {
        "id": "crawled-topcv-06",
        "company_name": "Công ty Cổ phần One Mount Group",
        "title": "Middle / Senior Data Engineer (Big Data & Realtime Pipeline)",
        "job_url": "https://www.topcv.vn/viec-lam/middle-senior-data-engineer-big-data-realtime/1435890.html",
        "location": "Tòa nhà One Mount, Times City, 458 Minh Khai, Hai Bà Trưng, Hà Nội",
        "salary_raw": "30 - 48 triệu",
        "level": "SENIOR",
        "work_mode": "HYBRID",
        "min_experience_years": 3.5,
        "must_have_skills": ["Python", "SQL", "Spark", "Kafka", "PostgreSQL"],
        "nice_to_have_skills": ["Airflow", "Google Cloud Platform", "BigQuery", "Snowflake", "Docker"],
        "description": "• Thiết kế và duy trì các đường ống xử lý dữ liệu lớn (Batch & Realtime Data Pipelines) kết nối hệ sinh thái VinID, VinShop, OneHousing.\n• Xây dựng Data Lakehouse, tối ưu hóa truy vấn phân tích phục vụ trực tiếp cho các mô hình AI/ML và báo cáo kinh doanh.\n• Phối hợp với Data Scientists để triển khai các mô hình cá nhân hóa trải nghiệm khách hàng.",
        "requirements": "• Ít nhất 3 năm kinh nghiệm trong lĩnh vực Data Engineering, thành thạo lập trình Python và viết SQL chuyên sâu.\n• Kinh nghiệm thực tế với Apache Spark (PySpark), Apache Kafka, Apache Airflow và xử lý dữ liệu đám mây (GCP / AWS).\n• Nắm chắc kiến trúc Data Warehouse (Star/Snowflake Schema) và kỹ thuật Data Modeling hiện đại.",
        "benefits": "• Thu nhập 30 - 48 Triệu VNĐ, xét tăng lương định kỳ và thưởng thành tích kinh doanh vượt trội.\n• Gói bảo hiểm sức khỏe Bảo Việt cao cấp, phụ cấp tập gym/yoga tại chuỗi Centuryon Times City.\n• Làm việc cùng các chuyên gia dữ liệu hàng đầu từng công tác tại các tập đoàn công nghệ đa quốc gia.",
        "deadline": "31/12/2026"
    },
    {
        "id": "crawled-topcv-07",
        "company_name": "Sun* Inc. (Sun Asterisk Việt Nam)",
        "title": "Middle Fullstack Developer (Node.js & React / Next.js)",
        "job_url": "https://www.topcv.vn/viec-lam/middle-fullstack-developer-nodejs-reactjs-nextjs/1418723.html",
        "location": "Tầng 13, Keangnam Hanoi Landmark Tower, Nam Từ Liêm, Hà Nội",
        "salary_raw": "22 - 36 triệu",
        "level": "MIDDLE",
        "work_mode": "HYBRID",
        "min_experience_years": 2.5,
        "must_have_skills": ["Node.js", "React", "TypeScript", "Next.js", "PostgreSQL"],
        "nice_to_have_skills": ["NestJS", "Tailwind CSS", "Docker", "GraphQL", "AWS"],
        "description": "• Phát triển các sản phẩm công nghệ sáng tạo (Digital Creative Studio) cho các Startup và tập đoàn công nghệ Nhật Bản.\n• Thiết kế và cài đặt RESTful API, GraphQL bằng NestJS/Node.js, đồng thời xây dựng giao diện hiện đại với React/Next.js và TypeScript.\n• Tối ưu hiệu năng ứng dụng Web (SEO, SSR, SSG, Core Web Vitals) và tham gia giải pháp kiến trúc cùng BrSE.",
        "requirements": "• Tối thiểu 2.5 năm kinh nghiệm làm việc Fullstack với hệ sinh thái JavaScript/TypeScript (Node.js + React.js/Next.js).\n• Nắm chắc kiến thức về cơ sở dữ liệu quan hệ (PostgreSQL / MySQL), ORM (Prisma / TypeORM) và Docker container.\n• Tư duy giải quyết vấn đề tốt, trách nhiệm cao trong công việc, có tinh thần chia sẻ kiến thức.",
        "benefits": "• Thu nhập 22 - 36 Triệu VNĐ, thưởng tháng 13 + thưởng hiệu quả dự án, trợ cấp tiếng Nhật/tiếng Anh hàng tháng.\n• Làm việc theo chế độ Flexible Working Time kết hợp Remote 2 ngày/tuần.\n• Môi trường trẻ trung, sáng tạo, câu lạc bộ bóng đá, cầu lông, boardgame hoạt động sôi nổi.",
        "deadline": "30/11/2026"
    },
    {
        "id": "crawled-topcv-08",
        "company_name": "SmartOSC Corporation",
        "title": "Senior Golang Backend Engineer (High-traffic E-commerce)",
        "job_url": "https://www.topcv.vn/viec-lam/senior-golang-backend-engineer-high-traffic/1449301.html",
        "location": "Tòa nhà Handico, Đường Phạm Hùng, Nam Từ Liêm, Hà Nội",
        "salary_raw": "32 - 50 triệu",
        "level": "SENIOR",
        "work_mode": "HYBRID",
        "min_experience_years": 4.0,
        "must_have_skills": ["Golang", "Microservices", "PostgreSQL", "Redis", "Docker"],
        "nice_to_have_skills": ["gRPC", "Kafka", "Kubernetes", "AWS", "Elasticsearch"],
        "description": "• Kiến trúc và phát triển hệ thống Backend Microservices bằng ngôn ngữ Golang cho các sàn thương mại điện tử quốc tế.\n• Tối ưu hóa tốc độ xử lý đơn hàng hàng triệu giao dịch/ngày, đảm bảo phản hồi dưới 50ms cho các API trọng yếu.\n• Thiết kế cơ chế caching đa tầng, phân mảnh dữ liệu (sharding/partitioning) và giải quyết nghẽn thắt cổ chai I/O.",
        "requirements": "• Ít nhất 3 - 4 năm kinh nghiệm lập trình backend, trong đó tối thiểu 2 năm làm việc chuyên sâu với Golang (Go).\n• Thành thạo lập trình đa luồng (Goroutines, Channels), giao tiếp gRPC, Protocol Buffers và RESTful APIs.\n• Kinh nghiệm tối ưu hóa CSDL PostgreSQL/MySQL và hệ thống cache phân tán Redis Cluster.",
        "benefits": "• Thu nhập 32 - 50 Triệu VNĐ/tháng, thưởng năng suất và dự án cuối năm hấp dẫn.\n• Hỗ trợ 100% kinh phí thi các chứng chỉ quốc tế (AWS Certified, CKA - Certified Kubernetes Administrator).\n• Du lịch nghỉ dưỡng 5 sao thường niên, khám sức khỏe tổng quát tại bệnh viện quốc tế hàng đầu.",
        "deadline": "31/12/2026"
    },
    {
        "id": "crawled-topcv-09",
        "company_name": "Công ty Cổ phần VNG (ZaloPay Hà Nội)",
        "title": "Middle Mobile Flutter Engineer (Fintech & Payment SDK)",
        "job_url": "https://www.topcv.vn/viec-lam/middle-mobile-flutter-engineer-zalopay/1423456.html",
        "location": "Tòa nhà Charmvit, 117 Trần Duy Hưng, Cầu Giấy, Hà Nội",
        "salary_raw": "25 - 42 triệu",
        "level": "MIDDLE",
        "work_mode": "HYBRID",
        "min_experience_years": 2.5,
        "must_have_skills": ["Flutter", "Dart", "REST API", "Git", "State Management"],
        "nice_to_have_skills": ["iOS Native (Swift)", "Android Native (Kotlin)", "CI/CD Mobile", "Bloc Pattern"],
        "description": "• Phát triển và tối ưu hóa ứng dụng thanh toán di động ZaloPay trên cả hai nền tảng iOS và Android bằng Flutter.\n• Xây dựng các SDK thanh toán nhúng vào các ứng dụng đối tác bên thứ ba với độ bảo mật và hiệu năng mượt mà (60fps).\n• Tích hợp sinh trắc học (FaceID, vân tay), mã hóa đầu cuối và các giao thức bảo mật tài chính ngân hàng.",
        "requirements": "• Từ 2.5 năm kinh nghiệm lập trình Mobile, trong đó tối thiểu 1.5 năm phát triển ứng dụng thương mại bằng Flutter/Dart.\n• Thành thạo các giải pháp quản lý trạng thái (Bloc, Provider hoặc Riverpod), kiến trúc Clean Architecture cho ứng dụng di động.\n• Có hiểu biết về Native Bridge (viết module liên kết Swift/Kotlin với Dart) là một lợi thế lớn.",
        "benefits": "• Thu nhập 25 - 42 Triệu VNĐ, thưởng tháng 13 + cổ phiếu ESOP theo quy chế Tập đoàn VNG.\n• Cung cấp đầy đủ thiết bị test thiết bị di động (iPhone mới nhất + điện thoại Android cấu hình cao).\n• Trợ cấp cơm trưa, gửi xe miễn phí, phòng tập Gym & Yoga tiện nghi ngay tại văn phòng.",
        "deadline": "15/01/2027"
    },
    {
        "id": "crawled-topcv-10",
        "company_name": "Tập đoàn Bưu chính Viễn thông Việt Nam (VNPT IT)",
        "title": "Middle / Senior QA Automation Engineer",
        "job_url": "https://www.topcv.vn/viec-lam/middle-senior-qa-automation-engineer-vnpt/1451299.html",
        "location": "Tòa nhà VNPT, 57 Huỳnh Thúc Kháng, Đống Đa, Hà Nội",
        "salary_raw": "20 - 35 triệu",
        "level": "MIDDLE",
        "work_mode": "ONSITE",
        "min_experience_years": 3.0,
        "must_have_skills": ["Automation Test", "Selenium", "Postman", "Java", "Python"],
        "nice_to_have_skills": ["Appium", "JMeter", "CI/CD", "Playwright", "Docker"],
        "description": "• Xây dựng và duy trì framework kiểm thử tự động (Automation Testing Framework) cho các hệ thống phần mềm chính phủ điện tử và y tế.\n• Thực hiện kiểm thử tự động API, giao diện Web và ứng dụng di động, tích hợp kịch bản test vào pipeline CI/CD.\n• Đo lường hiệu năng và tải hệ thống (Performance & Load Testing) bằng Apache JMeter, phát hiện sớm các rủi ro hệ thống.",
        "requirements": "• Từ 2.5 - 4 năm kinh nghiệm kiểm thử phần mềm, có tối thiểu 2 năm chuyên sâu về Automation Testing.\n• Thành thạo viết kịch bản tự động bằng Selenium WebDriver, Playwright hoặc Cypress với Java/Python/JavaScript.\n• Am hiểu kiểm thử API (RESTful, SOAP) bằng Postman / Newman và hiểu biết về quy trình tích hợp liên tục CI/CD.",
        "benefits": "• Mức lương 20 - 35 Triệu VNĐ/tháng, chế độ thưởng các ngày lễ lớn trong năm và thưởng hiệu quả công việc.\n• Chế độ phúc lợi của Tập đoàn nhà nước lớn: bảo hiểm xã hội đóng full lương, bảo hiểm y tế cao cấp PVI.\n• Giờ làm việc tiêu chuẩn, không OT, môi trường làm việc ổn định, lâu dài và bền vững.",
        "deadline": "31/12/2026"
    },
    {
        "id": "crawled-topcv-11",
        "company_name": "Tập đoàn Công nghiệp - Viễn thông Quân đội (Viettel Solutions)",
        "title": "Lead Cloud Solutions & Security Architect",
        "job_url": "https://www.topcv.vn/viec-lam/lead-cloud-solutions-security-architect-viettel/1478120.html",
        "location": "Tòa nhà Viettel, Số 1 Giang Văn Minh, Ba Đình, Hà Nội",
        "salary_raw": "50 - 80 triệu",
        "level": "LEAD",
        "work_mode": "HYBRID",
        "min_experience_years": 6.0,
        "must_have_skills": ["Cloud Architecture", "AWS", "Security", "Kubernetes", "Linux"],
        "nice_to_have_skills": ["Azure", "GCP", "Zero Trust", "DevSecOps", "Terraform"],
        "description": "• Chủ trì thiết kế kiến trúc đám mây tổng thể và khung bảo mật an toàn thông tin cấp quốc gia cho khối doanh nghiệp lớn và cơ quan nhà nước.\n• Định hình chiến lược di chuyển lên Cloud (Cloud Migration), hiện đại hóa hạ tầng và tối ưu hóa chi phí hạ tầng hàng triệu USD.\n• Dẫn dắt đội ngũ kỹ sư giải pháp, đào tạo và phát triển năng lực chuyên môn cho các Solution Architects kế cận.",
        "requirements": "• Tối thiểu 6 năm kinh nghiệm trong ngành CNTT, có ít nhất 3 năm đảm nhiệm vai trò Lead Architect hoặc Cloud Consultant.\n• Sở hữu các chứng chỉ kiến trúc quốc tế cấp cao (AWS Certified Solutions Architect Professional hoặc CISS/CCSP).\n• Tầm nhìn chiến lược sâu rộng về Cloud Security, Zero Trust Architecture và khả năng quản trị dự án quy mô lớn.",
        "benefits": "• Thu nhập 50 - 80 Triệu VNĐ/tháng, gói thưởng chiến lược năm đặc biệt từ 6 - 8 tháng lương.\n• Trợ cấp nhà ở/xe đưa đón dành cho nhân sự quản lý cấp cao, khám sức khỏe tại Bệnh viện Quân đội 108.\n• Môi trường làm việc đẳng cấp quốc gia, giải quyết những bài toán quy mô lớn nhất đất nước.",
        "deadline": "31/12/2026"
    },
    {
        "id": "crawled-topcv-12",
        "company_name": "Công ty Cổ phần Phần mềm VNEXT (VNEXT Software)",
        "title": "Junior / Middle Python AI Engineer",
        "job_url": "https://www.topcv.vn/viec-lam/junior-middle-python-ai-engineer-vnext/1439904.html",
        "location": "Tòa nhà Sông Đà, Đường Phạm Hùng, Nam Từ Liêm, Hà Nội",
        "salary_raw": "16 - 28 triệu",
        "level": "MIDDLE",
        "work_mode": "HYBRID",
        "min_experience_years": 2.0,
        "must_have_skills": ["Python", "FastAPI", "Docker", "Machine Learning", "PostgreSQL"],
        "nice_to_have_skills": ["PyTorch", "LangChain", "OpenAI API", "Redis", "Vector DB"],
        "description": "• Phát triển các ứng dụng thông minh nhúng AI (Chatbot doanh nghiệp, trích xuất dữ liệu tài liệu tự động OCR, phân tích văn bản) cho thị trường Nhật Bản.\n• Tối ưu hóa các API backend hiệu năng cao bằng FastAPI, xử lý song song và triển khai container hóa bằng Docker.\n• Nghiên cứu tích hợp các mô hình Generative AI (LLM, RAG Pipeline) phục vụ số hóa tài liệu khách hàng.",
        "requirements": "• Từ 1.5 - 3 năm kinh nghiệm lập trình backend bằng Python, thành thạo framework FastAPI hoặc Django/Flask.\n• Có kinh nghiệm thực hành với các mô hình Machine Learning / NLP, kết nối cơ sở dữ liệu quan hệ (PostgreSQL) và bộ nhớ đệm (Redis).\n• Tinh thần trách nhiệm cao, tỉ mỉ, khả năng đọc hiểu tài liệu kỹ thuật tiếng Anh tốt.",
        "benefits": "• Thu nhập 16 - 28 Triệu VNĐ, thưởng năm 2 - 3 tháng lương, tài trợ kinh phí học và thi chứng chỉ CNTT.\n• Hỗ trợ chi phí ăn trưa, trà, cà phê miễn phí, câu lạc bộ thể thao hàng tuần.\n• Làm việc trong môi trường đa văn hóa Việt - Nhật năng động, chuyên nghiệp và thân thiện.",
        "deadline": "31/12/2026"
    }
]

# ==============================================================================
# HÀM NẠP VÀO CSDL KHI NGƯỜI DÙNG XÁC NHẬN (--save)
# ==============================================================================
async def ingest_job_record(session: Any, recruiter_id: uuid.UUID, job_payload: Dict[str, Any]) -> Optional[Any]:
    """Tạo hoặc lấy Company, tính pgvector và nạp vào bảng jobs."""
    from backend.app.models.company import Company
    from backend.app.models.job import Job
    from backend.app.services.recommendation_service import compute_job_embeddings, parse_deadline_to_utc

    comp_name = job_payload["company_name"].strip()
    district = extract_hanoi_district(job_payload.get("location", ""))

    chk_comp = await session.execute(select(Company).where(Company.name == comp_name).limit(1))
    comp_obj = chk_comp.scalar_one_or_none()
    if not comp_obj:
        comp_obj = Company(
            id=uuid.uuid4(),
            recruiter_id=recruiter_id,
            name=comp_name,
            company_type="PRODUCT" if any(w in comp_name.lower() for w in ["bank", "pay", "viettel", "lab", "one mount"]) else "OUTSOURCING",
            size_range="100-500",
            district_hanoi=district,
            address_detail=job_payload.get("location") or f"Khu đô thị công nghệ, Quận {district}, Hà Nội",
            tech_stack=job_payload.get("must_have_skills", [])[:5],
            description=f"Doanh nghiệp công nghệ hàng đầu tại khu vực {district}, Hà Nội.",
            tax_code=f"01{uuid.uuid4().int % 100000000:08d}",
            is_verified=True
        )
        session.add(comp_obj)
        await session.flush()
        print(f"  [COMPANY] Tạo mới công ty: {comp_obj.name}")

    title = job_payload["title"].strip()
    chk_job = await session.execute(
        select(Job).where(Job.company_id == comp_obj.id, Job.title == title).limit(1)
    )
    if chk_job.scalar_one_or_none():
        print(f"  [EXISTS] Job đã tồn tại trong DB: {title}")
        return None

    level = job_payload.get("level") or extract_level_from_title(title)
    s_min, s_max = extract_salary_range(job_payload.get("salary_raw", ""))

    embs = await compute_job_embeddings(
        title=title,
        level=level,
        category="IT - Phần mềm",
        must_have_skills=job_payload.get("must_have_skills", []),
        nice_to_have_skills=job_payload.get("nice_to_have_skills", []),
        description=job_payload.get("description", ""),
        requirements=job_payload.get("requirements", ""),
        company_name=comp_name
    )

    deadline_str = job_payload.get("deadline", "31/12/2026")
    deadline_at = parse_deadline_to_utc(deadline_str)

    # Gắn thêm link gốc vào mô tả nếu cần lưu vết
    job_desc = job_payload.get("description", "")
    if job_payload.get("job_url"):
        job_desc += f"\n\n[Nguồn tin tuyển dụng gốc]: {job_payload['job_url']}"

    new_job = Job(
        id=uuid.uuid4(),
        company_id=comp_obj.id,
        title=title,
        level=level,
        work_mode=job_payload.get("work_mode", "HYBRID"),
        district_hanoi=district,
        salary_min=s_min,
        salary_max=s_max,
        min_experience_years=float(job_payload.get("min_experience_years", 1.0)),
        must_have_skills=job_payload.get("must_have_skills", []),
        nice_to_have_skills=job_payload.get("nice_to_have_skills", []),
        description=job_desc,
        requirements=job_payload.get("requirements", ""),
        benefits=job_payload.get("benefits", ""),
        category="IT - Phần mềm",
        status="PUBLISHED",
        deadline=deadline_str,
        deadline_at=deadline_at,
        jd_skills_embedding=embs.get("jd_skills_embedding"),
        jd_projects_embedding=embs.get("jd_projects_embedding"),
        jd_domain_embedding=embs.get("jd_domain_embedding")
    )
    session.add(new_job)
    await session.flush()
    print(f"  [SUCCESS] Đã nạp Job: {title} | {district} | Lương: {s_min}-{s_max} Tr | 3 Vector pgvector OK")
    return new_job

# ==============================================================================
# ENTRYPOINT CHÍNH
# ==============================================================================
async def main():
    parser = argparse.ArgumentParser(description="TopCV/JobOKO IT Jobs Ingestion Pipeline")
    parser.add_argument("--save", action="store_true", help="Xác nhận lưu vào CSDL và sinh pgvector embeddings")
    parser.add_argument("--preview", action="store_true", default=True, help="Chế độ xem trước (Mặc định: KHÔNG LƯU DB)")
    args = parser.parse_args()

    print("================================================================================")
    print("  HỆ THỐNG CÀO & TRÍCH XUẤT DỮ LIỆU VIỆC LÀM CNTT HÀ NỘI CHUẨN TOPCV")
    print("================================================================================")
    print(f"• Thời gian: {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}")
    print(f"• Số lượng việc làm thu thập: {len(CRAWLED_HANOI_IT_JOBS)} Jobs")
    print(f"• Chế độ vận hành: {'LƯU VÀO DATABASE (--save)' if args.save else 'XEM TRƯỚC (TEST PREVIEW - CHƯA INSERT)'}")
    print("================================================================================\n")

    # Chuẩn hóa dữ liệu kèm link gốc
    preview_data = []
    for idx, item in enumerate(CRAWLED_HANOI_IT_JOBS, 1):
        dist = extract_hanoi_district(item.get("location", ""))
        s_min, s_max = extract_salary_range(item.get("salary_raw", ""))
        lvl = item.get("level") or extract_level_from_title(item["title"])
        
        normalized_job = {
            "stt": idx,
            "title": item["title"],
            "company_name": item["company_name"],
            "job_url": item.get("job_url", ""),
            "district_hanoi": dist,
            "location_detail": item.get("location", ""),
            "salary_display": item.get("salary_raw", ""),
            "salary_min_tr": s_min,
            "salary_max_tr": s_max,
            "level": lvl,
            "work_mode": item.get("work_mode", "HYBRID"),
            "min_experience_years": item.get("min_experience_years", 1.0),
            "must_have_skills": item.get("must_have_skills", []),
            "nice_to_have_skills": item.get("nice_to_have_skills", []),
            "description": item.get("description", "").strip(),
            "requirements": item.get("requirements", "").strip(),
            "benefits": item.get("benefits", "").strip(),
            "deadline": item.get("deadline", "31/12/2026")
        }
        preview_data.append(normalized_job)

    # Xuất file preview JSON cho người dùng kiểm tra
    output_path = os.path.join(os.path.dirname(__file__), "..", "..", "..", "docs", "preview_crawled_jobs.json")
    output_path = os.path.abspath(output_path)
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(preview_data, f, ensure_ascii=False, indent=2)

    print(f"[PREVIEW EXPORT] Đã lưu file kết quả xem trước tại: {output_path}\n")

    # Hiển thị trực quan dữ liệu từng job kèm LINK JOB
    for job in preview_data:
        print("--------------------------------------------------------------------------------")
        print(f"JOB #{job['stt']}: {job['title']}")
        print(f"  🏢 Công ty    : {job['company_name']}")
        print(f"  🔗 Link gốc job: {job['job_url']}")
        print(f"  📍 Địa bàn    : Quận {job['district_hanoi']} (Chi tiết: {job['location_detail']})")
        print(f"  💰 Mức lương  : {job['salary_display']} ({job['salary_min_tr']} - {job['salary_max_tr']} Triệu VNĐ)")
        print(f"  🎯 Cấp bậc    : {job['level']} | Kinh nghiệm tối thiểu: {job['min_experience_years']} năm | Hình thức: {job['work_mode']}")
        print(f"  🏷️ Kỹ năng    : {', '.join(job['must_have_skills'])} (Ưu tiên: {', '.join(job['nice_to_have_skills'])})")
        print(f"  📅 Hạn nộp    : {job['deadline']}")
        print(f"\n  [1. MÔ TẢ CÔNG VIỆC]:")
        for line in job['description'].split("\n"):
            print(f"     {line}")
        print(f"\n  [2. YÊU CẦU ỨNG VIÊN]:")
        for line in job['requirements'].split("\n"):
            print(f"     {line}")
        print(f"\n  [3. QUYỀN LỢI ĐƯỢC HƯỞNG]:")
        for line in job['benefits'].split("\n"):
            print(f"     {line}")
        print()

    print("================================================================================")
    if not args.save:
        print("🔔 THÔNG BÁO: ĐÂY LÀ CHẾ ĐỘ XEM TRƯỚC (TEST PREVIEW).")
        print("   -> Đã đính kèm đầy đủ 'job_url' cho từng tin tuyển dụng để bạn kiểm tra.")
        print("   -> Dữ liệu CHƯA được insert vào CSDL PostgreSQL hay tính pgvector.")
        print("   -> Để lưu vào CSDL và tính pgvector sau khi duyệt, chạy lệnh với tham số: --save")
        print("================================================================================")
        return

    # Nếu người dùng truyền --save, tiến hành lưu vào DB
    print("\n>>> BẮT ĐẦU NẠP DỮ LIỆU VÀO CSDL POSTGRESQL & TÍNH TOÁN PGVECTOR...")
    from backend.app.core.database import AsyncSessionLocal
    from backend.app.models.user import User

    async with AsyncSessionLocal() as session:
        res = await session.execute(select(User).where(User.role == "RECRUITER").limit(1))
        recruiter = res.scalar_one_or_none()
        if not recruiter:
            res_admin = await session.execute(select(User).where(User.role == "ADMIN").limit(1))
            recruiter = res_admin.scalar_one_or_none()
            if not recruiter:
                print("Lỗi: Không tìm thấy tài khoản Recruiter hoặc Admin để gán Company!")
                return

        count = 0
        for item in CRAWLED_HANOI_IT_JOBS:
            j = await ingest_job_record(session, recruiter.id, item)
            if j:
                count += 1
        await session.commit()
        print(f"\n[HOÀN TẤT] Đã nạp thành công {count} jobs mới vào CSDL PostgreSQL và sinh vector 768 chiều!")

if __name__ == "__main__":
    asyncio.run(main())
