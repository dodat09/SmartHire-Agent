"""
Script crawl & chuẩn hóa việc làm IT (trọng tâm AI/ML/LLM/CV/NLP/Data/MLOps) tại Hà Nội
từ TopCV và Joboko (qua dữ liệu công khai + JSON-LD JobPosting),
gán hạn nộp 08/03/2027 và gán công ty mới tạo về tài khoản hrviettel@gmail.com.

Cách chạy:
  - Xem trước (không ghi DB):  python -m backend.app.scripts.crawl_hanoi_ai_jobs --limit 35
  - Crawl & lưu vào PostgreSQL: python -m backend.app.scripts.crawl_hanoi_ai_jobs --limit 35 --save
"""

import argparse
import asyncio
import html
import json
import os
import re
import sys
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from bs4 import BeautifulSoup
from sqlalchemy import func, select

# Đảm bảo import được package `backend`
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(CURRENT_DIR, "..", "..", ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from backend.app.core.database import AsyncSessionLocal
from backend.app.models.company import Company
from backend.app.models.job import Job
from backend.app.models.user import User
from backend.app.services.auth_service import hash_password
from backend.app.services.matching_service import (
    HANOI_30_DISTRICTS_DB,
    HANOI_ALIAS_LOOKUP,
    is_tech_in_text,
    resolve_canonical_district,
)
from backend.app.services.recommendation_service import compute_job_embeddings

DEFAULT_HR_EMAIL = "hrviettel@gmail.com"
DEFAULT_HR_PASSWORD = os.getenv("DEFAULT_HR_PASSWORD", "Ab@123456")
FIXED_DEADLINE_STR = "08/03/2027"
FIXED_DEADLINE_AT = datetime(2027, 3, 8, 23, 59, 59, tzinfo=timezone.utc)

HTTP_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7",
}

TOPCV_SEARCH_URLS = [
    "https://www.topcv.vn/tim-viec-lam-ai-engineer-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-machine-learning-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-data-scientist-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-computer-vision-tai-ha-noi-kl1",
]

JOBOKO_SEARCH_URLS = [
    "https://vn.joboko.com/jobs?q=AI+Engineer&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=Machine+Learning&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=LLM+Engineer&l=Ha+Noi",
]

# Danh sách URL đa mảng CNTT tại Hà Nội (trải đều Frontend, Mobile, DevOps, QA, Data, Backend, Security, IT BA)
DIVERSE_IT_TOPCV_URLS = [
    "https://www.topcv.vn/tim-viec-lam-frontend-developer-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-mobile-developer-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-flutter-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-devops-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-automation-tester-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-data-engineer-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-golang-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-nodejs-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-python-developer-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-an-toan-thong-tin-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-business-analyst-it-tai-ha-noi-kl1",
]

DIVERSE_IT_JOBOKO_URLS = [
    "https://vn.joboko.com/jobs?q=Frontend+React&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=DevOps+Cloud&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=Mobile+Flutter+iOS+Android&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=Automation+Tester+QA&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=Data+Engineer&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=Golang+Backend&l=Ha+Noi",
]

# Bộ URL mở rộng đợt 3: Embedded/C++, Android/iOS, React/Vue, Security, Data Analyst/BI, BrSE/PM IT, DevOps, QA (kèm page 2)
EXPAND_IT_TOPCV_URLS = [
    "https://www.topcv.vn/tim-viec-lam-reactjs-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-android-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-ios-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-embedded-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-c-plus-plus-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-data-analyst-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-security-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-brse-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-devops-tai-ha-noi-kl1?page=2",
    "https://www.topcv.vn/tim-viec-lam-tester-tai-ha-noi-kl1?page=2",
    "https://www.topcv.vn/tim-viec-lam-frontend-developer-tai-ha-noi-kl1?page=2",
    "https://www.topcv.vn/tim-viec-lam-backend-developer-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-dotnet-tai-ha-noi-kl1",
    "https://www.topcv.vn/tim-viec-lam-java-tai-ha-noi-kl1",
]

EXPAND_IT_JOBOKO_URLS = [
    "https://vn.joboko.com/jobs?q=Embedded+C%2B%2B&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=Android+Kotlin+iOS+Swift&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=Security+Pentest+SOC&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=Data+Analyst+BI&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=BrSE+IT+PM&l=Ha+Noi",
    "https://vn.joboko.com/jobs?q=Frontend+Vue+NextJS&l=Ha+Noi",
]

# Bộ URL tin MỚI NHẤT (sắp xếp theo ngày đăng mới nhất trên TopCV & Joboko)
LATEST_IT_TOPCV_URLS = [
    "https://www.topcv.vn/tim-viec-lam-ai-engineer-tai-ha-noi-kl1?sort=new",
    "https://www.topcv.vn/tim-viec-lam-lap-trinh-vien-tai-ha-noi-kl1?sort=new",
    "https://www.topcv.vn/tim-viec-lam-backend-developer-tai-ha-noi-kl1?sort=new",
    "https://www.topcv.vn/tim-viec-lam-frontend-developer-tai-ha-noi-kl1?sort=new",
    "https://www.topcv.vn/tim-viec-lam-data-engineer-tai-ha-noi-kl1?sort=new",
    "https://www.topcv.vn/tim-viec-lam-devops-tai-ha-noi-kl1?sort=new",
    "https://www.topcv.vn/tim-viec-lam-tester-tai-ha-noi-kl1?sort=new",
    "https://www.topcv.vn/tim-viec-lam-mobile-developer-tai-ha-noi-kl1?sort=new",
    "https://www.topcv.vn/tim-viec-lam-python-developer-tai-ha-noi-kl1?sort=new",
    "https://www.topcv.vn/tim-viec-lam-java-tai-ha-noi-kl1?sort=new",
]

LATEST_IT_JOBOKO_URLS = [
    "https://vn.joboko.com/jobs?q=AI+Engineer&l=Ha+Noi&s=date",
    "https://vn.joboko.com/jobs?q=Backend+Developer&l=Ha+Noi&s=date",
    "https://vn.joboko.com/jobs?q=Fullstack+Developer&l=Ha+Noi&s=date",
    "https://vn.joboko.com/jobs?q=Software+Engineer&l=Ha+Noi&s=date",
    "https://vn.joboko.com/jobs?q=DevOps+Engineer&l=Ha+Noi&s=date",
    "https://vn.joboko.com/jobs?q=Data+Engineer&l=Ha+Noi&s=date",
]

# Bộ URL phân trang lớn (--mode bulk-latest) để nạp ~200+ việc làm IT Hà Nội mới không trùng lặp
BULK_LATEST_TOPCV_URLS = [
    f"https://www.topcv.vn/tim-viec-lam-{slug}-tai-ha-noi-kl1?sort=new&page={page}"
    for page in (1, 2, 3, 4)
    for slug in (
        "lap-trinh-vien",
        "backend-developer",
        "frontend-developer",
        "java",
        "python-developer",
        "data-engineer",
        "devops",
        "tester",
        "ai-engineer",
        "business-analyst-it",
        "nodejs",
        "reactjs",
        "mobile-developer",
        "an-toan-thong-tin",
        "embedded",
    )
]

BULK_LATEST_JOBOKO_URLS = [
    f"https://vn.joboko.com/jobs?q={q}&l=Ha+Noi&s=date&p={page}"
    for page in (1, 2, 3)
    for q in (
        "Backend+Developer",
        "Frontend+Developer",
        "Fullstack+Developer",
        "Java+Developer",
        "Python+Developer",
        "AI+Engineer",
        "Data+Engineer",
        "DevOps",
        "Tester+QA",
        "Mobile+Developer",
        "Business+Analyst",
        "Security+Engineer",
    )
]

# Nguồn đợt 2: Tập trung Joboko p=1..5 đa từ khóa IT + các trang TopCV chọn lọc với delay an toàn tránh 429
BULK_ROUND2_JOBOKO_URLS = [
    f"https://vn.joboko.com/jobs?q={q}&l=Ha+Noi&s=date&p={page}"
    for page in (1, 2, 3, 4, 5)
    for q in (
        "Lập+trình+viên",
        "Backend",
        "Frontend",
        "Fullstack",
        "Java",
        "Python",
        "ReactJS",
        "NodeJS",
        ".NET",
        "PHP",
        "Golang",
        "Mobile",
        "DevOps",
        "Tester",
        "Data+Analyst",
        "Data+Engineer",
        "Security",
        "Embedded",
        "Product+Owner",
        "Scrum+Master",
    )
]

