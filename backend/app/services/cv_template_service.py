from typing import List, Optional, Dict, Any
from uuid import UUID
from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.models.cv_template import CVTemplate
from backend.app.schemas.cv_template import CVTemplateCreate

# Mã các mẫu phi-IT cũ sẽ được ẩn (is_active=False) thay vì xóa vật lý để giữ toàn vẹn dữ liệu CV đã tạo
DEPRECATED_NON_IT_CODES = {
    "EXECUTIVE_SALES",
    "MINIMALIST_ACCOUNTANT",
    "DIGITAL_MARKETING_GROWTH",
    "HR_TALENT_ACQUISITION",
}

SEED_TEMPLATES: List[Dict[str, Any]] = [
    # ==========================================================
    # 1. DEVELOPER (6 mẫu)
    # ==========================================================
    {
        "code": "MODERN_TWO_COL_IT",
        "name": "Kỹ sư Backend Python & Microservices",
        "description": "Bố cục 2 cột sidebar nhạt hiện đại, làm nổi bật Tech Stack, dự án Github và hiệu năng hệ thống backend.",
        "style": "impressive",
        "category": "developer",
        "theme_color_hex": "#00b14f",
        "font_family": "Roboto",
        "badge": "Phổ biến nhất",
        "users_count": 148200,
        "tags": ["Sidebar Trái", "Python", "ATS 98%"],
        "default_sections": ["personal_info", "objective", "education", "experience", "activities", "skills", "certificates"],
        "default_content": {
            "fullName": "Nguyễn Văn An",
            "headline": "Senior Python & Backend Developer",
            "email": "an.nguyen@gmail.com",
            "phone": "0987.654.321",
            "districtHanoi": "Cầu Giấy, Hà Nội",
            "website": "github.com/annguyen-dev",
            "objective": "Kỹ sư Backend đam mê tối ưu hóa hệ thống phân tán và kiến trúc microservices. Hướng tới vị trí Tech Lead tại các tập đoàn công nghệ lớn ở Hà Nội.",
            "education": [{
                "school": "Đại học Bách Khoa Hà Nội",
                "degree": "Kỹ sư Công nghệ Thông tin",
                "period": "2019 - 2024",
                "gpa": "3.45 / 4.0",
                "description": "Đề tài tốt nghiệp: Hệ thống tìm kiếm dữ liệu lớn với pgvector và Elasticsearch."
            }],
            "experience": [{
                "company": "FPT Software Hà Nội",
                "role": "Python Backend Developer",
                "period": "2023 - Nay",
                "description": "Phát triển RESTful APIs xử lý 200K+ người dùng/ngày. Tối ưu PostgreSQL và Redis caching giảm 35% độ trễ."
            }],
            "activities": [{
                "organization": "CLB Lập trình Khoa CNTT - HUST",
                "role": "Trưởng ban Chuyên môn",
                "period": "2021 - 2023",
                "description": "Tổ chức workshop Python, Git và Docker cho 300+ sinh viên."
            }],
            "certificates": [
                {"name": "AWS Certified Solutions Architect – Associate", "time": "2025"},
                {"name": "IELTS Academic 7.0", "time": "2024"}
            ],
            "skills": "Python, FastAPI, Django, PostgreSQL, Redis, Docker, Git, CI/CD, Microservices"
        }
    },
    {
        "code": "HARVARD_CLASSIC",
        "name": "Harvard Classic Clean ATS",
        "description": "Mẫu 1 cột kinh điển chuẩn đại học Harvard, font Serif thanh lịch, tối ưu tuyệt đối 100% cho mọi hệ thống lọc ATS.",
        "style": "harvard",
        "category": "developer",
        "theme_color_hex": "#1e293b",
        "font_family": "Roboto",
        "badge": "Chuẩn Quốc Tế",
        "users_count": 112400,
        "tags": ["1 Cột", "Harvard Serif", "ATS 100%"],
        "default_sections": ["personal_info", "objective", "education", "experience", "skills", "certificates"],
        "default_content": {
            "fullName": "Trần Minh Đức",
            "headline": "Fullstack Software Engineer",
            "email": "duc.tran@gmail.com",
            "phone": "0912.345.678",
            "districtHanoi": "Thanh Xuân, Hà Nội",
            "website": "linkedin.com/in/duc-tran-dev",
            "objective": "Software Engineer with 4+ years of experience designing and deploying scalable web applications and distributed systems.",
            "education": [{
                "school": "ĐH Công nghệ - ĐHQGHN (UET)",
                "degree": "Cử nhân Khoa học Máy tính",
                "period": "2017 - 2021",
                "gpa": "3.65 / 4.0",
                "description": "Tốt nghiệp loại Giỏi, tác giả 2 bài báo nghiên cứu về Distributed Systems."
            }],
            "experience": [{
                "company": "VNG Corporation",
                "role": "Senior Fullstack Engineer",
                "period": "2022 - Nay",
                "description": "Dẫn dắt nhóm 6 kỹ sư xây dựng cổng thanh toán xử lý 5M USD/tháng với Go, React và Kafka."
            }],
            "activities": [],
            "certificates": [{"name": "Certified Kubernetes Administrator (CKA)", "time": "2025"}],
            "skills": "Go, Python, TypeScript, React, Next.js, Kubernetes, Kafka, PostgreSQL"
        }
    },
    {
        "code": "FRONTEND_REACT_CREATIVE",
        "name": "Lập trình viên Frontend React & Next.js",
        "description": "Thiết kế banner header tràn viền nổi bật, tối ưu cho kỹ sư giao diện muốn thể hiện gu thẩm mỹ và Core Web Vitals.",
        "style": "impressive",
        "category": "developer",
        "theme_color_hex": "#0284c7",
        "font_family": "Roboto",
        "badge": "Hot Trend",
        "users_count": 94300,
        "tags": ["Banner Hero", "React", "Next.js"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Lê Hoàng Nam",
            "headline": "Senior Frontend Engineer (React / Next.js)",
            "email": "nam.le.fe@gmail.com",
            "phone": "0966.221.334",
            "districtHanoi": "Đống Đa, Hà Nội",
            "website": "namle.dev",
            "objective": "Xây dựng giao diện web tốc độ cao, trải nghiệm mượt mà và hệ thống Design System tái sử dụng ở quy mô doanh nghiệp.",
            "education": [{
                "school": "Học viện Công nghệ Bưu chính Viễn thông",
                "degree": "Kỹ sư Công nghệ Thông tin",
                "period": "2018 - 2022",
                "gpa": "3.5 / 4.0",
                "description": "Giải Nhì Hackathon Frontend Việt Nam 2021."
            }],
            "experience": [{
                "company": "Tiki Corporation",
                "role": "Frontend Engineer",
                "period": "2022 - Nay",
                "description": "Tối ưu LCP giảm 48% và xây dựng thư viện UI React + TypeScript dùng chung cho 40+ kỹ sư."
            }],
            "activities": [],
            "certificates": [{"name": "Meta Front-End Developer Professional", "time": "2024"}],
            "skills": "React, Next.js, TypeScript, Tailwind CSS, Zustand, GraphQL, Playwright, Vite"
        }
    },
    {
        "code": "FULLSTACK_NODE_TS",
        "name": "Kỹ sư Fullstack Node.js & TypeScript",
        "description": "Bố cục Timeline trục chấm tròn hiện đại, làm rõ lộ trình phát triển qua từng dự án End-to-End từ Frontend đến Cloud.",
        "style": "professional",
        "category": "developer",
        "theme_color_hex": "#0f766e",
        "font_family": "Roboto",
        "badge": "Được yêu thích",
        "users_count": 78600,
        "tags": ["Timeline", "Fullstack", "TypeScript"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Phạm Đức Thắng",
            "headline": "Fullstack Developer (Node.js / Next.js)",
            "email": "thang.pham@gmail.com",
            "phone": "0934.556.789",
            "districtHanoi": "Hai Bà Trưng, Hà Nội",
            "website": "github.com/thangpd-ts",
            "objective": "Phát triển trọn vẹn sản phẩm SaaS B2B tốc độ cao với kiến trúc TypeScript xuyên suốt và CI/CD tự động.",
            "education": [{
                "school": "Đại học Bách Khoa Hà Nội",
                "degree": "Kỹ sư Phần mềm",
                "period": "2018 - 2023",
                "gpa": "3.4 / 4.0",
                "description": "Chuyên sâu kỹ thuật phần mềm và kiến trúc ứng dụng web."
            }],
            "experience": [{
                "company": "Base.vn",
                "role": "Fullstack Engineer",
                "period": "2023 - Nay",
                "description": "Phụ trách nền tảng workflow real-time (WebSocket, NestJS, React) phục vụ 8,000+ doanh nghiệp."
            }],
            "activities": [],
            "certificates": [{"name": "MongoDB Certified Developer", "time": "2024"}],
            "skills": "TypeScript, Node.js, NestJS, React, Next.js, PostgreSQL, Redis, WebSocket, Docker"
        }
    },
    {
        "code": "JAVA_SPRING_ENTERPRISE",
        "name": "Lập trình viên Java Spring Boot & Fintech",
        "description": "Bố cục 1 cột Executive chuyên nghiệp với dải màu nhấn dọc thanh lịch, phù hợp khối Ngân hàng, Tài chính và Enterprise.",
        "style": "professional",
        "category": "developer",
        "theme_color_hex": "#1d4ed8",
        "font_family": "Roboto",
        "badge": "Khối Ngân hàng",
        "users_count": 72400,
        "tags": ["Executive", "Java", "Fintech"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Vũ Quốc Khánh",
            "headline": "Senior Java Developer (Spring Boot)",
            "email": "khanh.vu@gmail.com",
            "phone": "0978.112.233",
            "districtHanoi": "Hoàn Kiếm, Hà Nội",
            "website": "linkedin.com/in/khanhvu-java",
            "objective": "Xây dựng hệ thống Core Banking và thanh toán chịu tải lớn đảm bảo chuẩn bảo mật PCI-DSS và độ sẵn sàng 99.99%.",
            "education": [{
                "school": "Học viện Kỹ thuật Mật mã",
                "degree": "Kỹ sư An toàn & Phần mềm",
                "period": "2016 - 2021",
                "gpa": "3.52 / 4.0",
                "description": "Chuyên sâu mã hóa ứng dụng và bảo mật giao dịch."
            }],
            "experience": [{
                "company": "Viettel Digital Services",
                "role": "Senior Java Engineer",
                "period": "2021 - Nay",
                "description": "Thiết kế luồng chuyển mạch giao dịch ví điện tử xử lý 1,500 TPS bằng Spring Boot, Kafka và Oracle."
            }],
            "activities": [],
            "certificates": [{"name": "Oracle Certified Professional: Java SE 17", "time": "2024"}],
            "skills": "Java 17, Spring Boot, Spring Security, Kafka, Oracle, PostgreSQL, Redis, Microservices"
        }
    },
    {
        "code": "MOBILE_FLUTTER_IOS",
        "name": "Lập trình viên Mobile Flutter & iOS",
        "description": "Bố cục 2 cột đảo chiều (sidebar phải) thoáng mắt, nhấn mạnh sản phẩm đã phát hành trên App Store / Google Play.",
        "style": "impressive",
        "category": "developer",
        "theme_color_hex": "#7c3aed",
        "font_family": "Roboto",
        "badge": "Độc đáo",
        "users_count": 61800,
        "tags": ["Sidebar Phải", "Flutter", "Mobile"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Đỗ Hải Yến",
            "headline": "Mobile Developer (Flutter / Swift)",
            "email": "yen.do.mobile@gmail.com",
            "phone": "0904.667.889",
            "districtHanoi": "Nam Từ Liêm, Hà Nội",
            "website": "apps.apple.com/dev/haiyen",
            "objective": "Phát triển ứng dụng di động mượt mà 60fps, kiến trúc Clean Architecture với hơn 500K lượt tải thực tế.",
            "education": [{
                "school": "Đại học FPT Hà Nội",
                "degree": "Kỹ sư Kỹ thuật Phần mềm",
                "period": "2018 - 2022",
                "gpa": "3.6 / 4.0",
                "description": "Học bổng 70% toàn khóa, giải Nhất cuộc thi Mobile App Innovation."
            }],
            "experience": [{
                "company": "One Mount Group",
                "role": "Flutter Developer",
                "period": "2022 - Nay",
                "description": "Xây dựng module đặt hàng & ví điểm thưởng cho 1.2M người dùng bằng Flutter, Bloc và Firebase."
            }],
            "activities": [],
            "certificates": [{"name": "Google Associate Android Developer", "time": "2023"}],
            "skills": "Flutter, Dart, Swift, iOS, Kotlin, Clean Architecture, Bloc, Firebase, REST API"
        }
    },

    # ==========================================================
    # 2. AI & DATA (4 mẫu)
    # ==========================================================
    {
        "code": "AI_ENGINEER_DARK_PRO",
        "name": "Kỹ sư AI / Machine Learning & LLM",
        "description": "Phong cách Sidebar Tối màu tương phản cao, cực kỳ nổi bật cho kỹ sư AI, RAG, Fine-tuning LLM và MLOps.",
        "style": "impressive",
        "category": "ai_data",
        "theme_color_hex": "#4f46e5",
        "font_family": "Roboto",
        "badge": "AI Featured",
        "users_count": 88900,
        "tags": ["Sidebar Tối", "LLM / RAG", "PyTorch"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Nguyễn Quang Huy",
            "headline": "AI Engineer (LLM, RAG & MLOps)",
            "email": "huy.ai@gmail.com",
            "phone": "0981.334.556",
            "districtHanoi": "Cầu Giấy, Hà Nội",
            "website": "huggingface.co/quanghuy-ai",
            "objective": "Triển khai các hệ thống AI Agent và RAG độ chính xác cao vào sản phẩm thực tế với chi phí inference tối ưu.",
            "education": [{
                "school": "ĐH Bách Khoa Hà Nội",
                "degree": "Thạc sĩ Khoa học Dữ liệu & AI",
                "period": "2021 - 2023",
                "gpa": "3.78 / 4.0",
                "description": "Nghiên cứu tối ưu mô hình ngôn ngữ lớn tiếng Việt."
            }],
            "experience": [{
                "company": "VinAI Research",
                "role": "Applied AI Engineer",
                "period": "2023 - Nay",
                "description": "Xây dựng pipeline RAG đa tài liệu với LangGraph, vLLM và Qdrant giảm hallucination 42%."
            }],
            "activities": [],
            "certificates": [{"name": "DeepLearning.AI Generative AI with LLMs", "time": "2025"}],
            "skills": "Python, PyTorch, LangChain, LangGraph, RAG, vLLM, Qdrant, FastAPI, Docker, CUDA"
        }
    },
    {
        "code": "DATA_ENGINEER_PIPELINE",
        "name": "Kỹ sư Dữ liệu (Data Engineer / Spark)",
        "description": "Header 2 khối tách biệt kèm lưới thông tin 60/40 sắc nét, lý tưởng cho Data Pipeline, Lakehouse và ETL quy mô lớn.",
        "style": "professional",
        "category": "ai_data",
        "theme_color_hex": "#0e7490",
        "font_family": "Roboto",
        "badge": "Lương Cao",
        "users_count": 59400,
        "tags": ["Header Đôi", "Airflow", "Spark"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Hoàng Tuấn Kiệt",
            "headline": "Senior Data Engineer",
            "email": "kiet.data@gmail.com",
            "phone": "0918.778.990",
            "districtHanoi": "Ba Đình, Hà Nội",
            "website": "github.com/kietht-de",
            "objective": "Thiết kế nền tảng Data Lakehouse thời gian thực đảm bảo chất lượng dữ liệu phục vụ BI và Machine Learning.",
            "education": [{
                "school": "ĐH Công nghệ - ĐHQGHN (UET)",
                "degree": "Kỹ sư Công nghệ Thông tin",
                "period": "2017 - 2021",
                "gpa": "3.58 / 4.0",
                "description": "Hướng chuyên sâu Hệ thống thông tin và Big Data."
            }],
            "experience": [{
                "company": "Momo (M_Service)",
                "role": "Data Engineer",
                "period": "2022 - Nay",
                "description": "Vận hành pipeline Apache Spark + Airflow xử lý 2TB dữ liệu/ngày trên BigQuery và Iceberg."
            }],
            "activities": [],
            "certificates": [{"name": "Google Cloud Professional Data Engineer", "time": "2025"}],
            "skills": "Python, SQL, Apache Spark, Airflow, dbt, Kafka, BigQuery, Iceberg, Terraform"
        }
    },
    {
        "code": "DATA_ANALYST_BI",
        "name": "Chuyên viên Phân tích Dữ liệu (BI / SQL)",
        "description": "Bố cục 1 cột tối giản gọn gàng, làm rõ khả năng phân tích chỉ số kinh doanh, trực quan hóa dashboard và SQL.",
        "style": "simple",
        "category": "ai_data",
        "theme_color_hex": "#059669",
        "font_family": "Roboto",
        "badge": "Gọn gàng",
        "users_count": 48700,
        "tags": ["Executive", "Power BI", "SQL"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Nguyễn Thảo Vy",
            "headline": "Data Analyst & BI Specialist",
            "email": "vy.data@gmail.com",
            "phone": "0945.223.118",
            "districtHanoi": "Tây Hồ, Hà Nội",
            "website": "public.tableau.com/app/profile/thaovy",
            "objective": "Chuyển hóa dữ liệu thô thành dashboard trực quan và insight hành động giúp tăng trưởng chuyển đổi 18%.",
            "education": [{
                "school": "Đại học Kinh tế Quốc dân",
                "degree": "Cử nhân Khoa học Dữ liệu trong Kinh tế",
                "period": "2019 - 2023",
                "gpa": "3.7 / 4.0",
                "description": "Tốt nghiệp Xuất sắc, chuyên sâu thống kê ứng dụng."
            }],
            "experience": [{
                "company": "Shopee Việt Nam",
                "role": "Data Analyst",
                "period": "2023 - Nay",
                "description": "Xây dựng bộ dashboard Power BI theo dõi retention và cohort người dùng bằng SQL & Python."
            }],
            "activities": [],
            "certificates": [{"name": "Microsoft Certified: Power BI Data Analyst", "time": "2024"}],
            "skills": "SQL, Python, Power BI, Tableau, Looker, Excel, A/B Testing, Statistics, dbt"
        }
    },
    {
        "code": "COMPUTER_VISION_RESEARCH",
        "name": "Nghiên cứu viên Computer Vision & NLP",
        "description": "Bố cục Harvard học thuật chuẩn quốc tế, dành cho kỹ sư nghiên cứu CV/NLP muốn nhấn mạnh bài báo, benchmark và GPA.",
        "style": "harvard",
        "category": "ai_data",
        "theme_color_hex": "#334155",
        "font_family": "Roboto",
        "badge": "Học thuật",
        "users_count": 36200,
        "tags": ["Harvard Serif", "CV / NLP", "Research"],
        "default_sections": ["personal_info", "objective", "education", "experience", "skills", "certificates"],
        "default_content": {
            "fullName": "Lê Minh Khoa",
            "headline": "Computer Vision & NLP Researcher",
            "email": "khoa.cv@gmail.com",
            "phone": "0963.889.012",
            "districtHanoi": "Cầu Giấy, Hà Nội",
            "website": "scholar.google.com/khoalm",
            "objective": "Phát triển mô hình thị giác máy tính nhẹ (Edge AI) cho hệ thống giao thông thông minh và y tế số.",
            "education": [{
                "school": "ĐH Bách Khoa Hà Nội",
                "degree": "Kỹ sư Trí tuệ Nhân tạo",
                "period": "2018 - 2023",
                "gpa": "3.85 / 4.0",
                "description": "Công bố 1 bài báo tại ACL Findings và 1 bài tại ICIP."
            }],
            "experience": [{
                "company": "Viettel AI",
                "role": "Computer Vision Engineer",
                "period": "2023 - Nay",
                "description": "Huấn luyện và tối ưu TensorRT cho bài toán OCR tiếng Việt đạt 97.2% độ chính xác trên GPU T4."
            }],
            "activities": [],
            "certificates": [{"name": "NVIDIA DLI Computer Vision Fundamentals", "time": "2024"}],
            "skills": "PyTorch, OpenCV, YOLO, TensorRT, ONNX, Transformers, HuggingFace, C++, Linux"
        }
    },

    # ==========================================================
    # 3. DEVOPS & SECURITY (3 mẫu)
    # ==========================================================
    {
        "code": "DEVOPS_CLOUD_ARCHITECT",
        "name": "Kỹ sư DevOps & Cloud Infrastructure",
        "description": "Sidebar tối màu sắc nét chuẩn kỹ sư hạ tầng, làm nổi bật chứng chỉ AWS/CKA, Kubernetes và tự động hóa CI/CD.",
        "style": "professional",
        "category": "devops",
        "theme_color_hex": "#3730a3",
        "font_family": "Roboto",
        "badge": "Cloud Pick",
        "users_count": 68400,
        "tags": ["Sidebar Tối", "K8s", "AWS / GCP"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Đặng Văn Long",
            "headline": "Senior DevOps & SRE Engineer",
            "email": "long.devops@gmail.com",
            "phone": "0988.456.712",
            "districtHanoi": "Cầu Giấy, Hà Nội",
            "website": "github.com/longdv-sre",
            "objective": "Tự động hóa hạ tầng đa đám mây theo hướng Infrastructure as Code và duy trì SLO/SLA 99.95% cho dịch vụ lớn.",
            "education": [{
                "school": "Học viện Công nghệ Bưu chính Viễn thông",
                "degree": "Kỹ sư Mạng & Truyền thông",
                "period": "2017 - 2021",
                "gpa": "3.42 / 4.0",
                "description": "Chuyên sâu hệ điều hành Linux và kiến trúc mạng máy tính."
            }],
            "experience": [{
                "company": "VNPT IT",
                "role": "Lead DevOps Engineer",
                "period": "2022 - Nay",
                "description": "Quản lý cụm Kubernetes 120+ nodes với Terraform, ArgoCD, Prometheus & Grafana; giảm 40% chi phí AWS."
            }],
            "activities": [],
            "certificates": [
                {"name": "Certified Kubernetes Administrator (CKA)", "time": "2025"},
                {"name": "HashiCorp Certified: Terraform Associate", "time": "2024"}
            ],
            "skills": "AWS, GCP, Docker, Kubernetes, Terraform, ArgoCD, GitHub Actions, Prometheus, Grafana"
        }
    },
    {
        "code": "CYBERSECURITY_SOC",
        "name": "Kỹ sư An toàn Thông tin & Pentest",
        "description": "Header đôi cứng cáp & lưới 60/40 rõ ràng, tôn vinh chứng chỉ CEH/OSCP, năng lực SOC, Pentest và DevSecOps.",
        "style": "professional",
        "category": "devops",
        "theme_color_hex": "#b91c1c",
        "font_family": "Roboto",
        "badge": "Security",
        "users_count": 42100,
        "tags": ["Header Đôi", "Pentest", "DevSecOps"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Bùi Đức Anh",
            "headline": "Cybersecurity & Pentest Engineer",
            "email": "anh.sec@gmail.com",
            "phone": "0972.345.901",
            "districtHanoi": "Thanh Xuân, Hà Nội",
            "website": "linkedin.com/in/ducanh-sec",
            "objective": "Đánh giá lỗ hổng web/cloud, tăng cường phòng thủ hệ thống và tích hợp kiểm thử bảo mật tự động vào CI/CD.",
            "education": [{
                "school": "Học viện Kỹ thuật Mật mã",
                "degree": "Kỹ sư An toàn Thông tin",
                "period": "2018 - 2023",
                "gpa": "3.68 / 4.0",
                "description": "Top 5 vòng chung kết Sinh viên với An toàn Thông tin ASEAN."
            }],
            "experience": [{
                "company": "Viettel Cyber Security",
                "role": "Red Team / Pentest Engineer",
                "period": "2023 - Nay",
                "description": "Thực hiện pentest cho 30+ hệ thống ngân hàng và API fintech, phát hiện và vá hơn 120 lỗ hổng Critical/High."
            }],
            "activities": [],
            "certificates": [
                {"name": "OSCP (Offensive Security Certified Professional)", "time": "2025"},
                {"name": "CEH v12", "time": "2024"}
            ],
            "skills": "Burp Suite, OWASP, Pentest, SIEM, Splunk, Linux, Python, Kubernetes Security, DevSecOps"
        }
    },
    {
        "code": "QA_AUTOMATION_ENGINEER",
        "name": "Kỹ sư QA / Automation Testing",
        "description": "Bố cục 2 cột sidebar phải gọn sáng, thể hiện rõ năng lực kiểm thử tự động E2E, API Testing và chỉ số giảm bug production.",
        "style": "simple",
        "category": "devops",
        "theme_color_hex": "#0d9488",
        "font_family": "Roboto",
        "badge": "ATS Sạch",
        "users_count": 46300,
        "tags": ["Sidebar Phải", "Playwright", "ISTQB"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Phạm Ngọc Linh",
            "headline": "QA Automation Engineer",
            "email": "linh.qa@gmail.com",
            "phone": "0936.998.120",
            "districtHanoi": "Đống Đa, Hà Nội",
            "website": "github.com/ngoclinh-qa",
            "objective": "Tăng tốc độ phát hành sản phẩm và đảm bảo chất lượng phần mềm thông qua bộ test tự động ổn định.",
            "education": [{
                "school": "Đại học Bách Khoa Hà Nội",
                "degree": "Kỹ sư Công nghệ Phần mềm",
                "period": "2019 - 2023",
                "gpa": "3.48 / 4.0",
                "description": "Thành viên nhóm đảm bảo chất lượng phần mềm sinh viên."
            }],
            "experience": [{
                "company": "Rikkeisoft Hà Nội",
                "role": "Automation QC Engineer",
                "period": "2023 - Nay",
                "description": "Xây dựng framework Playwright + Postman chạy trên GitLab CI, nâng độ bao phủ regression test lên 85%."
            }],
            "activities": [],
            "certificates": [{"name": "ISTQB Certified Tester Foundation Level", "time": "2024"}],
            "skills": "Playwright, Selenium, Cypress, Postman, JMeter, TypeScript, SQL, GitLab CI, Jira"
        }
    },

    # ==========================================================
    # 4. UI/UX & PRODUCT (2 mẫu)
    # ==========================================================
    {
        "code": "UI_UX_PRODUCT_DESIGNER",
        "name": "Thiết kế Trải nghiệm Sản phẩm UI/UX",
        "description": "Thiết kế Banner Hero giàu tính thẩm mỹ, phù hợp nhà thiết kế sản phẩm số nhấn mạnh Figma, Prototype và Design System.",
        "style": "impressive",
        "category": "design",
        "theme_color_hex": "#9333ea",
        "font_family": "Roboto",
        "badge": "Portfolio Pick",
        "users_count": 53800,
        "tags": ["Banner Hero", "Figma", "Design System"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Nguyễn Khánh Linh",
            "headline": "Product Designer (UI/UX)",
            "email": "linh.ux@gmail.com",
            "phone": "0902.114.775",
            "districtHanoi": "Hoàn Kiếm, Hà Nội",
            "website": "behance.net/khanhlinh-ux",
            "objective": "Thiết kế sản phẩm số trực quan dựa trên dữ liệu người dùng, kết nối chặt chẽ giữa mục tiêu kinh doanh và kỹ thuật.",
            "education": [{
                "school": "Đại học Mỹ thuật Công nghiệp Hà Nội",
                "degree": "Cử nhân Thiết kế Đồ họa & Tương tác",
                "period": "2018 - 2022",
                "gpa": "3.65 / 4.0",
                "description": "Đồ án tốt nghiệp đạt điểm tuyệt đối về trải nghiệm ứng dụng tài chính cá nhân."
            }],
            "experience": [{
                "company": "VNPay",
                "role": "UI/UX Product Designer",
                "period": "2022 - Nay",
                "description": "Xây dựng Design System 200+ components trên Figma, nâng tỷ lệ hoàn tất thanh toán lên +14%."
            }],
            "activities": [],
            "certificates": [{"name": "Google UX Design Professional Certificate", "time": "2024"}],
            "skills": "Figma, Design System, Wireframing, Prototyping, User Research, Usability Testing, HTML/CSS"
        }
    },
    {
        "code": "TECH_BA_PRODUCT_OWNER",
        "name": "Business Analyst / Product Owner IT",
        "description": "Bố cục Executive mạch lạc, làm nổi bật năng lực phân tích nghiệp vụ, viết PRD/SRS, SQL và phối hợp đội Dev Agile.",
        "style": "professional",
        "category": "design",
        "theme_color_hex": "#d97706",
        "font_family": "Roboto",
        "badge": "Chuẩn Mực",
        "users_count": 49500,
        "tags": ["Executive", "Agile / Scrum", "PRD / SQL"],
        "default_sections": ["personal_info", "objective", "experience", "education", "skills", "certificates"],
        "default_content": {
            "fullName": "Trương Minh Châu",
            "headline": "IT Business Analyst / Product Owner",
            "email": "chau.ba@gmail.com",
            "phone": "0915.662.339",
            "districtHanoi": "Cầu Giấy, Hà Nội",
            "website": "linkedin.com/in/minhchau-ba",
            "objective": "Cầu nối hiệu quả giữa nghiệp vụ và đội kỹ thuật, tối ưu roadmap sản phẩm và chất lượng bàn giao sprint.",
            "education": [{
                "school": "Đại học Ngoại thương Hà Nội",
                "degree": "Cử nhân Hệ thống Thông tin Quản lý",
                "period": "2018 - 2022",
                "gpa": "3.6 / 4.0",
                "description": "Tốt nghiệp loại Giỏi."
            }],
            "experience": [{
                "company": "MISA JSC",
                "role": "Product Owner / Senior BA",
                "period": "2022 - Nay",
                "description": "Quản lý backlog cho squad 10 dev/QC, ra mắt module ERP giúp tăng 28% khách hàng trả phí."
            }],
            "activities": [],
            "certificates": [{"name": "Professional Scrum Product Owner (PSPO I)", "time": "2024"}],
            "skills": "Requirement Analysis, User Story, UML, Figma, SQL, Jira, Confluence, Agile/Scrum, API Spec"
        }
    },

    # ==========================================================
    # 5. FRESHER & INTERN (3 mẫu)
    # ==========================================================
    {
        "code": "FRESHER_INTERN_STANDARD",
        "name": "CV Thực tập sinh IT & Fresher",
        "description": "Thiết kế 2 cột sidebar trái trẻ trung, giúp sinh viên mới ra trường làm bật GPA, đồ án môn học và tinh thần học hỏi.",
        "style": "simple",
        "category": "fresher",
        "theme_color_hex": "#10b981",
        "font_family": "Roboto",
        "badge": "Cho Fresher",
        "users_count": 105400,
        "tags": ["Sidebar Trái", "Sinh viên IT", "GPA cao"],
        "default_sections": ["personal_info", "objective", "education", "experience", "activities", "skills", "certificates"],
        "default_content": {
            "fullName": "Đỗ Tiến Đạt",
            "headline": "Software Engineer Intern / Fresher",
            "email": "dat.it.fresher@gmail.com",
            "phone": "0965.432.198",
            "districtHanoi": "Cầu Giấy, Hà Nội",
            "website": "github.com/dattiendat-dev",
            "objective": "Sinh viên năm cuối CNTT mong muốn tham gia môi trường thực chiến Backend/Fullstack để đóng góp và phát triển nhanh.",
            "education": [{
                "school": "Đại học Bách Khoa Hà Nội",
                "degree": "Kỹ sư Công nghệ Thông tin",
                "period": "2022 - 2026",
                "gpa": "3.55 / 4.0",
                "description": "Học bổng khuyến khích học tập 4 kỳ; giải Ba Olympic Tin học sinh viên."
            }],
            "experience": [{
                "company": "Đồ án Chuyên ngành (Fullstack AI)",
                "role": "Lead Developer",
                "period": "2025 - 2026",
                "description": "Xây dựng nền tảng tuyển dụng thông minh với FastAPI, Next.js, PostgreSQL và AI Matching."
            }],
            "activities": [{
                "organization": "CLB Lập trình Sinh viên",
                "role": "Thành viên nòng cốt",
                "period": "2023 - 2025",
                "description": "Hỗ trợ tổ chức cuộc thi thuật toán thường niên với 200 thí sinh."
            }],
            "certificates": [{"name": "TOEIC 780", "time": "2025"}],
            "skills": "Python, TypeScript, React, Next.js, FastAPI, PostgreSQL, Docker, Git"
        }
    },
    {
        "code": "FRESHER_HARVARD_GPA",
        "name": "Fresher Học thuật (GPA & Đồ án)",
        "description": "Mẫu 1 cột Harvard cực kỳ nghiêm túc, đưa Học vấn & Thành tích nghiên cứu lên hàng đầu để vượt vòng lọc ATS dễ dàng.",
        "style": "harvard",
        "category": "fresher",
        "theme_color_hex": "#18181b",
        "font_family": "Roboto",
        "badge": "ATS 100%",
        "users_count": 64200,
        "tags": ["Harvard Serif", "Fresher", "GPA 3.6+"],
        "default_sections": ["personal_info", "objective", "education", "experience", "skills", "certificates"],
        "default_content": {
            "fullName": "Ngô Gia Bảo",
            "headline": "Computer Science Graduate",
            "email": "bao.ngo.cs@gmail.com",
            "phone": "0932.118.447",
            "districtHanoi": "Nam Từ Liêm, Hà Nội",
            "website": "github.com/giabaongo",
            "objective": "Seeking an entry-level Software Engineer role to apply strong fundamentals in algorithms, backend APIs, and databases.",
            "education": [{
                "school": "ĐH Công nghệ - ĐHQGHN (UET)",
                "degree": "Cử nhân Khoa học Máy tính",
                "period": "2022 - 2026",
                "gpa": "3.72 / 4.0",
                "description": "Khóa luận: Tối ưu truy vấn vector trên PostgreSQL cho ứng dụng tuyển dụng."
            }],
            "experience": [{
                "company": "Vingroup Big Data Institute",
                "role": "Software Engineering Intern",
                "period": "06/2025 - 10/2025",
                "description": "Phát triển API chấm điểm dữ liệu và viết unit test nâng coverage từ 52% lên 81%."
            }],
            "activities": [],
            "certificates": [{"name": "IELTS Academic 7.5", "time": "2025"}],
            "skills": "C++, Python, Java, SQL, PostgreSQL, Data Structures, Algorithms, Git, Linux"
        }
    },
    {
        "code": "FRESHER_TIMELINE_CLEAN",
        "name": "Sinh viên CNTT Năng động (Timeline)",
        "description": "Trình bày học vấn, dự án cá nhân và hoạt động CLB theo dòng thời gian chấm tròn rõ ràng, rất dễ đọc cho HR.",
        "style": "simple",
        "category": "fresher",
        "theme_color_hex": "#2563eb",
        "font_family": "Roboto",
        "badge": "Dễ đọc nhất",
        "users_count": 57900,
        "tags": ["Timeline", "Fresher", "Dự án thực tế"],
        "default_sections": ["personal_info", "objective", "education", "experience", "activities", "skills", "certificates"],
        "default_content": {
            "fullName": "Vũ Thị Mai Anh",
            "headline": "Fresher Frontend / Mobile Developer",
            "email": "maianh.dev@gmail.com",
            "phone": "0977.882.341",
            "districtHanoi": "Hai Bà Trưng, Hà Nội",
            "website": "maianh.portfolio.vn",
            "objective": "Phát triển trải nghiệm người dùng hiện đại với React/Flutter, sẵn sàng học nhanh trong môi trường Agile chuyên nghiệp.",
            "education": [{
                "school": "Đại học FPT Hà Nội",
                "degree": "Kỹ sư Kỹ thuật Phần mềm",
                "period": "2022 - 2026",
                "gpa": "3.5 / 4.0",
                "description": "Sinh viên giỏi 3 kỳ liên tiếp, tham gia nhiều dự án cộng đồng."
            }],
            "experience": [{
                "company": "Dự án Cá nhân E-Learning App",
                "role": "Frontend Developer",
                "period": "2025 - 2026",
                "description": "Thiết kế và code 20+ màn hình responsive bằng Next.js, Tailwind CSS và tích hợp REST API."
            }],
            "activities": [{
                "organization": "Google Developer Student Clubs - FPT",
                "role": "Design & Web Lead",
                "period": "2024 - 2025",
                "description": "Hướng dẫn thực hành HTML/CSS/React cho 120 sinh viên năm nhất."
            }],
            "certificates": [{"name": "AWS Cloud Practitioner", "time": "2025"}],
            "skills": "HTML, CSS, JavaScript, TypeScript, React, Next.js, Tailwind CSS, Figma, Git"
        }
    },
]