BULK_ROUND2_TOPCV_URLS = [
    "https://www.topcv.vn/tim-viec-lam-lap-trinh-vien-tai-ha-noi-kl1?sort=new&page=2",
    "https://www.topcv.vn/tim-viec-lam-lap-trinh-vien-tai-ha-noi-kl1?sort=new&page=3",
    "https://www.topcv.vn/tim-viec-lam-backend-developer-tai-ha-noi-kl1?sort=new&page=2",
    "https://www.topcv.vn/tim-viec-lam-frontend-developer-tai-ha-noi-kl1?sort=new&page=2",
    "https://www.topcv.vn/tim-viec-lam-java-tai-ha-noi-kl1?sort=new&page=2",
    "https://www.topcv.vn/tim-viec-lam-python-developer-tai-ha-noi-kl1?sort=new&page=2",
    "https://www.topcv.vn/tim-viec-lam-devops-tai-ha-noi-kl1?sort=new&page=2",
    "https://www.topcv.vn/tim-viec-lam-tester-tai-ha-noi-kl1?sort=new&page=2",
    "https://www.topcv.vn/tim-viec-lam-data-engineer-tai-ha-noi-kl1?sort=new&page=2",
    "https://www.topcv.vn/tim-viec-lam-business-analyst-it-tai-ha-noi-kl1?sort=new&page=2",
]

# Từ khóa loại trừ các tin phi kỹ thuật / không thuộc ngành IT
NON_IT_TITLE_EXCLUSIONS = (
    "kinh doanh", "sales", "sale ", "telesale", "business development", "b2b",
    "marketing", "digital marketing", "seo ", "content", "copywriter", "social media",
    "livestream", "truyền thông", "biên tập", "giảng viên", "giáo viên", "trợ giảng",
    "tuyển dụng", "nhân sự", "hr ", "kế toán", "hành chính", "chăm sóc khách hàng",
    "cskh", "dựng phim", "video editor", "biên dịch", "phiên dịch", "luật sư",
    "pháp chế", "tư vấn bán hàng", "quản lý cửa hàng", "lái xe", "bảo vệ",
    "thiết kế đồ họa", "graphic design", "2d artist", "3d artist", "media buyer",
    "visual designer", "thumbnail", "nhân viên đào tạo", "phát triển dự án",
    "thợ sửa", "bán hàng", "thu ngân", "kho vận", "xuất nhập khẩu", "bất động sản",
    "customer support", "customer service", "support agent",
    "phay tiện", "tiện cnc", "phay cnc", "lập trình cnc", "máy cnc", "kỹ thuật cnc", "vận hành máy", "cơ khí", "khuôn mẫu",
)

# Từ khóa xác nhận đúng tin kỹ thuật IT / AI / Phần mềm
IT_AI_TITLE_SIGNALS = (
    "ai", "artificial intelligence", "trí tuệ nhân tạo", "machine learning",
    "deep learning", "ml ", "mlops", "llm", "genai", "gen ai", "generative ai",
    "agentic", "nlp", "computer vision", "cv engineer", "ocr", "data scientist",
    "data science", "data engineer", "data analyst", "research engineer", "ai researcher",
    "algorithm", "robotics", "autonomous", "speech", "voice ai", "rag",
    "python", "software engineer", "software developer", "backend", "back-end",
    "frontend", "front-end", "fullstack", "full-stack", "devops", "cloud", "sre",
    "react", "reactjs", "next.js", "vue", "angular", "mobile", "flutter", "react native",
    "ios", "android", "swift", "kotlin", "tester", "qa ", "qc ", "automation test",
    "golang", "node.js", "nodejs", ".net", "java", "php", "c++", "embedded", "nhúng",
    "an toàn thông tin", "security", "pentest", "soc ", "cyber", "system engineer",
    "business analyst", "it ba", "product owner", "scrum master", "lập trình",
    "kỹ sư phần mềm", "developer", "engineer", "brse", "kỹ sư cầu nối", "it pm",
    "project manager", "dba", "database", "firmware", "iot", "network", "erp", "sap",
)

# Từ điển kỹ năng chuẩn hóa cho toàn bộ các mảng CNTT
AI_IT_SKILL_CATALOG: List[str] = [
    "Python", "PyTorch", "TensorFlow", "Keras", "Scikit-learn", "LLM", "Generative AI",
    "RAG", "LangChain", "LlamaIndex", "AI Agent", "Prompt Engineering", "OpenAI API",
    "Hugging Face", "Transformers", "NLP", "Computer Vision", "OpenCV", "OCR", "YOLO",
    "Deep Learning", "Machine Learning", "MLOps", "vLLM", "ONNX", "TensorRT", "CUDA",
    "FastAPI", "Flask", "Django", "SQL", "PostgreSQL", "MySQL", "SQL Server", "Oracle",
    "MongoDB", "Redis", "Elasticsearch", "RabbitMQ", "Milvus", "Qdrant", "pgvector",
    "Vector Database", "Docker", "Kubernetes", "Terraform", "Ansible", "Jenkins",
    "GitLab CI", "GitHub Actions", "Prometheus", "Grafana", "AWS", "GCP", "Azure",
    "Linux", "Nginx", "Git", "CI/CD", "Spark", "Kafka", "Airflow", "dbt", "PowerBI",
    "Tableau", "BigQuery", "Snowflake", "C++", "C#", ".NET Core", "ASP.NET", "Java",
    "Spring Boot", "Go", "PHP", "Laravel", "TypeScript", "JavaScript", "React", "Next.js",
    "Vue.js", "Angular", "Tailwind CSS", "HTML", "CSS", "Node.js", "NestJS", "Express.js",
    "Flutter", "Dart", "React Native", "Swift", "Kotlin", "Android", "iOS",
    "Selenium", "Playwright", "Cypress", "Appium", "JMeter", "Postman", "Automation Testing",
    "Manual Testing", "OWASP", "Pentest", "SIEM", "SOC", "Network Security", "Jira",
    "RESTful API", "GraphQL", "gRPC", "Microservices", "Data Analysis", "Pandas", "NumPy",
]


def is_valid_it_ai_title(title: str) -> bool:
    """Chặn tin phi kỹ thuật (Sales, Marketing, Giảng viên...) và chỉ giữ tin IT/AI."""
    low = f" {title.lower().strip()} "
    if any(bad in low for bad in NON_IT_TITLE_EXCLUSIONS):
        return False
    # Kiểm tra riêng từ 'ai' theo ranh giới từ để không dính nhầm chữ 'tại', 'hai', 'ngoài'
    if re.search(r"(?<![a-zà-ỹ])ai(?![a-zà-ỹ])", low):
        return True
    return any(sig in low for sig in IT_AI_TITLE_SIGNALS if sig != "ai")


def extract_hanoi_location_info(job_location: Any) -> Tuple[bool, str, str]:
    """
    Phân tích trường jobLocation từ JSON-LD.
    Trả về: (is_hanoi, canonical_district, full_address_detail).
    """
    locations = job_location if isinstance(job_location, list) else ([job_location] if job_location else [])
    for loc in locations:
        if not isinstance(loc, dict):
            continue
        addr = loc.get("address") if isinstance(loc.get("address"), dict) else {}
        region = str(addr.get("addressRegion") or "").strip()
        locality = str(addr.get("addressLocality") or "").strip()
        street = str(addr.get("streetAddress") or "").strip()
        combined = " ".join(p for p in [street, locality, region] if p).strip()
        low = combined.lower()

        is_hn = (
            "hà nội" in low
            or "ha noi" in low
            or "hanoi" in low
            or any(d.lower() in low for d in HANOI_30_DISTRICTS_DB)
            or any(a in low for a in HANOI_ALIAS_LOOKUP)
        )
        if is_hn:
            # Ưu tiên tìm quận từ street + locality trước
            district = resolve_canonical_district(f"{street} {locality}")
            if district not in HANOI_30_DISTRICTS_DB:
                district = resolve_canonical_district(combined)
            if district not in HANOI_30_DISTRICTS_DB:
                district = "Cầu Giấy"
            detail = combined if combined else f"Quận {district}, Hà Nội"
            return True, district, detail
    return False, "", ""


def _clean_inline_punctuation(text: str) -> str:
    """Chuẩn hóa khoảng trắng và dấu câu liền mạch trong 1 dòng văn bản."""
    s = re.sub(r"\s+", " ", text or "").strip()
    s = re.sub(r"\s+([,.;:!?\)])", r"\1", s)
    s = re.sub(r"(\()\s+", r"\1", s)
    return s


def html_to_clean_lines(raw_html: str) -> str:
    """
    Chuyển HTML JD thành các dòng sạch chuẩn hiển thị trên UI (`whitespace-pre-line`):
    - Giữ các thẻ inline (strong, span, a, b, i) trên CÙNG MỘT DÒNG (không xé lẻ từ).
    - Mỗi <li> thành đúng 1 dòng bắt đầu bằng '• ' (không bao giờ có dấu '-' đứng cô đơn).
    Lưu ý: duyệt TOÀN BỘ cây DOM (không chỉ h*/p/li). Joboko đặt nội dung JD trong
    `<h3>Tiêu đề</h3><div>dòng 1<br/>dòng 2...</div>` — nếu chỉ lấy h*/p/li sẽ mất hết nội dung.
    """
    if not raw_html:
        return ""
    soup = BeautifulSoup(html.unescape(raw_html), "html.parser")

    for br in soup.find_all("br"):
        br.replace_with("\n")

    block_tags = (
        "h1", "h2", "h3", "h4", "h5", "h6", "p", "div", "section", "article",
        "ul", "ol", "li", "tr", "table", "blockquote", "pre",
    )
    for node in soup.find_all(block_tags):
        if node.name == "li":
            node.insert(0, "\n• ")
        else:
            node.insert_before("\n")
        node.insert_after("\n")

    lines: List[str] = []
    for ln in soup.get_text("").splitlines():
        cleaned = _clean_inline_punctuation(ln)
        if not cleaned:
            continue
        if cleaned.startswith("•"):
            # "• - text" / "•" đứng một mình -> chuẩn hóa
            cleaned = re.sub(r"^•\s*(?:[\-•\*–—\+]\s*)*", "", cleaned)
            if not cleaned:
                continue
            cleaned = f"• {cleaned}"
        elif re.match(r"^[\-\*–—\+]\s*\S", cleaned):
            cleaned = "• " + re.sub(r"^[\-\*–—\+]\s*", "", cleaned)
        lines.append(cleaned)

    return "\n".join(lines)


_SECTION_HEADER_DESC_RE = re.compile(
    r"(?i)^(?:#|\*|\d+[\.\)]|\s)*(mô tả công việc|job description|responsibilities|key responsibilities|what you(?:'ll| will) do)[:\s]*$"
)
_SECTION_HEADER_REQ_RE = re.compile(
    r"(?i)^(?:#|\*|\d+[\.\)]|\s)*(yêu cầu ứng viên|yêu cầu công việc|yêu cầu|requirements?|qualifications?|what you(?:'ll| will)? bring|skills?\s*&\s*qualifications?)[:\s]*$"
)
_SECTION_HEADER_BEN_RE = re.compile(
    r"(?i)^(?:#|\*|\d+[\.\)]|\s)*(quyền lợi được hưởng|quyền lợi|phúc lợi|chế độ đãi ngộ|benefits?|what we offer|perks?)[:\s]*$"
)
# Các mục phụ (Joboko/TopCV) không thuộc 3 mục chính: bỏ qua nội dung để không lẫn vào Quyền lợi/Mô tả
_SECTION_HEADER_SKIP_RE = re.compile(
    r"(?i)^(?:#|\*|\d+[\.\)]|\s)*(thông tin chung|nơi làm việc|địa điểm làm việc|thời gian làm việc|cách thức ứng tuyển|hạn nộp hồ sơ|thông tin liên hệ)[:\s]*$"
)


def normalize_jd_block_text(text: str, strip_leading_header_re: Optional[re.Pattern] = None) -> str:
    """
    Làm sạch văn bản JD đã crawl (xử lý triệt để dấu '-' đứng cô đơn 1 dòng,
    vỡ dòng ở các thẻ inline như 'NeurIPS\\n,\\nICLR', lặp tiêu đề mục, và gộp 'Tiêu đề:\\nNội dung').
    """
    if not text:
        return ""

    raw_lines = [ln.strip() for ln in str(text).replace("\r\n", "\n").splitlines()]
    # Bước 1: Ghép các dòng vỡ kiểu dấu '-' / '•' đứng một mình, hoặc dòng bắt đầu bằng dấu câu ',', '.', ';', ')', 'or '
    merged: List[str] = []
    i = 0
    while i < len(raw_lines):
        cur = raw_lines[i]
        if not cur:
            i += 1
            continue

        # Bỏ tiêu đề mục trùng lặp ngay đầu khối
        if not merged and strip_leading_header_re and strip_leading_header_re.match(cur):
            i += 1
            continue

        # Dấu gạch đầu dòng đứng cô đơn 1 dòng -> ghép với dòng kế tiếp
        if cur in ("-", "•", "*", "–", "—", "+"):
            if i + 1 < len(raw_lines):
                nxt = raw_lines[i + 1].strip()
                if nxt and nxt not in ("-", "•", "*", "–", "—", "+"):
                    nxt_clean = re.sub(r"^[\-•\*–—\+]\s*", "", nxt)
                    merged.append(f"• {nxt_clean}")
                    i += 2
                    continue
            i += 1
            continue

        # Chuẩn hóa đầu dòng '- ' hoặc '* ' thành '• '
        if re.match(r"^[\-\*–—\+]\s+", cur):
            cur = "• " + re.sub(r"^[\-\*–—\+]\s+", "", cur)

        # Nếu dòng hiện tại là mảnh vỡ inline (bắt đầu bằng dấu câu, dòng trước kết thúc bằng '(', hoặc từ nối ngắn)
        if merged and (
            merged[-1].endswith("(")
            or re.match(r"^[,.;:!\)\]]", cur)
            or (
                not cur.startswith("• ")
                and not merged[-1].endswith((".", "!", "?", ";", ":"))
                and not _SECTION_HEADER_REQ_RE.match(cur)
                and not _SECTION_HEADER_BEN_RE.match(cur)
                and len(cur) <= 28
                and (
                    merged[-1].lower().endswith((" as", " of", " with", " and", " or", " in", " for", " to", " như", " và", " với", " tại", " của", ","))
                    or re.match(r"^(?:,|or |and |và |hoặc )", cur.lower())
                )
            )
        ):
            merged[-1] = _clean_inline_punctuation(f"{merged[-1]} {cur}")
            i += 1
            continue

        # Nếu dòng trước là bullet ngắn kết thúc bằng ':' (VD: '• Build AI Agents:') và dòng hiện tại là mô tả đi kèm (không phải bullet mới)
        if (
            merged
            and merged[-1].startswith("• ")
            and merged[-1].endswith(":")
            and len(merged[-1]) <= 80
            and not cur.startswith("• ")
            and not cur.endswith(":")
        ):
            merged[-1] = _clean_inline_punctuation(f"{merged[-1]} {cur}")
            i += 1
            continue

        merged.append(_clean_inline_punctuation(cur))
        i += 1

    # Bước 2: Đảm bảo dòng nguồn tin (nếu có) tách riêng sạch sẽ ở cuối
    clean_out: List[str] = []
    source_line = None
    for ln in merged:
        if ln.startswith("[Nguồn tin tuyển dụng gốc"):
            source_line = ln
        elif ln and (not clean_out or clean_out[-1] != ln):
            clean_out.append(ln)

    result = "\n".join(clean_out).strip()
    if source_line:
        result = f"{result}\n\n{source_line}" if result else source_line
    return result


def clean_and_split_jd_fields(description: str, requirements: str, benefits: str) -> Tuple[str, str, str]:
    """Chuẩn hóa đồng bộ cả 3 trường description, requirements, benefits (tách sạch Quyền lợi nếu bị lẫn vào Yêu cầu)."""
    # Nếu phần Quyền lợi bị lẫn ở cuối requirements -> tách sang benefits
    req_lines = [ln.strip() for ln in (requirements or "").replace("\r\n", "\n").splitlines()]
    pure_req_lines: List[str] = []
    leaked_ben_lines: List[str] = []
    in_ben = False
    for ln in req_lines:
        if _SECTION_HEADER_BEN_RE.match(ln):
            in_ben = True
            continue
        if in_ben:
            leaked_ben_lines.append(ln)
        else:
            pure_req_lines.append(ln)

    req_raw = "\n".join(pure_req_lines)
    ben_raw = benefits or ""
    if leaked_ben_lines and len(ben_raw.strip()) < len("\n".join(leaked_ben_lines).strip()):
        ben_raw = "\n".join(leaked_ben_lines)

    # Làm sạch từng khối & bỏ tiêu đề thừa ở đầu mỗi khối
    desc_clean = normalize_jd_block_text(description, strip_leading_header_re=_SECTION_HEADER_DESC_RE)
    req_clean = normalize_jd_block_text(req_raw, strip_leading_header_re=_SECTION_HEADER_REQ_RE)
    ben_clean = normalize_jd_block_text(ben_raw, strip_leading_header_re=_SECTION_HEADER_BEN_RE)

    # Gỡ trường hợp đầu desc còn dính "Mô tả công việc " trên cùng dòng với nội dung
    desc_clean = re.sub(r"(?i)^(?:•\s*)?mô tả công việc[:\-\s]+", "", desc_clean).strip()
    req_clean = re.sub(r"(?i)^(?:•\s*)?yêu cầu(?: ứng viên| công việc)?[:\-\s]+", "", req_clean).strip()
    ben_clean = re.sub(r"(?i)^(?:•\s*)?quyền lợi(?: được hưởng)?[:\-\s]+", "", ben_clean).strip()

    return desc_clean[:6000], req_clean[:6000], ben_clean[:3000]