async def get_all_templates(
    db: AsyncSession,
    style: Optional[str] = None,
    category: Optional[str] = None
) -> List[Any]:
    """Lấy danh sách mẫu CV CNTT từ CSDL, hỗ trợ lọc theo style và ngành nghề (có fallback in-memory)."""
    try:
        query = select(CVTemplate).where(CVTemplate.is_active == True)
        if style and style != "all":
            query = query.where(CVTemplate.style == style)
        if category and category != "all":
            query = query.where(CVTemplate.category == category)
        query = query.order_by(CVTemplate.users_count.desc())
        result = await db.scalars(query)
        templates = list(result.all())

        # Nếu CSDL chưa có dữ liệu, tự động seed
        if not templates and not style and not category:
            templates = await seed_cv_templates(db)
        return templates
    except Exception:
        filtered = SEED_TEMPLATES
        if style and style != "all":
            filtered = [t for t in filtered if t["style"] == style]
        if category and category != "all":
            filtered = [t for t in filtered if t["category"] == category]

        now = datetime.now(timezone.utc)
        results = []
        for idx, tpl in enumerate(filtered):
            tpl_copy = dict(tpl)
            tpl_copy["id"] = UUID(f"00000000-0000-0000-0000-{idx+1:012d}")
            tpl_copy["created_at"] = now
            tpl_copy["updated_at"] = now
            tpl_copy["is_active"] = True
            results.append(tpl_copy)
        return results