def _bulletize_plain_lines(lines: List[str]) -> str:
    """
    Khối JD không có gạch đầu dòng nào (kiểu Joboko: các dòng ngăn bởi <br/>) -> thêm '• ' cho từng ý,
    giữ nguyên các dòng tiêu đề phụ (kết thúc bằng ':' hoặc ngắn, không có dấu kết câu).
    """
    if len(lines) < 2 or any(ln.startswith("• ") for ln in lines):
        return "\n".join(lines).strip()
    out: List[str] = []
    for ln in lines:
        is_sub_header = ln.endswith(":") or (len(ln) <= 45 and not ln.endswith((".", ";", "!", "?", ")")))
        out.append(ln if is_sub_header else f"• {ln}")
    return "\n".join(out).strip()


def split_jd_sections(full_text: str, extra_benefits: str = "") -> Tuple[str, str, str]:
    """Tách văn bản JD tổng hợp thành 3 mục rõ ràng: Mô tả công việc, Yêu cầu ứng viên, Quyền lợi."""
    if not full_text:
        return "", "", normalize_jd_block_text(extra_benefits, _SECTION_HEADER_BEN_RE)

    lines = full_text.splitlines()
    mode = "desc"
    desc_lines: List[str] = []
    req_lines: List[str] = []
    ben_lines: List[str] = []

    for ln in lines:
        stripped = ln.strip()
        if not stripped:
            continue
        if _SECTION_HEADER_DESC_RE.match(stripped):
            mode = "desc"
            continue
        if _SECTION_HEADER_REQ_RE.match(stripped):
            mode = "req"
            continue
        if _SECTION_HEADER_BEN_RE.match(stripped):
            mode = "ben"
            continue
        if _SECTION_HEADER_SKIP_RE.match(stripped):
            mode = "skip"
            continue
        if mode == "desc":
            desc_lines.append(stripped)
        elif mode == "req":
            req_lines.append(stripped)
        elif mode == "ben":
            ben_lines.append(stripped)

    desc_text = _bulletize_plain_lines(desc_lines)
    req_text = _bulletize_plain_lines(req_lines)
    ben_text = _bulletize_plain_lines(ben_lines)

    # jobBenefits (TopCV) thường trùng với mục Quyền lợi trong description -> chỉ dùng khi thiếu
    if extra_benefits and not ben_text:
        ben_text = extra_benefits.strip()

    # Không bịa nội dung: chỉ fallback mô tả khi JD không có tiêu đề mục nào
    if not desc_text and not req_text and not ben_text:
        desc_text = full_text[:2500]

    return clean_and_split_jd_fields(desc_text, req_text, ben_text)


def parse_salary_from_jsonld(base_salary: Any, title: str, full_text: str) -> Tuple[Optional[int], Optional[int], bool]:
    """Chuẩn hóa lương về đơn vị Triệu VND/tháng."""
    def _to_million(val: float, currency: str) -> Optional[int]:
        if val <= 0:
            return None
        if currency.upper() == "USD":
            # Quy đổi USD -> triệu VND (~25,000 VND/USD)
            if val < 100:  # có thể là k USD/tháng
                return int(round(val * 25))
            if val <= 20000:
                return int(round((val * 25000) / 1_000_000))
            return None
        # VND
        if val >= 1_000_000:
            return int(round(val / 1_000_000))
        if 1 <= val <= 300:
            return int(round(val))
        return None

    if isinstance(base_salary, dict):
        currency = str(base_salary.get("currency") or "VND")
        val_obj = base_salary.get("value")
        if isinstance(val_obj, dict):
            min_v = val_obj.get("minValue")
            max_v = val_obj.get("maxValue")
            raw_v = val_obj.get("value")
            if min_v is not None or max_v is not None:
                s_min = _to_million(float(min_v), currency) if min_v is not None else None
                s_max = _to_million(float(max_v), currency) if max_v is not None else None
                if s_min or s_max:
                    return s_min, s_max, False
            if isinstance(raw_v, (int, float)):
                m = _to_million(float(raw_v), currency)
                if m:
                    return m, m, False
            if isinstance(raw_v, str):
                s_min, s_max = parse_salary_text(raw_v)
                if s_min or s_max:
                    return s_min, s_max, False

    # Thử tìm lương trong tiêu đề (VD: "Upto 40M", "20 - 35 triệu", "1500 - 2500 USD")
    s_min, s_max = parse_salary_text(title)
    if s_min or s_max:
        return s_min, s_max, False

    return None, None, True


def parse_salary_text(text: str) -> Tuple[Optional[int], Optional[int]]:
    if not text:
        return None, None
    low = text.lower()
    if any(w in low for w in ("thỏa thuận", "thoả thuận", "competitive", "negotiable")):
        return None, None

    # Dạng USD: 1500 - 3000 USD hoặc upto 2500$
    m_usd = re.search(r"(\d[\d,\.]*)\s*(?:-|–|to|đến)\s*(\d[\d,\.]*)\s*(?:usd|\$)", low)
    if m_usd:
        v1 = float(m_usd.group(1).replace(",", ""))
        v2 = float(m_usd.group(2).replace(",", ""))
        return int(round(v1 * 0.025)), int(round(v2 * 0.025))

    m_usd_up = re.search(r"(?:up\s*to|tới|đến)\s*(\d[\d,\.]*)\s*(?:usd|\$)", low)
    if m_usd_up:
        v = float(m_usd_up.group(1).replace(",", ""))
        mx = int(round(v * 0.025))
        return max(10, int(mx * 0.65)), mx

    # Dạng Triệu / M: 20 - 40 triệu, 25-45M
    m_tr = re.search(r"(\d{1,3})\s*(?:-|–|to|đến)\s*(\d{1,3})\s*(?:triệu|tr|m\b|million)", low)
    if m_tr:
        return int(m_tr.group(1)), int(m_tr.group(2))

    m_up = re.search(r"(?:up\s*to|tới|đến|từ)\s*(\d{1,3})\s*(?:triệu|tr|m\b|million)", low)
    if m_up:
        val = int(m_up.group(1))
        if "từ" in m_up.group(0):
            return val, int(round(val * 1.4))
        return max(8, int(round(val * 0.65))), val

    return None, None


def infer_level_and_yoe(title: str, req_text: str) -> Tuple[str, float]:
    t_low = title.lower()
    r_low = req_text.lower()

    if any(k in t_low for k in ("intern", "thực tập")):
        return "INTERN", 0.0
    if any(k in t_low for k in ("fresher", "mới ra trường")):
        return "FRESHER", 0.0
    if any(k in t_low for k in ("lead", "principal", "architect", "head", "director", "manager", "expert", "trưởng nhóm")):
        level, default_yoe = "LEAD", 5.0
    elif any(k in t_low for k in ("senior", "sr.", "chuyên gia")):
        level, default_yoe = "SENIOR", 3.0
    elif "middle" in t_low or "mid-" in t_low:
        level, default_yoe = "MIDDLE", 2.0
    elif "junior" in t_low or "jr." in t_low:
        level, default_yoe = "JUNIOR", 1.0
    else:
        level, default_yoe = "MIDDLE", 2.0

    # Trích số năm kinh nghiệm từ phần yêu cầu (VD: "tối thiểu 2 năm", "3+ years")
    has_explicit_level_in_title = any(
        k in t_low
        for k in ("intern", "thực tập", "fresher", "junior", "middle", "senior", "lead", "principal", "architect", "director", "head", "manager")
    )
    m_yoe = re.search(r"(?:ít nhất|tối thiểu|từ|at least|minimum)?\s*(\d+(?:\.\d+)?)\s*\+?\s*(?:năm|years?)\s*(?:kinh nghiệm|experience|of experience)?", r_low)
    if m_yoe:
        yoe = float(m_yoe.group(1))
        if 0.0 <= yoe <= 10.0:
            if yoe == 0:
                return ("INTERN" if "intern" in t_low else "FRESHER"), 0.0
            if not has_explicit_level_in_title:
                if yoe >= 4.0:
                    level = "SENIOR"
                elif yoe <= 1.0:
                    level = "JUNIOR"
            return level, yoe

    return level, default_yoe