async def get_template_by_code(
    db: AsyncSession,
    code: str
) -> Optional[Any]:
    """Tìm mẫu CV theo mã code (có fallback in-memory)."""
    try:
        return await db.scalar(
            select(CVTemplate).where(CVTemplate.code == code, CVTemplate.is_active == True)
        )
    except Exception:
        match = next((t for t in SEED_TEMPLATES if t["code"] == code), None)
        if match:
            tpl_copy = dict(match)
            tpl_copy["id"] = UUID("00000000-0000-0000-0000-000000000001")
            tpl_copy["created_at"] = datetime.now(timezone.utc)
            tpl_copy["updated_at"] = datetime.now(timezone.utc)
            tpl_copy["is_active"] = True
            return tpl_copy
        return None


async def seed_cv_templates(db: AsyncSession) -> List[CVTemplate]:
    """Seed & đồng bộ 18 mẫu CV CNTT chất lượng cao, đồng thời ẩn các mẫu phi-IT cũ."""
    changed = False

    # 1. Ẩn các mẫu phi-IT cũ để giao diện chỉ tập trung CNTT (giữ nguyên dữ liệu CV cũ)
    for dep_code in DEPRECATED_NON_IT_CODES:
        old_tpl = await db.scalar(select(CVTemplate).where(CVTemplate.code == dep_code))
        if old_tpl and old_tpl.is_active:
            old_tpl.is_active = False
            changed = True

    # 2. Thêm mới hoặc cập nhật metadata/nội dung cho toàn bộ 18 mẫu CNTT
    for item in SEED_TEMPLATES:
        existing = await db.scalar(select(CVTemplate).where(CVTemplate.code == item["code"]))
        if not existing:
            tpl = CVTemplate(**item)
            db.add(tpl)
            changed = True
        else:
            existing.name = item["name"]
            existing.description = item["description"]
            existing.style = item["style"]
            existing.category = item["category"]
            existing.theme_color_hex = item["theme_color_hex"]
            existing.font_family = item["font_family"]
            existing.badge = item["badge"]
            existing.tags = item["tags"]
            existing.default_sections = item["default_sections"]
            existing.default_content = item["default_content"]
            existing.is_active = True
            changed = True

    if changed:
        await db.commit()

    result = await db.scalars(
        select(CVTemplate)
        .where(CVTemplate.is_active == True)
        .order_by(CVTemplate.users_count.desc())
    )
    return list(result.all())