def infer_work_mode(title: str, full_text: str) -> str:
    low = f"{title} {full_text}".lower()
    if "100% remote" in low or "full remote" in low or "fully remote" in low:
        return "REMOTE"
    # Không dùng 'linh hoạt' đơn lẻ (dễ dính "giờ làm linh hoạt"); 'remote 2 ngày/tháng' cũng không phải hybrid
    # 'hybrid' phải là hình thức làm việc, không phải thuật ngữ kỹ thuật (hybrid search/cloud/app...)
    has_hybrid_mode = re.search(r"\bhybrid\b(?!\s*(?:search|cloud|app|mobile|retrieval|model|rag|/))", low)
    if has_hybrid_mode or ("remote" in low and "onsite" in low):
        return "HYBRID"
    if re.search(r"remote\s*\d\s*(?:ngày|days?)\s*/\s*(?:tuần|week)", low):
        return "HYBRID"
    if "làm việc từ xa" in low and "văn phòng" not in low:
        return "REMOTE"
    return "ONSITE"


def extract_skills_from_jd(title: str, req_text: str, desc_text: str) -> Tuple[List[str], List[str]]:
    """Trích xuất must_have_skills (từ tiêu đề + yêu cầu) và nice_to_have_skills (từ phần còn lại)."""
    primary_blob = f"{title}\n{req_text}"
    full_blob = f"{title}\n{req_text}\n{desc_text}"

    must_have: List[str] = []
    nice_to_have: List[str] = []

    for sk in AI_IT_SKILL_CATALOG:
        if is_tech_in_text(sk, primary_blob):
            must_have.append(sk)
        elif is_tech_in_text(sk, full_blob):
            nice_to_have.append(sk)

    if not must_have:
        t_low = title.lower()
        if any(k in t_low for k in ("security", "an toàn thông tin", "pentest", "soc", "cyber")):
            must_have = ["Linux", "Network Security", "OWASP", "SIEM", "Pentest"]
        elif any(k in t_low for k in ("devops", "sre", "cloud", "infrastructure", "system")):
            must_have = ["Docker", "Kubernetes", "Linux", "CI/CD", "Cloud"]
        elif any(k in t_low for k in ("data engineer", "data analyst", "dữ liệu")):
            must_have = ["Python", "SQL", "ETL", "Big Data", "Spark"]
        elif any(k in t_low for k in ("tester", "qa", "qc", "kiểm thử")):
            must_have = ["Manual Testing", "Automation Testing", "SQL", "Postman", "Jira"]
        elif any(k in t_low for k in ("mobile", "flutter", "ios", "android")):
            must_have = ["Mobile App", "iOS", "Android", "RESTful API", "Git"]
        elif any(k in t_low for k in ("product owner", "business analyst", "ba ", "scrum")):
            must_have = ["Business Analysis", "Agile/Scrum", "SQL", "Jira", "Product Management"]
        elif any(k in t_low for k in ("fullstack", "full-stack", "full stack")):
            must_have = ["TypeScript", "JavaScript", "React", "Node.js", "SQL"]
        elif any(k in t_low for k in ("golang", "nodejs", "backend", "java", ".net", "php")):
            must_have = ["Java", "Node.js", "SQL", "RESTful API", "Microservices"]
        elif any(k in t_low for k in ("frontend", "react", "vue", "angular")):
            must_have = ["TypeScript", "JavaScript", "React", "HTML", "CSS"]
        else:
            must_have = ["Python", "Machine Learning", "AI"]
    # Giới hạn hợp lý để đẹp giao diện & chuẩn XAI
    if len(must_have) > 8:
        nice_to_have = must_have[8:13] + nice_to_have
        must_have = must_have[:8]

    # Lọc trùng nice_to_have
    mh_low = {s.lower() for s in must_have}
    clean_nice: List[str] = []
    for s in nice_to_have:
        if s.lower() not in mh_low and s not in clean_nice:
            clean_nice.append(s)
    return must_have, clean_nice[:6]


def parse_jsonld_job_posting(soup: BeautifulSoup, job_url: str, source_name: str) -> Optional[Dict[str, Any]]:
    """Đọc dữ liệu chuẩn từ script[type='application/ld+json'] có @type == JobPosting."""
    job_ld: Optional[Dict[str, Any]] = None
    for sc in soup.select('script[type="application/ld+json"]'):
        if not sc.string or "JobPosting" not in sc.string:
            continue
        try:
            parsed = json.loads(sc.string)
            if isinstance(parsed, list):
                for item in parsed:
                    if isinstance(item, dict) and item.get("@type") == "JobPosting":
                        job_ld = item
                        break
            elif isinstance(parsed, dict) and parsed.get("@type") == "JobPosting":
                job_ld = parsed
            if job_ld:
                break
        except Exception:
            continue

    if not job_ld:
        return None

    title = html.unescape(str(job_ld.get("title") or "")).strip()
    if not title or not is_valid_it_ai_title(title):
        return None

    is_hn, district, address_detail = extract_hanoi_location_info(job_ld.get("jobLocation"))
    if not is_hn:
        return None

    org = job_ld.get("hiringOrganization") if isinstance(job_ld.get("hiringOrganization"), dict) else {}
    company_name = html.unescape(str(org.get("name") or "")).strip()
    # Loại bỏ tin ẩn danh (không có tên công ty hoặc tên công ty bị gán trùng bằng tiêu đề job)
    if not company_name or company_name.lower() == title.lower():
        return None
    logo_url = str(org.get("logo") or "").strip() or None

    raw_desc_html = str(job_ld.get("description") or "")
    clean_full = html_to_clean_lines(raw_desc_html)
    extra_benefits = html_to_clean_lines(str(job_ld.get("jobBenefits") or ""))
    desc_text, req_text, ben_text = split_jd_sections(clean_full, extra_benefits)

    if len(clean_full) < 80:
        return None

    s_min, s_max, is_negotiable = parse_salary_from_jsonld(job_ld.get("baseSalary"), title, clean_full)
    level, min_yoe = infer_level_and_yoe(title, req_text)
    # Ưu tiên số tháng kinh nghiệm có cấu trúc (TopCV: experienceRequirements.monthsOfExperience)
    exp_req = job_ld.get("experienceRequirements")
    if isinstance(exp_req, dict) and exp_req.get("monthsOfExperience") not in (None, ""):
        try:
            months = float(exp_req["monthsOfExperience"])
            if 0 <= months <= 240:
                min_yoe = round(months / 12.0, 1)
        except (TypeError, ValueError):
            pass
    work_mode = infer_work_mode(title, clean_full)
    must_have, nice_to_have = extract_skills_from_jd(title, req_text, desc_text)

    target_hires = 1
    try:
        openings = int(job_ld.get("totalJobOpenings") or 0)
        if 1 <= openings <= 500:
            target_hires = openings
    except (TypeError, ValueError):
        pass

    emp_raw = job_ld.get("employmentType")
    emp_list = [str(e).upper() for e in (emp_raw if isinstance(emp_raw, list) else [emp_raw]) if e]
    employment_type = {
        "PART_TIME": "Bán thời gian",
        "INTERN": "Thực tập",
        "CONTRACTOR": "Hợp đồng",
        "TEMPORARY": "Thời vụ",
    }.get(emp_list[0], "Toàn thời gian") if emp_list else "Toàn thời gian"

    return {
        "source": source_name,
        "job_url": job_url,
        "title": title,
        "company_name": company_name,
        "logo_url": logo_url,
        "district_hanoi": district,
        "work_address_detail": address_detail,
        "level": level,
        "work_mode": work_mode,
        "salary_min": s_min,
        "salary_max": s_max,
        "is_salary_negotiable": is_negotiable,
        "min_experience_years": min_yoe,
        "must_have_skills": must_have,
        "nice_to_have_skills": nice_to_have,
        "description": desc_text,
        "requirements": req_text,
        "benefits": ben_text,
        "target_hires": target_hires,
        "employment_type": employment_type,
        "deadline": FIXED_DEADLINE_STR,
    }


def _normalize_company_base(company_name: str) -> str:
    """Chuẩn hóa tên công ty để bắt trùng chéo TopCV <-> Joboko (bỏ chú thích trong ngoặc, viết hoa/thường)."""
    s = re.sub(r"\([^)]*\)", " ", (company_name or "").lower())
    s = re.sub(r"[^a-z0-9à-ỹ\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _normalize_dedup_key(company_name: str, title: str) -> Tuple[str, str]:
    c_norm = _normalize_company_base(company_name)
    t_norm = re.sub(r"\s+", " ", (title or "").strip().lower())
    return c_norm, t_norm


async def load_existing_db_keys() -> Tuple[set, set]:
    """Đọc toàn bộ (company_base, lower(title)) và job_url đã có trong DB để tránh crawl trùng lặp."""
    existing_pairs = set()
    existing_urls = set()
    try:
        async with AsyncSessionLocal() as session:
            rows = (
                await session.execute(
                    select(Company.name, Job.title, Job.description).join(Company, Job.company_id == Company.id)
                )
            ).all()
            for comp_name, job_title, desc in rows:
                if comp_name and job_title:
                    existing_pairs.add(_normalize_dedup_key(comp_name, job_title))
                if desc:
                    for m in re.findall(r"https?://[^\s\]]+", desc):
                        existing_urls.add(m.strip().rstrip(".,)"))
    except Exception as e:
        print(f"  [WARN] Không thể đọc danh sách job cũ từ DB: {e}")
    return existing_pairs, existing_urls


async def collect_candidate_urls(
    client: httpx.AsyncClient,
    mode: str = "ai",
    per_source_limit: int = 8,
    existing_urls: Optional[set] = None,
) -> List[Tuple[str, str]]:
    """Thu thập danh sách (source, detail_url) trải đều từ các mảng trên TopCV và Joboko (bỏ qua URL đã có trong DB)."""
    if mode == "bulk-round2":
        topcv_urls = BULK_ROUND2_TOPCV_URLS
        joboko_urls = BULK_ROUND2_JOBOKO_URLS
    elif mode == "bulk-latest":
        topcv_urls = BULK_LATEST_TOPCV_URLS
        joboko_urls = BULK_LATEST_JOBOKO_URLS
    elif mode == "latest":
        topcv_urls = LATEST_IT_TOPCV_URLS
        joboko_urls = LATEST_IT_JOBOKO_URLS
    elif mode == "expand-it":
        topcv_urls = EXPAND_IT_TOPCV_URLS
        joboko_urls = EXPAND_IT_JOBOKO_URLS
    elif mode == "diverse-it":
        topcv_urls = DIVERSE_IT_TOPCV_URLS
        joboko_urls = DIVERSE_IT_JOBOKO_URLS
    else:
        topcv_urls = TOPCV_SEARCH_URLS
        joboko_urls = JOBOKO_SEARCH_URLS

    buckets: List[List[Tuple[str, str]]] = []
    seen_urls = set(existing_urls or set())

    # 1. Thu thập từ TopCV (chia theo từng mảng để trộn đều)
    for list_url in topcv_urls:
        bucket: List[Tuple[str, str]] = []
        try:
            r = await client.get(list_url)
            if r.status_code == 429:
                print(f"  [WARN] TopCV {list_url} -> status 429 (tạm nghỉ 5s)")
                await asyncio.sleep(5.0)
                continue
            if r.status_code != 200:
                print(f"  [WARN] TopCV {list_url} -> status {r.status_code}")
                continue
            soup = BeautifulSoup(r.text, "html.parser")
            for a in soup.select("a[href*='/viec-lam/']"):
                href = str(a.get("href") or "").split("?")[0].strip()
                title = a.get_text(" ", strip=True)
                if (
                    href.startswith("https://www.topcv.vn/viec-lam/")
                    and href.endswith(".html")
                    and href not in seen_urls
                    and len(title) >= 6
                    and is_valid_it_ai_title(title)
                ):
                    seen_urls.add(href)
                    bucket.append(("TOPCV", href))
                    if mode in ("diverse-it", "expand-it", "latest", "bulk-latest", "bulk-round2") and len(bucket) >= per_source_limit:
                        break
            if bucket:
                buckets.append(bucket)
            await asyncio.sleep(1.1 if mode == "bulk-round2" else (0.2 if mode == "bulk-latest" else 0.35))
        except Exception as e:
            print(f"  [WARN] Lỗi TopCV list {list_url}: {e}")

    # 2. Thu thập từ Joboko
    for list_url in joboko_urls:
        bucket = []
        try:
            r = await client.get(list_url)
            if r.status_code != 200:
                print(f"  [WARN] Joboko {list_url} -> status {r.status_code}")
                continue
            soup = BeautifulSoup(r.text, "html.parser")
            for a in soup.select("a[href*='-xvi']"):
                raw_href = str(a.get("href") or "").split("?")[0].strip()
                title = a.get_text(" ", strip=True)
                if not raw_href or len(title) < 6 or not is_valid_it_ai_title(title):
                    continue
                slug_low = raw_href.lower()
                if ("ho-chi-minh" in slug_low or "da-nang" in slug_low) and "ha-noi" not in slug_low:
                    continue
                full_url = raw_href if raw_href.startswith("http") else f"https://vn.joboko.com{raw_href}"
                if full_url not in seen_urls:
                    seen_urls.add(full_url)
                    bucket.append(("JOBOKO", full_url))
                    if mode in ("diverse-it", "expand-it", "latest", "bulk-latest", "bulk-round2") and len(bucket) >= per_source_limit:
                        break
            if bucket:
                buckets.append(bucket)
            await asyncio.sleep(0.25 if mode in ("bulk-latest", "bulk-round2") else 0.35)
        except Exception as e:
            print(f"  [WARN] Lỗi Joboko list {list_url}: {e}")

    # Trộn vòng tròn (round-robin) giữa các mảng để kết quả crawl đa dạng đều khắp các lĩnh vực IT
    interleaved: List[Tuple[str, str]] = []
    max_len = max((len(b) for b in buckets), default=0)
    for i in range(max_len):
        for b in buckets:
            if i < len(b):
                interleaved.append(b[i])

    return interleaved


async def crawl_ai_hanoi_jobs(target_limit: int = 35, mode: str = "ai") -> List[Dict[str, Any]]:
    """Crawl chi tiết từng tin tuyển dụng IT Hà Nội MỚI (tự bỏ qua toàn bộ job đã tồn tại trong DB)."""
    existing_pairs, existing_urls = await load_existing_db_keys()
    print(f"📚 Đã nạp {len(existing_pairs)} job & {len(existing_urls)} URL cũ từ DB để chống trùng 100%.")

    results: List[Dict[str, Any]] = []
    seen_title_company = set(existing_pairs)

    per_limit = 35 if mode in ("bulk-latest", "bulk-round2") else 6
    async with httpx.AsyncClient(timeout=18, follow_redirects=True, headers=HTTP_HEADERS) as client:
        candidate_urls = await collect_candidate_urls(
            client, mode=mode, per_source_limit=per_limit, existing_urls=existing_urls
        )
        print(f"🔎 Tìm thấy {len(candidate_urls)} đường dẫn tin IT MỚI tiềm năng (mode={mode}).")

        batch_size = 3 if mode == "bulk-round2" else (5 if mode == "bulk-latest" else 1)
        for start in range(0, len(candidate_urls), batch_size):
            if len(results) >= target_limit:
                break
            batch = candidate_urls[start : start + batch_size]

            async def _fetch_one(item_pair: Tuple[str, str]) -> Optional[Dict[str, Any]]:
                src, u = item_pair
                try:
                    resp = await client.get(u)
                    if resp.status_code != 200:
                        return None
                    sp = BeautifulSoup(resp.text, "html.parser")
                    return parse_jsonld_job_posting(sp, u, src)
                except Exception as exc:
                    print(f"  [SKIP] {u}: {exc}")
                    return None

            parsed_batch = await asyncio.gather(*(_fetch_one(pair) for pair in batch))
            for parsed in parsed_batch:
                if len(results) >= target_limit:
                    break
                if not parsed:
                    continue
                dedup_key = _normalize_dedup_key(parsed["company_name"], parsed["title"])
                if dedup_key in seen_title_company:
                    continue
                seen_title_company.add(dedup_key)
                results.append(parsed)
                print(
                    f"  [{len(results):03d}/{target_limit}] [{parsed['source']}] {parsed['title']} "
                    f"| {parsed['company_name']} | {parsed['district_hanoi']} "
                    f"| {parsed['level']} | Skills: {', '.join(parsed['must_have_skills'][:4])}"
                )
            await asyncio.sleep(0.35)

    return results


async def get_or_create_default_hr_user(session) -> User:
    """Đảm bảo tài khoản hrviettel@gmail.com (role RECRUITER) tồn tại trong bảng users."""
    user = await session.scalar(select(User).where(func.lower(User.email) == DEFAULT_HR_EMAIL.lower()))
    if user:
        print(f"👤 Sử dụng tài khoản HR sẵn có: {user.email} (id={user.id}, role={user.role})")
        return user

    user = User(
        id=uuid.uuid4(),
        email=DEFAULT_HR_EMAIL,
        password_hash=hash_password(DEFAULT_HR_PASSWORD),
        full_name="HR Viettel",
        role="RECRUITER",
        phone="0988000111",
        district_hanoi="Cầu Giấy",
        is_active=True,
    )
    session.add(user)
    await session.flush()
    print(f"✨ Đã tạo mới tài khoản HR: {user.email} (id={user.id}, role=RECRUITER)")
    return user


async def build_job_db_fields(item: Dict[str, Any], title: str, comp_name: str) -> Dict[str, Any]:
    """Dựng các cột Job (nội dung JD sạch + metadata + embedding) từ 1 item đã crawl. Dùng chung cho insert/update/repair."""
    desc_clean, req_clean, ben_clean = clean_and_split_jd_fields(
        item.get("description", ""),
        item.get("requirements", ""),
        item.get("benefits", ""),
    )
    full_desc = desc_clean
    if item.get("job_url") and "[Nguồn tin tuyển dụng gốc" not in full_desc:
        full_desc = f"{full_desc}\n\n[Nguồn tin tuyển dụng gốc - {item.get('source', 'TOPCV')}]: {item['job_url']}"

    level = "LEAD" if "director" in title.lower() else item["level"]
    embs = await compute_job_embeddings(
        title=title,
        level=level,
        category="IT - Phần mềm",
        must_have_skills=item["must_have_skills"],
        nice_to_have_skills=item["nice_to_have_skills"],
        description=desc_clean,
        requirements=req_clean,
        company_name=comp_name,
    )
    return dict(
        level=level,
        work_mode=item["work_mode"],
        district_hanoi=item["district_hanoi"],
        salary_min=item["salary_min"],
        salary_max=item["salary_max"],
        is_salary_negotiable=item["is_salary_negotiable"],
        min_experience_years=float(item["min_experience_years"]),
        must_have_skills=item["must_have_skills"],
        nice_to_have_skills=item["nice_to_have_skills"],
        description=full_desc,
        requirements=req_clean,
        benefits=ben_clean,
        work_address_detail=item["work_address_detail"],
        target_hires=int(item.get("target_hires") or 1),
        employment_type=item.get("employment_type") or "Toàn thời gian",
        deadline=FIXED_DEADLINE_STR,
        deadline_at=FIXED_DEADLINE_AT,
        jd_skills_embedding=embs.get("jd_skills_embedding"),
        jd_projects_embedding=embs.get("jd_projects_embedding"),
        jd_domain_embedding=embs.get("jd_domain_embedding"),
    )


async def save_jobs_to_db(jobs_data: List[Dict[str, Any]], update_existing: bool = False) -> Dict[str, int]:
    """Lưu hoặc cập nhật danh sách job vào PostgreSQL với format chuẩn đẹp, gán công ty mới cho hrviettel@gmail.com."""
    stats = {"inserted": 0, "updated": 0, "skipped_exists": 0, "skipped_non_it": 0, "companies_created": 0}

    async with AsyncSessionLocal() as session:
        hr_user = await get_or_create_default_hr_user(session)

        for item in jobs_data:
            title = str(item.get("title") or "").strip()
            if not title or not is_valid_it_ai_title(title):
                stats["skipped_non_it"] += 1
                continue

            comp_name = item["company_name"].strip()
            comp_obj = await session.scalar(
                select(Company).where(func.lower(Company.name) == comp_name.lower()).limit(1)
            )
            if not comp_obj:
                comp_type = (
                    "PRODUCT"
                    if any(w in comp_name.lower() for w in ("viettel", "fpt", "vnpt", "vin", "bank", "pay", "ai", "tech", "one mount", "momo", "vng", "misa", "kiotviet"))
                    else "OUTSOURCING"
                )
                comp_obj = Company(
                    id=uuid.uuid4(),
                    recruiter_id=hr_user.id,
                    name=comp_name,
                    company_type=comp_type,
                    size_range="100-500",
                    district_hanoi=item["district_hanoi"],
                    address_detail=item["work_address_detail"],
                    tech_stack=item["must_have_skills"][:6],
                    description=f"Doanh nghiệp công nghệ tuyển dụng nhân lực AI/CNTT tại {item['district_hanoi']}, Hà Nội.",
                    logo_url=item.get("logo_url"),
                    tax_code=f"01{uuid.uuid4().int % 100000000:08d}",
                    is_verified=True,
                )
                session.add(comp_obj)
                await session.flush()
                stats["companies_created"] += 1

            exists_job = await session.scalar(
                select(Job).where(
                    Job.company_id == comp_obj.id,
                    func.lower(Job.title) == title.lower(),
                ).limit(1)
            )
            if exists_job and not update_existing:
                stats["skipped_exists"] += 1
                continue

            job_fields = await build_job_db_fields(item, title, comp_name)

            if exists_job:
                for key, val in job_fields.items():
                    setattr(exists_job, key, val)
                stats["updated"] += 1
                continue

            new_job = Job(
                id=uuid.uuid4(),
                company_id=comp_obj.id,
                title=title,
                education_level="Đại học",
                category="IT - Phần mềm",
                status="PUBLISHED",
                **job_fields,
            )
            session.add(new_job)
            await session.flush()
            stats["inserted"] += 1

        await session.commit()

    return stats


_SOURCE_LINE_RE = re.compile(r"\[Nguồn tin tuyển dụng gốc - (\w+)\]:\s*(https?://\S+)")


def _looks_broken(description: str, requirements: str) -> bool:
    """Job cũ bị lỗi parse: thiếu Yêu cầu hoặc Mô tả chỉ toàn tiêu đề mục (lỗi Joboko <h3>+<div>)."""
    body = _SOURCE_LINE_RE.sub("", description or "").strip()
    if len((requirements or "").strip()) < 40 or len(body) < 80:
        return True
    head_lines = [ln.strip().lower() for ln in body.splitlines()[:3]]
    return any(ln in ("yêu cầu", "quyền lợi", "thông tin chung", "nơi làm việc") for ln in head_lines)


async def repair_existing_jobs(limit: int = 0, save: bool = False, only_broken: bool = False) -> Dict[str, int]:
    """
    Crawl lại các job ĐÃ có trong DB theo URL nguồn ghi ở cuối description, parse bằng logic mới
    và cập nhật đúng từng job theo id (giữ nguyên title/company/status).
    """
    stats = {"candidates": 0, "parsed": 0, "updated": 0, "unparsed": 0, "http_error": 0}
    async with AsyncSessionLocal() as session:
        rows = (
            await session.execute(
                select(Job.id, Job.title, Job.description, Job.requirements, Company.name)
                .join(Company, Job.company_id == Company.id)
                .where(Job.description.contains("[Nguồn tin tuyển dụng gốc"))
                .order_by(Job.created_at.desc())
            )
        ).all()

    targets: List[Tuple[Any, str, str, str, str]] = []
    for job_id, title, desc, req, comp_name in rows:
        m = _SOURCE_LINE_RE.search(desc or "")
        if not m:
            continue
        if only_broken and not _looks_broken(desc, req):
            continue
        targets.append((job_id, title, comp_name, m.group(1).upper(), m.group(2).rstrip(".,)")))
    if limit > 0:
        targets = targets[:limit]
    stats["candidates"] = len(targets)
    print(f"🔧 Sẽ crawl lại {len(targets)} job cũ (only_broken={only_broken}, save={save}).")

    previews: List[Dict[str, Any]] = []
    async with httpx.AsyncClient(timeout=18, follow_redirects=True, headers=HTTP_HEADERS) as client:
        async with AsyncSessionLocal() as session:
            for idx, (job_id, title, comp_name, src, url) in enumerate(targets, 1):
                resp = None
                for attempt in range(3):
                    try:
                        resp = await client.get(url)
                    except Exception as exc:
                        print(f"  [ERR] {url}: {exc}")
                        resp = None
                    if resp is not None and resp.status_code == 429:
                        await asyncio.sleep(8.0 * (attempt + 1))
                        continue
                    break
                if resp is None or resp.status_code != 200:
                    stats["http_error"] += 1
                    print(f"  [{idx:03d}] HTTP {getattr(resp, 'status_code', 'ERR')} -> giữ nguyên: {title}")
                    continue

                parsed = parse_jsonld_job_posting(BeautifulSoup(resp.text, "html.parser"), url, src)
                if not parsed:
                    stats["unparsed"] += 1
                    print(f"  [{idx:03d}] Không parse được (tin hết hạn/ẩn danh/ngoài HN) -> giữ nguyên: {title}")
                    continue
                stats["parsed"] += 1
                previews.append({"job_id": str(job_id), **parsed})
                print(
                    f"  [{idx:03d}] [{src}] {title} | {parsed['level']} | {parsed['work_mode']} "
                    f"| req={len(parsed['requirements'])} ký tự | Skills: {', '.join(parsed['must_have_skills'][:5])}"
                )

                if save:
                    job = await session.get(Job, job_id)
                    if job is None:
                        continue
                    fields = await build_job_db_fields(parsed, str(job.title), comp_name)
                    for key, val in fields.items():
                        setattr(job, key, val)
                    stats["updated"] += 1
                    if stats["updated"] % 20 == 0:
                        await session.commit()

                await asyncio.sleep(1.2 if src == "TOPCV" else 0.5)

            if save:
                await session.commit()

    preview_path = os.path.join(PROJECT_ROOT, "docs", "preview_repair_existing_jobs.json")
    os.makedirs(os.path.dirname(preview_path), exist_ok=True)
    with open(preview_path, "w", encoding="utf-8") as f:
        json.dump(previews, f, ensure_ascii=False, indent=2, default=str)
    print(f"💾 Đã xuất bản xem trước tại: {preview_path}")
    return stats


def _is_fallback_embedding(vec: Optional[List[float]]) -> bool:
    """Vector fallback (n-gram hash khi Gemini lỗi/hết quota) rất thưa; Gemini embedding là dense."""
    if not vec:
        return True
    return sum(1 for x in vec if x == 0.0) > len(vec) * 0.3


async def reembed_fallback_jobs() -> Dict[str, int]:
    """Tính lại embedding cho các job đang dùng vector fallback (chạy lại khi quota Gemini đã reset)."""
    stats = {"candidates": 0, "fixed": 0, "still_fallback": 0}
    async with AsyncSessionLocal() as session:
        rows = (
            await session.execute(select(Job, Company.name).join(Company, Job.company_id == Company.id))
        ).all()
        for job, comp_name in rows:
            if not any(
                _is_fallback_embedding(v)
                for v in (job.jd_skills_embedding, job.jd_projects_embedding, job.jd_domain_embedding)
            ):
                continue
            stats["candidates"] += 1
            embs = await compute_job_embeddings(
                title=job.title,
                level=job.level,
                category=job.category,
                must_have_skills=job.must_have_skills or [],
                nice_to_have_skills=job.nice_to_have_skills or [],
                description=_SOURCE_LINE_RE.sub("", job.description or "").strip(),
                requirements=job.requirements or "",
                company_name=comp_name,
            )
            if any(_is_fallback_embedding(embs.get(k)) for k in ("jd_skills_embedding", "jd_projects_embedding", "jd_domain_embedding")):
                stats["still_fallback"] += 1
                print(f"  [SKIP] Gemini vẫn chưa sẵn sàng (giữ nguyên): {job.title}")
                continue
            job.jd_skills_embedding = embs["jd_skills_embedding"]
            job.jd_projects_embedding = embs["jd_projects_embedding"]
            job.jd_domain_embedding = embs["jd_domain_embedding"]
            stats["fixed"] += 1
        await session.commit()
    return stats


async def main():
    parser = argparse.ArgumentParser(description="Crawl or import AI/IT Hanoi jobs from TopCV & Joboko")
    parser.add_argument("--limit", type=int, default=None, help="Số lượng job tối đa cần crawl (mặc định 35; với --repair-existing mặc định: tất cả)")
    parser.add_argument("--mode", choices=["ai", "diverse-it", "expand-it", "latest", "bulk-latest", "bulk-round2"], default="ai", help="Chế độ crawl")
    parser.add_argument("--from-json", type=str, default="", help="Đọc danh sách job từ file JSON có sẵn và chuẩn hóa format")
    parser.add_argument("--save", action="store_true", help="Lưu/cập nhật trực tiếp vào PostgreSQL + pgvector")
    parser.add_argument("--update-existing", action="store_true", help="Cập nhật lại format cho job đã tồn tại trong DB")
    parser.add_argument("--repair-existing", action="store_true", help="Crawl lại job cũ trong DB theo URL nguồn và sửa dữ liệu (kèm --save để ghi)")
    parser.add_argument("--only-broken", action="store_true", help="Dùng với --repair-existing: chỉ sửa job thiếu Yêu cầu/Mô tả lỗi")
    parser.add_argument("--reembed-fallback", action="store_true", help="Tính lại embedding Gemini cho job đang dùng vector fallback")
    args = parser.parse_args()

    if args.reembed_fallback:
        print(f"🧠 RE-EMBED: {await reembed_fallback_jobs()}")
        return

    if args.repair_existing:
        stats = await repair_existing_jobs(limit=args.limit or 0, save=args.save, only_broken=args.only_broken)
        print(f"🎉 REPAIR: {stats}")
        return

    print("=" * 80)
    print(f"🚀 XỬ LÝ VIỆC LÀM CNTT HÀ NỘI (mode={args.mode}) | Hạn nộp: {FIXED_DEADLINE_STR}")
    print("=" * 80)

    if args.from_json:
        with open(args.from_json, "r", encoding="utf-8") as f:
            raw_jobs = json.load(f)
        jobs_data = []
        for item in raw_jobs:
            if not is_valid_it_ai_title(str(item.get("title") or "")):
                continue
            d, r, b = clean_and_split_jd_fields(
                item.get("description", ""),
                item.get("requirements", ""),
                item.get("benefits", ""),
            )
            cleaned_item = dict(item)
            cleaned_item["description"] = d
            cleaned_item["requirements"] = r
            cleaned_item["benefits"] = b
            cleaned_item["deadline"] = FIXED_DEADLINE_STR
            if "director" in str(cleaned_item.get("title", "")).lower():
                cleaned_item["level"] = "LEAD"
            jobs_data.append(cleaned_item)
        with open(args.from_json, "w", encoding="utf-8") as f:
            json.dump(jobs_data, f, ensure_ascii=False, indent=2)
        print(f"✅ Đã chuẩn hóa format sạch cho {len(jobs_data)} job IT Hà Nội trong {args.from_json}.")
    else:
        jobs_data = await crawl_ai_hanoi_jobs(target_limit=args.limit or 35, mode=args.mode)
        print(f"\n✅ Đã thu thập và lọc chuẩn {len(jobs_data)} job IT MỚI tại Hà Nội.")
        if args.mode == "bulk-round2":
            preview_filename = "preview_crawled_bulk_round2_it_hanoi_jobs.json"
        elif args.mode == "bulk-latest":
            preview_filename = "preview_crawled_bulk_latest_it_hanoi_jobs.json"
        elif args.mode == "latest":
            preview_filename = "preview_crawled_latest_it_hanoi_jobs.json"
        elif args.mode == "expand-it":
            preview_filename = "preview_crawled_expand_it_hanoi_jobs.json"
        elif args.mode == "diverse-it":
            preview_filename = "preview_crawled_diverse_it_hanoi_jobs.json"
        else:
            preview_filename = "preview_crawled_ai_hanoi_jobs.json"
        preview_path = os.path.join(PROJECT_ROOT, "docs", preview_filename)
        os.makedirs(os.path.dirname(preview_path), exist_ok=True)
        with open(preview_path, "w", encoding="utf-8") as f:
            json.dump(jobs_data, f, ensure_ascii=False, indent=2)
        print(f"💾 Đã xuất bản xem trước tại: {preview_path}")

    if args.save and jobs_data:
        print("\n📥 Đang nạp/cập nhật dữ liệu vào PostgreSQL...")
        stats = await save_jobs_to_db(jobs_data, update_existing=args.update_existing)
        print(
            f"🎉 HOÀN TẤT DB: Thêm mới {stats['inserted']} | Cập nhật format {stats['updated']} | "
            f"Tạo mới {stats['companies_created']} công ty | Bỏ qua trùng: {stats['skipped_exists']} | "
            f"Loại phi IT: {stats['skipped_non_it']}."
        )


if __name__ == "__main__":
    asyncio.run(main())
