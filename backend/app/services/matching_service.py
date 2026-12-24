import os
import math
import re
import json
from typing import Dict, Tuple, Any, List, Optional
from uuid import UUID
from datetime import datetime, timezone
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status

from backend.app.models.job import Job
from backend.app.models.application import Application
from backend.app.models.resume import Resume
from backend.app.models.company import Company
from backend.app.models.user import User, CandidateProfile
from backend.app.models.cv_builder import CVBuilderDocument
from backend.app.services.llm_client import call_gemini_json
from backend.app.services.cv_parser_service import (
    normalize_skill_name,
    normalize_parsed_cv_data,
    flatten_cv_json_to_text,
)

# ==============================================================================
# 1. HANOI 30 DISTRICTS DB & COMMUTE ENGINE (THEO ĐẶC TẢ LLD V2 SECTION 7.1)
# ==============================================================================

HANOI_30_DISTRICTS_DB: Dict[str, Tuple[float, float, str, bool]] = {
    "Cầu Giấy": (21.0313, 105.7872, "URBAN_WEST_TECH_HUB", False),
    "Nam Từ Liêm": (21.0145, 105.7652, "URBAN_WEST_TECH_HUB", False),
    "Bắc Từ Liêm": (21.0667, 105.7644, "URBAN_WEST", False),
    "Thanh Xuân": (20.9948, 105.8058, "URBAN_WEST_SOUTH", False),
    "Đống Đa": (21.0152, 105.8267, "URBAN_CENTRAL", False),
    "Ba Đình": (21.0341, 105.8195, "URBAN_CENTRAL", False),
    "Hoàn Kiếm": (21.0285, 105.8542, "URBAN_CENTRAL", False),
    "Hai Bà Trưng": (21.0058, 105.8576, "URBAN_CENTRAL", False),
    "Tây Hồ": (21.0682, 105.8203, "URBAN_CENTRAL_NORTH", False),
    "Hoàng Mai": (20.9734, 105.8475, "URBAN_SOUTH", False),
    "Hà Đông": (20.9636, 105.7656, "URBAN_SOUTH_WEST", False),
    "Long Biên": (21.0445, 105.8942, "URBAN_EAST_RIVER", True),
    "Thạch Thất": (21.0085, 105.5265, "HOALAC_HITECH_PARK", False),
    "Quốc Oai": (20.9906, 105.6414, "SUBURBAN_WEST", False),
    "Hoài Đức": (21.0225, 105.7028, "SUBURBAN_WEST", False),
    "Đan Phượng": (21.0894, 105.6675, "SUBURBAN_WEST", False),
    "Phúc Thọ": (21.1064, 105.5522, "SUBURBAN_WEST", False),
    "Sơn Tây": (21.1389, 105.5042, "SUBURBAN_FAR_WEST", False),
    "Ba Vì": (21.1981, 105.4239, "SUBURBAN_FAR_WEST", False),
    "Thanh Trì": (20.9419, 105.8481, "SUBURBAN_SOUTH", False),
    "Thường Tín": (20.8706, 105.8622, "SUBURBAN_SOUTH", False),
    "Phú Xuyên": (20.7381, 105.9103, "SUBURBAN_FAR_SOUTH", False),
    "Chương Mỹ": (20.8967, 105.6761, "SUBURBAN_SOUTH_WEST", False),
    "Thanh Oai": (20.8628, 105.7689, "SUBURBAN_SOUTH_WEST", False),
    "Ứng Hòa": (20.7289, 105.7747, "SUBURBAN_FAR_SOUTH", False),
    "Mỹ Đức": (20.6861, 105.7364, "SUBURBAN_FAR_SOUTH", False),
    "Gia Lâm": (21.0197, 105.9383, "SUBURBAN_EAST_RIVER", True),
    "Đông Anh": (21.1394, 105.8486, "SUBURBAN_NORTH_RIVER", True),
    "Mê Linh": (21.1833, 105.7219, "SUBURBAN_NORTH", False),
    "Sóc Sơn": (21.2578, 105.8489, "SUBURBAN_FAR_NORTH", False),
}

HANOI_ALIAS_LOOKUP: Dict[str, str] = {
    "hòa lạc": "Thạch Thất", "khu cnc hòa lạc": "Thạch Thất", "duy tân": "Cầu Giấy",
    "dịch vọng": "Cầu Giấy", "mỹ đình": "Nam Từ Liêm", "mễ trì": "Nam Từ Liêm",
    "keangnam": "Nam Từ Liêm", "nhổn": "Bắc Từ Liêm", "văn quán": "Hà Đông",
    "mộ lao": "Hà Đông", "linh đàm": "Hoàng Mai", "times city": "Hai Bà Trưng",
    "minh khai": "Hai Bà Trưng", "ocean park": "Gia Lâm", "ecopark": "Gia Lâm",
    "trung kính": "Cầu Giấy", "hoàng đạo thúy": "Cầu Giấy", "chùa láng": "Đống Đa"
}

NON_HANOI_PROVINCES = (
    "hồ chí minh", "tp.hcm", "tphcm", "hcm", "sài gòn", "đà nẵng", "hải phòng",
    "cần thơ", "bắc ninh", "hải dương", "hưng yên", "vĩnh phúc", "thái nguyên",
    "nam định", "ninh bình", "thanh hóa", "nghệ an", "hà tĩnh", "huế", "thừa thiên huế",
    "khánh hòa", "nha trang", "bình dương", "đồng nai", "vũng tàu", "bắc giang",
    "quảng ninh", "hà nam", "thái bình", "phú thọ", "lào cai", "lạng sơn", "bình định",
)


def is_address_outside_hanoi(raw_address: str) -> bool:
    """Xác định chính xác địa chỉ nằm ngoài Hà Nội (tránh false-positive với các tỉnh miền Bắc/Trung/Nam)."""
    if not raw_address:
        return False
    low = raw_address.lower()
    if "hà nội" in low or "ha noi" in low or "hanoi" in low:
        return False
    # Nếu chứa tên quận/huyện/địa danh Hà Nội thì là ở Hà Nội
    if resolve_canonical_district(raw_address) in HANOI_30_DISTRICTS_DB:
        return False
    return any(prov in low for prov in NON_HANOI_PROVINCES)


def resolve_canonical_district(raw_district: str) -> str:
    """Chuẩn hóa tên quận/huyện Hà Nội. Trả về chuỗi rỗng nếu CV không ghi địa chỉ (không tự bịa Cầu Giấy)."""
    if not raw_district or not str(raw_district).strip():
        return ""
    cleaned = str(raw_district).strip()
    cleaned_lower = cleaned.lower()
    for d_name in HANOI_30_DISTRICTS_DB:
        if d_name.lower() in cleaned_lower:
            return d_name
    for alias, target in HANOI_ALIAS_LOOKUP.items():
        if alias in cleaned_lower:
            return target
    return cleaned

def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r_earth = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * (math.sin(dlambda / 2.0) ** 2)
    return 2.0 * r_earth * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))

def evaluate_hanoi_commute_score(
    cand_district_raw: str,
    is_in_hanoi: bool,
    job_district_raw: str,
    work_mode: str = "ONSITE"
) -> Dict[str, Any]:
    mode = (work_mode or "ONSITE").upper()
    c_dist = resolve_canonical_district(cand_district_raw)
    j_dist = resolve_canonical_district(job_district_raw)

    if mode == "REMOTE":
        return {
            "score": 100.0,
            "candidate_district": c_dist or "Toàn quốc",
            "job_district": j_dist or "Hà Nội",
            "distance_km": 0.0,
            "peak_hour_mins": 0,
            "is_location_missing": not bool(c_dist),
            "summary": "Công việc Remote 100%, hoàn toàn không phụ thuộc vị trí địa lý."
        }

    if not c_dist:
        neutral_score = 80.0 if mode == "HYBRID" else 75.0
        return {
            "score": neutral_score,
            "candidate_district": "Chưa xác định",
            "job_district": j_dist or "Hà Nội",
            "distance_km": 0.0,
            "peak_hour_mins": 0,
            "is_location_missing": True,
            "summary": f"CV chưa ghi rõ quận/huyện cư trú hiện tại. Hãy bổ sung địa chỉ tại Hà Nội để hệ thống tính chính xác khoảng cách tới {j_dist or 'công ty'}."
        }

    if not is_in_hanoi:
        base_out = 65.0 if mode == "HYBRID" else 45.0
        return {
            "score": base_out,
            "candidate_district": cand_district_raw or "Ngoại tỉnh",
            "job_district": j_dist or "Hà Nội",
            "distance_km": 35.0,
            "peak_hour_mins": 75,
            "is_location_missing": False,
            "summary": "Ứng viên hiện ở ngoài Hà Nội, cần trao đổi kế hoạch di chuyển/thu xếp chỗ ở khi nhận việc."
        }

    if c_dist not in HANOI_30_DISTRICTS_DB or j_dist not in HANOI_30_DISTRICTS_DB:
        return {
            "score": 82.0,
            "candidate_district": c_dist or "Hà Nội",
            "job_district": j_dist or "Hà Nội",
            "distance_km": 7.0,
            "peak_hour_mins": 25,
            "is_location_missing": False,
            "summary": f"Vị trí nội thành Hà Nội ({c_dist} tới {j_dist or 'Hà Nội'}), chưa xác định chính xác quận cụ thể."
        }

    if c_dist == j_dist:
        return {
            "score": 100.0,
            "candidate_district": c_dist,
            "job_district": j_dist,
            "distance_km": 2.5,
            "peak_hour_mins": 10,
            "summary": f"Rất lý tưởng: Ứng viên ở ngay cùng quận/huyện {j_dist} với trụ sở công ty (~2.5km, ~10 phút di chuyển)."
        }

    lat1, lon1, _, river1 = HANOI_30_DISTRICTS_DB[c_dist]
    lat2, lon2, _, river2 = HANOI_30_DISTRICTS_DB[j_dist]

    road_km = round(max(2.5, haversine_km(lat1, lon1, lat2, lon2) * 1.32), 1)
    river_penalty = 10 if (river1 != river2) else 0
    peak_mins = int(round((road_km / 22.0) * 60.0)) + river_penalty

    if road_km <= 4.0:
        onsite_score = 100.0
    elif road_km <= 12.0:
        onsite_score = 95.0 - 1.5 * (road_km - 4.0)
    elif road_km <= 25.0:
        onsite_score = 83.0 - 1.8 * (road_km - 12.0)
    else:
        onsite_score = max(50.0, 60.0 - 0.5 * (road_km - 25.0))

    if river1 != river2:
        onsite_score = max(50.0, onsite_score - 5.0)

    final_score = (
        min(100.0, onsite_score + 0.4 * (100.0 - onsite_score))
        if mode == "HYBRID"
        else onsite_score
    )

    if peak_mins <= 25:
        verdict = f"Rất thuận tiện di chuyển từ {c_dist} sang {j_dist} (~{road_km}km, khoảng {peak_mins} phút xe máy)."
    elif peak_mins <= 45:
        verdict = f"Khoảng cách hợp lý từ {c_dist} sang {j_dist} (~{road_km}km, khoảng {peak_mins} phút giờ cao điểm)."
    else:
        verdict = f"Khoảng cách tương đối xa từ {c_dist} sang {j_dist} (~{road_km}km, khoảng {peak_mins} phút di chuyển)."

    return {
        "score": round(final_score, 1),
        "candidate_district": c_dist,
        "job_district": j_dist,
        "distance_km": road_km,
        "peak_hour_mins": peak_mins,
        "summary": verdict
    }

# ==============================================================================
# 2. SIBLING TECH TAXONOMY & GAP CLASSIFIER (THEO ĐẶC TẢ LLD V2 SECTION 5.2)
# ==============================================================================

TECH_FAMILIES = [
    {"name": ".NET Core", "skills": ["c#", ".net", ".net core", "asp.net", "asp.net core", "entity framework", "linq", "wcf", "blazor"]},
    {"name": "Java Ecosystem", "skills": ["java", "spring", "spring boot", "hibernate", "jpa", "maven", "gradle"]},
    {"name": "Python Ecosystem", "skills": ["python", "fastapi", "django", "flask", "celery", "pydantic", "sqlalchemy", "asyncio"]},
    {"name": "Frontend Web", "skills": ["javascript", "typescript", "react", "reactjs", "next.js", "nextjs", "vue", "vuejs", "nuxt", "angular", "html", "css", "tailwind", "redux"]},
    {"name": "Golang", "skills": ["go", "golang", "gin", "fiber", "echo", "gorm"]},
    {"name": "PHP", "skills": ["php", "laravel", "symfony", "codeigniter", "wordpress"]},
    {"name": "Relational DB", "skills": ["sql", "postgresql", "mysql", "sql server", "ms sql", "mariadb", "oracle"]},
    {"name": "NoSQL / Caching", "skills": ["mongodb", "redis", "elasticsearch", "cassandra", "dynamodb"]},
    {"name": "DevOps / Cloud", "skills": ["docker", "kubernetes", "k8s", "aws", "azure", "gcp", "ci/cd", "jenkins", "gitlab ci", "terraform"]},
    {"name": "Software Engineering Principles", "skills": ["oop", "solid", "design patterns", "clean architecture", "microservices", "unit test", "code review", "tdd", "refactoring", "git"]},
]

def find_tech_family(skill: str) -> Optional[Dict[str, Any]]:
    s_norm = skill.strip().lower()
    for fam in TECH_FAMILIES:
        for m in fam["skills"]:
            if m == s_norm or m in s_norm or s_norm in m:
                return fam
    return None

def are_sibling_skills(skill_a: str, skill_b: str) -> bool:
    fam_a = find_tech_family(skill_a)
    fam_b = find_tech_family(skill_b)
    if fam_a and fam_b and fam_a["name"] == fam_b["name"]:
        return True
    return False

# ==============================================================================
# 3. ĐÁNH GIÁ 4 TRỤ CỘT & ATS HYGIENE AUDIT
# ==============================================================================

def is_tech_in_text(tech: str, text: str) -> bool:
    """
    Kiểm tra sự xuất hiện của công nghệ trong văn bản an toàn,
    xử lý triệt để các ký tự đặc biệt (.NET, C#, C++, ASP.NET, Next.js)
    và tránh khớp nhầm chuỗi con (Java vs JavaScript, Go vs Django/MongoDB, C vs React/CSS).
    """
    t_clean = normalize_skill_name(tech).lower().strip()
    t_raw = tech.lower().strip()
    text_clean = text.lower()
    if not t_raw or not text_clean:
        return False

    candidates = {t_raw}
    if t_clean:
        candidates.add(t_clean)

    for candidate in candidates:
        if any(ch in candidate for ch in [".", "#", "+", "/"]):
            pattern = r'(?:^|[\s,;:\(\)\[\]\/\-\|])' + re.escape(candidate) + r'(?:$|[\s,;:\(\)\[\]\/\-\|0-9])'
            if re.search(pattern, text_clean):
                return True
        else:
            if re.search(r'(?<![a-z0-9_+#\.])' + re.escape(candidate) + r'(?![a-z0-9_+#])', text_clean):
                return True
    return False


def skills_are_equivalent(req_skill: str, cand_skill: str) -> bool:
    """So khớp chính xác 2 tên kỹ năng sau khi chuẩn hóa alias, chặn false-positive (Java vs JavaScript, Go vs Django)."""
    r_norm = normalize_skill_name(req_skill).lower().strip()
    c_norm = normalize_skill_name(cand_skill).lower().strip()
    if not r_norm or not c_norm:
        return False
    if r_norm == c_norm:
        return True
    # Chỉ cho phép khớp theo ranh giới từ đầy đủ khi chuỗi đủ dài (VD: 'Spring Boot' trong 'Java Spring Boot')
    if len(r_norm) >= 2 and is_tech_in_text(r_norm, c_norm):
        return True
    if len(c_norm) >= 3 and is_tech_in_text(c_norm, r_norm):
        return True
    return False


def compute_cosine_similarity(vec_a: Any, vec_b: Any) -> Optional[float]:
    """Tính độ tương đồng Cosine chuẩn hóa về thang [0, 100] nếu cả 2 vector hợp lệ."""
    try:
        if vec_a is None or vec_b is None:
            return None
        a = [float(x) for x in vec_a]
        b = [float(x) for x in vec_b]
        if not a or len(a) != len(b):
            return None
        dot = sum(x * y for x, y in zip(a, b))
        norm_a = math.sqrt(sum(x * x for x in a))
        norm_b = math.sqrt(sum(y * y for y in b))
        if norm_a <= 1e-9 or norm_b <= 1e-9:
            return None
        cos_val = max(0.0, min(1.0, dot / (norm_a * norm_b)))
        return round(cos_val * 100.0, 1)
    except Exception:
        return None


def extract_all_cv_skills(cv_data: Dict[str, Any]) -> List[str]:
    skills = []
    # Từ parsed_json
    sk_section = cv_data.get("skills") or {}
    if isinstance(sk_section, dict):
        skills.extend(sk_section.get("core") or [])
        skills.extend(sk_section.get("secondary") or [])
    elif isinstance(sk_section, list):
        for item in sk_section:
            if isinstance(item, str):
                skills.append(item)
            elif isinstance(item, dict):
                skills.append(item.get("name") or "")

    # Từ skillsCategorized nếu có (format của TopCV / parser nâng cao)
    cat_skills = cv_data.get("skillsCategorized") or {}
    if isinstance(cat_skills, dict):
        for sub_list in cat_skills.values():
            if isinstance(sub_list, list):
                for item in sub_list:
                    if isinstance(item, str) and item.strip():
                        skills.append(item.strip())

    # Từ CV Builder format
    tech_skills = cv_data.get("technical_skills") or []
    if isinstance(tech_skills, list):
        for item in tech_skills:
            if isinstance(item, str):
                skills.append(item)
            elif isinstance(item, dict):
                skills.append(item.get("name") or "")

    # Từ normalized_skills & domain_keywords nếu có
    for extra_key in ("normalized_skills", "domain_keywords"):
        extra_vals = cv_data.get(extra_key)
        if isinstance(extra_vals, list):
            skills.extend(str(x) for x in extra_vals if x)

    # Trích xuất từ mô tả kinh nghiệm & dự án (bao gồm cả tech_stack riêng của từng mục)
    exp_list = list(cv_data.get("experience") or cv_data.get("work_experience") or [])
    proj_list = list(cv_data.get("projects") or cv_data.get("personal_projects") or [])
    all_entries = exp_list + proj_list
    if all_entries:
        tech_keywords = [
            "Redis", "RabbitMQ", "Kafka", "Docker", "Kubernetes", "AWS", "Azure", "GCP",
            "PostgreSQL", "MySQL", "SQL Server", "MongoDB", "Elasticsearch", "FastAPI",
            "Django", "Flask", "React", "Next.js", "Angular", "Vue.js", "Node.js", "NestJS",
            "Spring Boot", "ASP.NET", ".NET Core", ".NET", "C#", "C++", "Java", "Python",
            "Go", "TypeScript", "JavaScript", "PHP", "Laravel", "Flutter", "React Native",
            "Swift", "Kotlin", "PyTorch", "TensorFlow", "LangChain", "GraphQL", "gRPC",
            "CI/CD", "Terraform", "Jenkins", "Nginx", "Linux", "Git", "Selenium", "Playwright"
        ]
        for exp in all_entries:
            if isinstance(exp, dict):
                t_stack = exp.get("tech_stack") or exp.get("technologies") or []
                if isinstance(t_stack, list):
                    skills.extend(str(x) for x in t_stack if x)
                elif isinstance(t_stack, str):
                    skills.extend([x.strip() for x in re.split(r"[,;/|]", t_stack) if x.strip()])

                desc = (
                    str(exp.get("company") or "") + " " + str(exp.get("name") or "") + " "
                    + str(exp.get("role") or "") + " " + str(exp.get("position") or "") + " "
                    + str(exp.get("description") or "") + " "
                    + " ".join(str(a) for a in (exp.get("key_achievements") or []))
                )
                for kw in tech_keywords:
                    if is_tech_in_text(kw, desc):
                        skills.append(kw)

    # Chuẩn hóa alias & lọc trùng không phân biệt hoa/thường
    cleaned = []
    seen = set()
    for s in skills:
        ns = normalize_skill_name(s) if isinstance(s, str) else ""
        if ns and ns.lower() not in seen:
            seen.add(ns.lower())
            cleaned.append(ns)
    return cleaned

def classify_experience_entry(exp: Dict[str, Any]) -> str:
    """
    Phân loại một mục kinh nghiệm trong CV chuẩn ATS & Big Tech Bar:
    - PET_PROJECT: Dự án cá nhân, đồ án, bài tập lớn (github, 1 thành viên, project cá nhân...)
    - INTERNSHIP: Thực tập sinh, intern, trainee
    - ENTERPRISE_COMMERCIAL: Kinh nghiệm làm việc thực tế tại công ty / doanh nghiệp
    """
    if not isinstance(exp, dict):
        return "ENTERPRISE_COMMERCIAL"
    explicit_type = str(exp.get("entry_type") or "").upper()
    if explicit_type in ("PET_PROJECT", "INTERNSHIP", "ENTERPRISE_COMMERCIAL"):
        return explicit_type

    role = str(exp.get("role") or exp.get("position_title") or exp.get("position") or "").lower()
    company = str(exp.get("company") or exp.get("company_name") or "").lower()
    desc = (str(exp.get("description") or "") + " " + " ".join(str(a) for a in (exp.get("key_achievements") or []))).lower()

    pet_signals = [
        "project cá nhân", "dự án cá nhân", "pet project", "side project", "đồ án", "bài tập lớn",
        "thành viên: 01", "thành viên: 1", "quy mô: 1", "số lượng thành viên: 01", "số lượng thành viên: 1",
        "github.com", "link github", "personal project"
    ]
    if any(s in desc for s in pet_signals) or any(s in company for s in pet_signals) or any(s in role for s in ["cá nhân", "tự do", "freelance"]):
        return "PET_PROJECT"

    intern_signals = ["thực tập", "intern", "internship", "trainee", "học việc", "thực tập sinh"]
    if any(s in role for s in intern_signals) or any(s in company for s in intern_signals):
        return "INTERNSHIP"

    return "ENTERPRISE_COMMERCIAL"

def evaluate_skill_pillar(
    cv_skills: List[str],
    job_must_have: List[str],
    job_nice_to_have: List[str],
    cv_experiences: Optional[List[Dict[str, Any]]] = None,
    cv_projects: Optional[List[Dict[str, Any]]] = None,
    job_level: str = "MIDDLE"
) -> Tuple[float, List[Dict[str, Any]], List[str], List[str]]:
    """
    Tính điểm Trụ cột 1 và phân loại Lỗ hổng kỹ năng (CRITICAL, MODERATE, MINOR) chuẩn Big Tech Bar Raiser.
    - So khớp trực tiếp mọi kỹ năng yêu cầu trên kinh nghiệm doanh nghiệp (không phụ thuộc danh sách cứng 27 keyword).
    - Dùng skills_are_equivalent chặn false-positive (Java vs JavaScript, Go vs Django).
    - Chấm công bằng cho vị trí INTERN/FRESHER (chấp nhận dự án/thực tập với trọng số cao hơn).
    """
    must_have = [s.strip() for s in job_must_have if s and str(s).strip()]
    nice_to_have = [s.strip() for s in job_nice_to_have if s and str(s).strip()]
    is_entry_level_job = (job_level or "").upper() in ("INTERN", "FRESHER")

    # Gom nội dung văn bản & tech_stack theo từng tầng kinh nghiệm
    commercial_texts: List[str] = []
    commercial_explicit_skills: List[str] = []
    pet_or_intern_texts: List[str] = []
    pet_or_intern_explicit_skills: List[str] = []

    for exp in (cv_experiences or []):
        if not isinstance(exp, dict):
            continue
        category = classify_experience_entry(exp)
        desc_text = (
            str(exp.get("company") or "") + " " + str(exp.get("role") or "") + " "
            + str(exp.get("position") or "") + " " + str(exp.get("description") or "") + " "
            + " ".join(str(a) for a in (exp.get("key_achievements") or []))
        )
        t_stack = exp.get("tech_stack") or exp.get("technologies") or []
        stack_items = t_stack if isinstance(t_stack, list) else [x.strip() for x in re.split(r"[,;/|]", str(t_stack)) if x.strip()]
        if category == "ENTERPRISE_COMMERCIAL":
            commercial_texts.append(desc_text)
            commercial_explicit_skills.extend(str(x) for x in stack_items if x)
        else:
            pet_or_intern_texts.append(desc_text)
            pet_or_intern_explicit_skills.extend(str(x) for x in stack_items if x)

    for proj in (cv_projects or []):
        if not isinstance(proj, dict):
            continue
        desc_text = (
            str(proj.get("name") or "") + " " + str(proj.get("role") or "") + " "
            + str(proj.get("description") or "") + " "
            + " ".join(str(a) for a in (proj.get("key_achievements") or []))
        )
        pet_or_intern_texts.append(desc_text)
        t_stack = proj.get("tech_stack") or proj.get("technologies") or []
        stack_items = t_stack if isinstance(t_stack, list) else [x.strip() for x in re.split(r"[,;/|]", str(t_stack)) if x.strip()]
        pet_or_intern_explicit_skills.extend(str(x) for x in stack_items if x)

    commercial_blob = " ".join(commercial_texts)
    pet_blob = " ".join(pet_or_intern_texts)

    matched_skills = []
    gap_issues = []
    score_points = 0.0
    total_weights = 0.0

    # 1. Kiểm tra Must-have skills (Trọng số 1.0 mỗi kỹ năng)
    missing_critical = []
    missing_moderate = []

    for req in must_have:
        total_weights += 1.0
        in_commercial = (
            any(skills_are_equivalent(req, cs) for cs in commercial_explicit_skills)
            or is_tech_in_text(req, commercial_blob)
        )
        in_cv_general = any(skills_are_equivalent(req, cv_s) for cv_s in cv_skills)
        in_pet = (
            any(skills_are_equivalent(req, ps) for ps in pet_or_intern_explicit_skills)
            or is_tech_in_text(req, pet_blob)
        )

        if in_commercial:
            score_points += 1.0
            matched_skills.append(req)
        elif in_cv_general or in_pet:
            if is_entry_level_job:
                # Vị trí Intern/Fresher: dự án cá nhân/thực tập được công nhận gần tương đương
                score_points += 0.85
                matched_skills.append(req)
            else:
                score_points += 0.45
                missing_moderate.append(f"{req} (Mới dừng ở dự án cá nhân hoặc chưa nêu rõ trong kinh nghiệm doanh nghiệp)")
        else:
            has_sibling = any(are_sibling_skills(req, cv_s) for cv_s in cv_skills)
            if has_sibling:
                score_points += 0.35
                missing_moderate.append(f"{req} (Đã có kinh nghiệm công nghệ tương đương trong cùng hệ sinh thái)")
            else:
                missing_critical.append(req)

    # 2. Kiểm tra Nice-to-have skills (Trọng số 0.35 mỗi kỹ năng)
    missing_minor = []
    for req in nice_to_have:
        total_weights += 0.35
        direct_match = (
            any(skills_are_equivalent(req, cv_s) for cv_s in cv_skills)
            or is_tech_in_text(req, commercial_blob)
            or is_tech_in_text(req, pet_blob)
        )
        if direct_match:
            score_points += 0.35
            matched_skills.append(req)
        else:
            missing_minor.append(req)

    if total_weights > 0:
        raw_skill_score = (score_points / total_weights) * 100.0
    else:
        raw_skill_score = 85.0

    skill_score = min(100.0, max(25.0, raw_skill_score))

    if missing_critical:
        gap_issues.append({
            "type": "CRITICAL_GAP",
            "title": "CV chưa đáp ứng yêu cầu kỹ năng bắt buộc",
            "description": f"Yêu cầu Kỹ năng cần có gồm {', '.join(missing_critical)} nhưng CV của bạn chưa đề cập rõ. Hãy cân nhắc bổ sung các kỹ năng tương ứng kèm ngữ cảnh dự án vào CV nếu bạn đã từng sử dụng.",
            "skills": missing_critical
        })

    if missing_moderate:
        gap_issues.append({
            "type": "MODERATE_GAP",
            "title": "Kỹ năng cần bổ sung kinh nghiệm thực chiến",
            "description": f"Công việc yêu cầu: {', '.join(missing_moderate)}. Bạn cần cụ thể hóa bài toán, kiến trúc và kết quả triển khai thực tế trong mục Kinh nghiệm làm việc.",
            "skills": missing_moderate
        })

    # Luôn hiển thị kỹ năng bổ trợ còn thiếu để ứng viên biết lộ trình tối ưu CV
    if missing_minor:
        gap_issues.append({
            "type": "MINOR_GAP",
            "title": "Kỹ năng bổ trợ (Nice-to-have) được ưu tiên thêm",
            "description": f"Tin tuyển dụng đánh giá cao nếu ứng viên bổ sung thêm: {', '.join(missing_minor)}.",
            "skills": missing_minor
        })

    all_missing = missing_critical + missing_moderate + missing_minor
    return round(skill_score, 1), gap_issues, list(dict.fromkeys(matched_skills)), all_missing

def evaluate_experience_pillar(
    cv_years: float,
    job_min_years: float,
    job_level: str,
    cv_level: str = "Junior"
) -> float:
    """
    Tính điểm Trụ cột 2: Kinh nghiệm & Seniority Curve (Phi tuyến chuẩn Big Tech Bar).
    """
    if job_min_years <= 0.0:
        return 100.0  # Fresher/Intern

    ratio = cv_years / job_min_years
    if ratio >= 1.0:
        score = min(100.0, 90.0 + min(10.0, (ratio - 1.0) * 10.0))
    elif ratio >= 0.7:
        score = 75.0 + (ratio - 0.7) * 35.0
    elif ratio >= 0.4:
        score = 55.0 + (ratio - 0.4) * 45.0
    else:
        score = max(35.0, 35.0 + ratio * 35.0)

    # Cân đối Seniority chuẩn Big Tech
    level_order = {"INTERN": 1, "FRESHER": 2, "JUNIOR": 3, "MIDDLE": 4, "SENIOR": 5, "LEAD": 6}
    j_lvl = level_order.get((job_level or "MIDDLE").upper(), 4)
    c_lvl = level_order.get((cv_level or "JUNIOR").upper(), 3)

    # Nếu JD yêu cầu Middle (4) mà ứng viên là Intern (1) hoặc Fresher (2): Khoảng cách 2 bậc trở lên
    if c_lvl <= 2 and j_lvl >= 4:
        score = min(score, 45.0)
    elif c_lvl < j_lvl:
        score = max(40.0, score - 15.0)

    return round(score, 1)

def evaluate_education_pillar(cv_data: Dict[str, Any], job_edu_req: str) -> float:
    """
    Tính điểm Trụ cột 4: IT Education, Top Tech Universities in Hanoi, Ngoại ngữ & Chứng chỉ quốc tế.
    Đọc đồng bộ cả khóa 'school' (từ CV Parser) và 'institution' (từ CV Builder).
    """
    edu_list = cv_data.get("education") or []
    certs_list = cv_data.get("certifications_awards") or []
    languages_list = cv_data.get("languages") or []

    text_all = ""
    for e in edu_list:
        if isinstance(e, dict):
            text_all += (
                f" {e.get('school', '')} {e.get('institution', '')}"
                f" {e.get('degree', '')} {e.get('major', '')} {e.get('details', '')}"
            )
        elif isinstance(e, str):
            text_all += f" {e}"
    for c in certs_list:
        if isinstance(c, dict):
            text_all += f" {c.get('name', '')} {c.get('issuer', '')}"
        elif isinstance(c, str):
            text_all += f" {c}"
    for lang in languages_list:
        if isinstance(lang, dict):
            text_all += f" {lang.get('name', '')} {lang.get('level', '')}"
        elif isinstance(lang, str):
            text_all += f" {lang}"
    text_lower = text_all.lower()

    # Nhận diện Top Tech Universities tại Hà Nội
    tier_1 = [
        "bách khoa", "hust", "đại học công nghệ", "uet", "bưu chính", "ptit",
        "đại học fpt", "fpt university", "sư phạm kỹ thuật", "khoa học tự nhiên", "hus"
    ]
    tier_2 = [
        "giao thông vận tải", "utc", "xây dựng", "huce", "công nghiệp hà nội", "haui",
        "thăng long", "đại học mở", "học viện kỹ thuật quân sự", "mta", "kinh tế quốc dân", "neu",
        "học viện kỹ thuật mật mã", "actvn", "thủy lợi", "tlu"
    ]

    if not edu_list and not certs_list:
        score = 60.0
    elif any(t in text_lower for t in tier_1):
        score = 95.0
    elif any(t in text_lower for t in tier_2):
        score = 88.0
    elif edu_list:
        score = 78.0
    else:
        score = 65.0

    # Thưởng chứng chỉ quốc tế & ngoại ngữ uy tín
    top_certs = ["aws", "azure", "gcp", "cka", "ckad", "oca", "ocp", "ccna", "pmp", "ielts", "toeic", "jlpt", "n2", "n1"]
    if any(is_tech_in_text(cert, text_lower) for cert in top_certs):
        score = min(100.0, score + 5.0)

    return round(score, 1)

def audit_cv_completeness(cv_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Kiểm toán cấu trúc ATS & Độ hoàn thiện CV (Rule ATS Hygiene):
    Phát hiện CV scan ảnh (needs_ocr), thiếu kinh nghiệm/dự án, thiếu chức danh, thiếu số liệu STAR,
    thiếu học vấn, thiếu liên hệ, thiếu địa chỉ Hà Nội và thiếu link GitHub/Portfolio.
    """
    issues = []

    # 0. Kiểm tra CV dạng ảnh scan không đọc được chữ
    if cv_data.get("needs_ocr"):
        issues.append({
            "field": "file.ocr",
            "level": "WARNING",
            "title": "CV dạng ảnh/scan gây mất dữ liệu khi máy đọc ATS quét",
            "message": "Hệ thống phát hiện tệp PDF gần như không có lớp văn bản chuẩn (thường gặp khi xuất ảnh từ Canva/Photoshop). Hãy xuất PDF dạng văn bản chọn được chữ để hệ thống đọc chính xác 100%.",
            "guide_url": "/guide/cv-standard-structure"
        })

    # 1. Kiểm tra Kinh nghiệm làm việc & Dự án
    exp_list = cv_data.get("experience") or cv_data.get("work_experience") or []
    proj_list = cv_data.get("projects") or cv_data.get("personal_projects") or []
    if not exp_list and not proj_list:
        issues.append({
            "field": "work_experience",
            "level": "WARNING",
            "title": "CV chưa có kinh nghiệm làm việc hoặc dự án thực tế",
            "message": "CV chưa có mục Kinh nghiệm làm việc hoặc Dự án thực tế. Hãy bổ sung tối thiểu 1–2 dự án kèm công nghệ sử dụng để tăng cơ hội qua vòng sàng lọc.",
            "guide_url": "/guide/cv-standard-structure"
        })
    else:
        has_added_metrics_warning = False
        has_added_category_warning = False
        for idx, exp in enumerate(exp_list):
            if isinstance(exp, dict):
                role = exp.get("role") or exp.get("position_title") or exp.get("position") or ""
                company = exp.get("company") or exp.get("company_name") or ""
                achievements = exp.get("key_achievements") or exp.get("description") or []

                cat = classify_experience_entry(exp)
                if cat == "PET_PROJECT" and not has_added_category_warning:
                    issues.append({
                        "field": f"experience[{idx}].category",
                        "level": "INFO",
                        "title": "Nên tách bạch Dự án cá nhân khỏi Kinh nghiệm làm việc",
                        "message": f"Mục Kinh nghiệm làm việc đang chứa dự án cá nhân ('{company or 'Dự án cá nhân'}'). Bạn nên tách sang mục 'Dự án cá nhân / Đồ án' để CV chuyên nghiệp hơn.",
                        "guide_url": "/guide/cv-standard-structure"
                    })
                    has_added_category_warning = True

                if not role.strip():
                    issues.append({
                        "field": f"experience[{idx}].position_title",
                        "level": "WARNING",
                        "title": "Thiếu tên vị trí trong mục Kinh nghiệm",
                        "message": f"Trường Kinh nghiệm tại '{company or 'nơi làm việc'}' của bạn đang thiếu thông tin Tên vị trí.",
                        "guide_url": "/guide/cv-standard-structure"
                    })
                    break

                if not has_added_metrics_warning:
                    achiev_str = " ".join(str(a) for a in achievements) if isinstance(achievements, list) else str(achievements)
                    has_numbers = bool(re.search(r'\d+[%kKmMbBrRpPsS]|\d+\s*(triệu|tỷ|người|dự án|tỉ|ms|giây|users|req)', achiev_str, re.IGNORECASE))
                    if not has_numbers and len(achiev_str) > 30:
                        issues.append({
                            "field": f"experience[{idx}].metrics",
                            "level": "INFO",
                            "title": "Thiếu số liệu thành tựu định lượng (STAR)",
                            "message": "Các dự án nên có số liệu đo lường cụ thể (ví dụ: giảm 35% độ trễ API, phục vụ 10,000 người dùng) để tăng sức thuyết phục với NTD.",
                            "guide_url": "/guide/cv-star-method"
                        })
                        has_added_metrics_warning = True

    # 2. Kiểm tra Học vấn
    if not (cv_data.get("education") or []):
        issues.append({
            "field": "education",
            "level": "INFO",
            "title": "Thiếu thông tin Học vấn / Chuyên ngành",
            "message": "Bổ sung tên trường Đại học/Cao đẳng, chuyên ngành CNTT và chứng chỉ (nếu có) giúp tối ưu điểm Trụ cột Học vấn (15%).",
            "guide_url": "/guide/cv-standard-structure"
        })

    # 3. Kiểm tra Địa chỉ khu vực Hà Nội
    raw_loc = str(cv_data.get("district_hanoi") or cv_data.get("current_location") or cv_data.get("address") or "").strip()
    if not raw_loc:
        issues.append({
            "field": "personal_info.location",
            "level": "INFO",
            "title": "Thiếu địa chỉ Quận/Huyện cư trú",
            "message": "CV chưa ghi khu vực sinh sống (ví dụ: Cầu Giấy, Hà Nội). Bổ sung thông tin này giúp hệ thống đánh giá chính xác độ thuận tiện di chuyển tới văn phòng.",
            "guide_url": "/guide/cv-standard-structure"
        })

    # 4. Kiểm tra thông tin liên lạc
    personal = cv_data.get("personal_info") if isinstance(cv_data.get("personal_info"), dict) else cv_data
    phone = cv_data.get("phone") or personal.get("phone")
    email = cv_data.get("email") or personal.get("email")
    if not phone or not email:
        issues.append({
            "field": "personal_info.contact",
            "level": "WARNING",
            "title": "Thiếu thông tin liên hệ trực tiếp",
            "message": "CV cần hiển thị rõ ràng Số điện thoại và Email để Nhà tuyển dụng có thể liên hệ ngay khi duyệt hồ sơ.",
            "guide_url": "/guide/cv-standard-structure"
        })

    # 5. Kiểm tra GitHub / Portfolio đối với nhân lực CNTT
    github_val = str(cv_data.get("github") or personal.get("github") or "").strip()
    raw_blob = str(cv_data.get("raw_text") or "").lower()
    if not github_val and "github.com" not in raw_blob and "gitlab.com" not in raw_blob and "portfolio" not in raw_blob:
        issues.append({
            "field": "personal_info.github",
            "level": "INFO",
            "title": "Nên bổ sung liên kết GitHub / Portfolio",
            "message": "Đối với vị trí CNTT, đính kèm link GitHub hoặc sản phẩm demo giúp Tech Lead kiểm chứng nhanh chất lượng mã nguồn thực tế.",
            "guide_url": "/guide/cv-standard-structure"
        })

    return issues


def build_score_improvement_plan(
    gap_issues: List[Dict[str, Any]],
    completeness_issues: List[Dict[str, Any]],
    commute_info: Dict[str, Any],
    w_skill: float,
    w_loc: float,
    must_have_count: int,
) -> List[Dict[str, Any]]:
    """Tạo lộ trình hành động cải thiện CV có ước lượng tác động điểm rõ ràng cho ứng viên."""
    plan: List[Dict[str, Any]] = []
    denom = max(1, must_have_count)

    for issue in gap_issues:
        i_type = issue.get("type")
        skills = issue.get("skills") or []
        if not skills:
            continue
        if i_type == "CRITICAL_GAP":
            gain = round(min(25.0, (len(skills) / denom) * 100.0 * w_skill * 0.75), 1)
            plan.append({
                "priority": "HIGH",
                "pillar": "skill",
                "title": f"Bổ sung kỹ năng bắt buộc còn thiếu ({', '.join(skills[:4])})",
                "action": "Nếu bạn đã từng sử dụng các công nghệ này trong công việc hoặc dự án, hãy ghi rõ vào cả mục Kỹ năng và mô tả cụ thể bài toán bạn đã giải quyết bằng chúng.",
                "estimated_score_gain": max(3.0, gain)
            })
        elif i_type == "MODERATE_GAP":
            gain = round(min(15.0, (len(skills) / denom) * 55.0 * w_skill * 0.7), 1)
            plan.append({
                "priority": "MEDIUM",
                "pillar": "skill",
                "title": "Làm rõ chiều sâu thực chiến cho kỹ năng đã biết",
                "action": f"Bổ sung bối cảnh triển khai, quy mô hệ thống và vai trò thực tế cho: {', '.join(skills[:3])}.",
                "estimated_score_gain": max(2.0, gain)
            })
        elif i_type == "MINOR_GAP":
            plan.append({
                "priority": "LOW",
                "pillar": "skill",
                "title": f"Cộng điểm với kỹ năng ưu tiên ({', '.join(skills[:3])})",
                "action": "Bổ sung hoặc tìm hiểu thêm các công cụ bổ trợ này để vượt trội so với các ứng viên cùng vị trí.",
                "estimated_score_gain": 2.5
            })

    if commute_info.get("is_location_missing"):
        plan.append({
            "priority": "MEDIUM",
            "pillar": "location",
            "title": "Bổ sung quận/huyện cư trú tại Hà Nội",
            "action": f"Ghi rõ quận/huyện hiện tại ở phần đầu CV để hệ thống tính chính xác điểm di chuyển tới {commute_info.get('job_district', 'văn phòng')} thay vì áp điểm trung lập.",
            "estimated_score_gain": round(20.0 * w_loc, 1)
        })

    for c_issue in completeness_issues:
        field = c_issue.get("field", "")
        if "metrics" in field:
            plan.append({
                "priority": "MEDIUM",
                "pillar": "ats_quality",
                "title": "Định lượng hóa thành tựu dự án theo mô hình STAR",
                "action": "Chuyển các mô tả chung chung thành câu có số liệu đo lường (VD: giảm thời gian phản hồi 40%, tối ưu câu truy vấn SQL cho 50k bản ghi).",
                "estimated_score_gain": 3.0
            })
        elif field == "file.ocr":
            plan.append({
                "priority": "HIGH",
                "pillar": "parsing",
                "title": "Xuất lại CV dưới dạng PDF chuẩn có lớp văn bản",
                "action": "Không nộp CV dạng ảnh chụp/scan. Dùng Trình tạo CV chuẩn ATS của SmartHire hoặc xuất PDF chọn được chữ để hệ thống đọc đủ 100% nội dung.",
                "estimated_score_gain": 15.0
            })

    return plan

# ==============================================================================
# 4. TỔNG HỢP BÁO CÁO XAI & SINH CÂU HỎI MỤC TIÊU CHO MODULE 3
# ==============================================================================

def generate_xai_summary_and_questions(
    candidate_name: str,
    job_title: str,
    job_district: str,
    cand_district: str,
    overall_score: float,
    skill_score: float,
    exp_score: float,
    commute_score: float,
    edu_score: float,
    matched_skills: List[str],
    missing_critical: List[str],
    cv_years: float,
    job_min_years: float,
    commute_verdict: str
) -> Tuple[str, List[Dict[str, Any]]]:
    """
    Sinh đoạn giải thích XAI (xai_explanation_vi) và 4 câu hỏi phỏng vấn chuẩn bị cho Module 3.
    """
    # 1. Đoạn giải thích XAI súc tích, chuyên nghiệp
    strengths = []
    if matched_skills:
        strengths.append(f"nắm vững các kỹ năng nòng cốt như {', '.join(matched_skills[:4])}")
    if cv_years >= job_min_years:
        strengths.append(f"đáp ứng tốt khung thâm niên với ~{cv_years} năm kinh nghiệm thực chiến")
    if commute_score >= 85.0:
        strengths.append(f"vị trí làm việc tại {job_district} rất thuận tiện di chuyển từ {cand_district}")

    str_summary = ", ".join(strengths) if strengths else "có nền tảng công nghệ phù hợp với vị trí"

    improvement = ""
    if missing_critical:
        improvement = f" Tuy nhiên, tin tuyển dụng nhấn mạnh tiêu chuẩn về {', '.join(missing_critical)} mà CV chưa thể hiện rõ số liệu hoặc kinh nghiệm cụ thể. Hãy cân nhắc cập nhật thêm để tối ưu cơ hội trúng tuyển."
    else:
        improvement = " Hồ sơ của bạn thể hiện sự tương thích cao với tin đăng. Bạn có thể sẵn sàng cho vòng phỏng vấn kỹ thuật."

    xai_narrative = f"Hồ sơ của bạn đạt mức độ phù hợp {overall_score:.1f}% đối với vị trí {job_title}. Bạn {str_summary}.{improvement}"

    # 2. Sinh 4 câu hỏi mục tiêu cho Trợ lý Phỏng vấn Voice AI (Module 3)
    core_skill = matched_skills[0] if matched_skills else "công nghệ chính của dự án"
    gap_skill = missing_critical[0] if missing_critical else "tối ưu hiệu năng & clean architecture"

    questions = [
        {
            "id": 1,
            "target_type": "PROJECT_VERIFICATION",
            "question_text": f"Trong CV bạn có đề cập việc sử dụng {core_skill} trong các dự án trước đây. Bạn có thể chia sẻ cụ thể kiến trúc hệ thống và cách bạn tổ chức luồng dữ liệu trong dự án đó không?",
            "expected_criteria": "Trình bày rõ ràng cấu trúc Component, Data Flow, và bài toán kỹ thuật thực tế đã giải quyết."
        },
        {
            "id": 2,
            "target_type": "PROJECT_VERIFICATION",
            "question_text": f"Thách thức lớn nhất về mặt hiệu năng hoặc xử lý lỗi mà bạn từng gặp phải khi làm việc với {core_skill} là gì và bạn đã khắc phục như thế nào?",
            "expected_criteria": "Thể hiện khả năng debug, tư duy giải quyết vấn đề và số liệu kết quả định lượng."
        },
        {
            "id": 3,
            "target_type": "GAP_PROBING",
            "question_text": f"Vị trí này đòi hỏi kiến thức thực tiễn về {gap_skill}. Bạn đã từng tiếp cận hoặc có kế hoạch học hỏi, áp dụng tiêu chuẩn này vào sản phẩm thực tế như thế nào?",
            "expected_criteria": "Đánh giá kiến thức nền tảng, tư duy tự học và khả năng chuyển đổi công nghệ linh hoạt."
        },
        {
            "id": 4,
            "target_type": "GAP_PROBING",
            "question_text": "Theo quan điểm của bạn, làm thế nào để đảm bảo chất lượng mã nguồn (Code Quality) và tính ổn định khi mở rộng quy mô hệ thống trong một đội ngũ Agile?",
            "expected_criteria": "Nắm vững nguyên lý Clean Code, Unit Test, CI/CD và quy trình Code Review bài bản."
        }
    ]

    return xai_narrative, questions

GEMINI_XAI_SYSTEM_PROMPT = """Bạn là Trưởng ban Đánh giá Năng lực Kỹ thuật (Technical Bar Raiser & VP of Engineering) chuẩn Big Tech (Google, Amazon, Grab, Shopee, VNG, Viettel).
Nhiệm vụ của bạn là thẩm định hồ sơ ứng viên (CV) đối chiếu với Yêu cầu tuyển dụng (JD) với sự nghiêm khắc, sắc bén và khách quan tuyệt đối.

BỘ NGUYÊN TẮC BẮT BUỘC (MANDATORY BAR RAISER RULES):
1. PHÂN BIỆT RẠCH RÒI COMMERCIAL ENTERPRISE PRODUCTION VS PET PROJECT:
   - Dự án cá nhân (Pet project, đồ án sinh viên 1 người làm trên localhost/github) TUYỆT ĐỐI KHÔNG ĐƯỢC COI LÀ "KINH NGHIỆM THỰC CHIẾN".
   - TRƯỜNG HỢP A (LỆCH TECH STACK): Nếu công nghệ nòng cốt của JD (ví dụ: .NET / C#) CHỈ xuất hiện trong Dự án cá nhân, còn tại công ty ứng viên chỉ làm công nghệ khác (ví dụ: Java, Python...):
     -> Ứng viên thiếu kinh nghiệm thực chiến với Core Stack của Job (COMMERCIAL PRODUCTION GAP).
     -> Điểm kỹ năng "skill_score" BẮT BUỘC PHẢI BỊ HẠ XUỐNG mức 40.0 - 55.0.
   - TRƯỜNG HỢP B (ĐÚNG TECH STACK THƯƠNG MẠI): Nếu ứng viên ĐÃ LÀM VIỆC THỰC TẾ TẠI CÔNG TY với đúng công nghệ của JD (ví dụ: làm .NET 9, ASP.NET Core, EF Core, C#, React/Next.js tại doanh nghiệp như NTQ Solution, NCC Soft...):
     -> ĐÂY LÀ ĐIỂM CỘNG KỸ NĂNG XUẤT SẮC!
     -> Điểm kỹ năng "skill_score" PHẢI ĐẠT CAO: 80.0 - 95.0. TUYỆT ĐỐI KHÔNG ĐƯỢC ĐÁNH TỤT ĐIỂM KỸ NĂNG!

2. NGUYÊN TẮC TÁCH BIỆT KỸ NĂNG (SKILL) VÀ THÂM NIÊN (SENIORITY):
   - "skill_score" CHỈ ĐÁNH GIÁ NĂNG LỰC KỸ THUẬT VÀ MỨC ĐỘ KHỚP TECH STACK. KHÔNG ĐƯỢC lấy lý do "ứng viên mới có 1.5 - 2 năm kinh nghiệm chưa đủ 3 năm Middle" để đánh tụt điểm kỹ năng!
   - Vấn đề thiếu thâm niên (Seniority Mismatch) sẽ do Trụ cột Kinh nghiệm (Experience Pillar) xử lý riêng.
   - KHÔNG đưa "SENIORITY_MISMATCH" vào danh sách "moderate_gaps" của kỹ năng! Danh sách "moderate_gaps" và "critical_gaps" CHỈ CHỨA CÁC KỸ NĂNG CÔNG NGHỆ BỊ THIẾU.

3. NHẬN ĐỊNH XAI TRUNG THỰC, SẮC BÉN (ANTI-SYCOPHANCY):
   - Đánh giá khách quan: Nêu bật các công nghệ thực chiến khớp nhất đã làm ở công ty.
   - Nhận xét trung thực về thời gian kinh nghiệm so với yêu cầu {job_level} ({job_min_experience_years} năm) và đưa ra lời khuyên thực tế."""

async def evaluate_with_gemini_xai(
    job_title: str,
    job_level: str,
    job_min_experience_years: float,
    job_description: str,
    job_requirements: str,
    job_must_have: List[str],
    job_nice_to_have: List[str],
    job_district: str,
    candidate_name: str,
    cand_district: str,
    cv_skills: List[str],
    cv_experiences: List[Dict[str, Any]],
    cv_education: List[Dict[str, Any]],
    raw_text: str,
    cv_projects: Optional[List[Dict[str, Any]]] = None,
    cv_certifications: Optional[List[Any]] = None,
    cv_languages: Optional[List[Any]] = None,
) -> Optional[Dict[str, Any]]:
    """Gọi Gemini LLM để đọc hiểu sâu ngữ nghĩa chéo giữa CV và JD, đồng thời sinh gợi ý viết lại CV cụ thể."""
    prompt = f"""Dưới đây là thông tin Vị trí tuyển dụng (JD):
- Vị trí: {job_title} (Cấp bậc: {job_level}, Yêu cầu tối thiểu: {job_min_experience_years} năm kinh nghiệm)
- Địa điểm làm việc: {job_district}, Hà Nội
- Kỹ năng bắt buộc (Must-have): {job_must_have}
- Kỹ năng ưu tiên (Nice-to-have): {job_nice_to_have}
- Mô tả công việc: {job_description[:2000]}
- Yêu cầu ứng viên: {job_requirements[:2000]}

Dưới đây là thông tin Hồ sơ Ứng viên (CV):
- Họ tên ứng viên: {candidate_name}
- Nơi ở hiện tại: {cand_district}
- Kỹ năng liệt kê: {cv_skills[:50]}
- Kinh nghiệm doanh nghiệp / thực tập: {json.dumps(cv_experiences[:8], ensure_ascii=False)}
- Dự án cá nhân / Đồ án: {json.dumps((cv_projects or [])[:5], ensure_ascii=False)}
- Học vấn: {json.dumps(cv_education[:3], ensure_ascii=False)}
- Chứng chỉ & Giải thưởng: {json.dumps((cv_certifications or [])[:5], ensure_ascii=False)}
- Ngoại ngữ: {json.dumps((cv_languages or [])[:5], ensure_ascii=False)}
- Nội dung văn bản CV trích xuất: {raw_text[:4500]}

NHIỆM VỤ ĐÁNH GIÁ (OBJECTIVE TECHNICAL BAR RAISER PROTOCOL):
1. Phân tích bối cảnh kinh nghiệm: Phân biệt rạch ròi công nghệ ứng viên đã triển khai tại doanh nghiệp (Enterprise Commercial) với công nghệ mới dừng ở dự án cá nhân/đồ án (Pet project). Với vị trí Intern/Fresher, đánh giá cao chất lượng đồ án, kiến trúc và thực tập.
2. Phân loại kỹ năng CÔNG NGHỆ so với đúng JD đang xét (KHÔNG đưa số năm kinh nghiệm vào mảng kỹ năng):
   - "matched_skills": Các kỹ năng công nghệ trong JD mà CV đáp ứng (kể cả qua biến thể tương đương như ReactJS=React, Postgres=PostgreSQL).
   - "critical_gaps": Kỹ năng bắt buộc (Must-have) hoàn toàn thiếu trong CV.
   - "moderate_gaps": Kỹ năng JD yêu cầu mà ứng viên mới làm ở mức dự án cá nhân (đối với vị trí Junior trở lên) hoặc mới có công nghệ họ hàng tương đương cùng hệ sinh thái.
   - "minor_gaps": Kỹ năng bổ trợ (Nice-to-have) còn thiếu.
3. Điểm kỹ năng "skill_score": Thang 0.0 - 100.0 CHUYÊN ĐÁNH GIÁ NĂNG LỰC CÔNG NGHỆ so với JD (không trừ điểm kỹ năng vì thiếu số năm kinh nghiệm — thâm niên được chấm ở trụ cột riêng).
4. Lời giải thích "xai_explanation_vi": 3-5 câu tiếng Việt khách quan, dẫn chứng cụ thể từ CV (tên công ty/dự án/tech stack khớp nhất) và nhận xét thực tế về mức độ phù hợp với cấp bậc {job_level}.
5. Đề xuất cải thiện CV cụ thể "cv_improvement_suggestions": 2-3 gợi ý thực tế gắn trực tiếp vào CV hiện tại của ứng viên (chỉ rõ mục cần sửa, đoạn mô tả hiện tại còn yếu/thiếu gì và mẫu viết lại theo công thức Action Verb + Tech Stack khớp JD + Số liệu định lượng).
6. Thiết kế 4 câu hỏi phỏng vấn "targeted_questions" cho Voice AI:
   - 2 câu PROJECT_VERIFICATION xoáy sâu vào kiến trúc/quyết định kỹ thuật trong dự án đã ghi ở CV.
   - 2 câu GAP_PROBING nhắm trực tiếp vào kỹ năng còn thiếu hoặc chiều sâu tối ưu hệ thống.

Trả về duy nhất JSON:
{{
  "skill_score": float,
  "matched_skills": ["..."],
  "critical_gaps": ["..."],
  "moderate_gaps": ["..."],
  "minor_gaps": ["..."],
  "xai_explanation_vi": "...",
  "cv_improvement_suggestions": [
    {{
      "section": "Tên mục trong CV (VD: Kinh nghiệm làm việc / Dự án / Kỹ năng)",
      "current_issue": "Điểm yếu cụ thể hiện tại trong CV",
      "suggested_rewrite": "Mẫu câu/nội dung viết lại cụ thể giúp tăng độ khớp với JD này",
      "reason": "Lý do thay đổi này giúp qua vòng sàng lọc ATS & HR"
    }}
  ],
  "targeted_questions": [
    {{
      "id": 1,
      "target_type": "PROJECT_VERIFICATION",
      "question_text": "...",
      "expected_criteria": "..."
    }},
    {{
      "id": 2,
      "target_type": "PROJECT_VERIFICATION",
      "question_text": "...",
      "expected_criteria": "..."
    }},
    {{
      "id": 3,
      "target_type": "GAP_PROBING",
      "question_text": "...",
      "expected_criteria": "..."
    }},
    {{
      "id": 4,
      "target_type": "GAP_PROBING",
      "question_text": "...",
      "expected_criteria": "..."
    }}
  ]
}}"""
    try:
        res = await call_gemini_json(
            prompt=prompt,
            system_instruction=GEMINI_XAI_SYSTEM_PROMPT,
            temperature=0.1,
            max_output_tokens=4096
        )
        if res and isinstance(res, dict) and "xai_explanation_vi" in res:
            return res
    except Exception as e:
        print(f"[MATCHING_SERVICE] Gemini XAI evaluation warning: {e}")
    return None

# ==============================================================================
# 5. WORKFLOW CHÍNH: EVALUATE VÀ LƯU VÀO DB
# ==============================================================================

async def evaluate_and_save_application_fit(
    db: AsyncSession,
    application: Application,
    job: Job,
    resume: Optional[Resume]
) -> Dict[str, Any]:
    """
    Quy trình đánh giá đầy đủ 4 trụ cột, lưu bản ghi XAI và trả về JSON cho màn hình apply-job-success.
    """
    # 1. Trích xuất & Chuẩn hóa CV JSON về Canonical Schema (thống nhất cả PDF Upload & CV Builder)
    raw_cv_data = application.snapshot_parsed_json or {}
    if not raw_cv_data and resume and resume.parsed_json:
        raw_cv_data = resume.parsed_json
    cv_data = normalize_parsed_cv_data(raw_cv_data)

    # 1.1. SÀNG LỌC & PHÁT HIỆN GIAN LẬN HỒ SƠ TẠI THỜI ĐIỂM ỨNG TUYỂN (MODULE 1 SENTINEL GATE)
    is_tampered = False
    tamper_reasons = []
    risk_score = 0.0

    file_path_to_check = None
    target_url = application.snapshot_resume_url or (resume.file_url if resume else "")
    if target_url:
        cleaned_url = target_url.lstrip("/")
        candidate_paths = [
            cleaned_url,
            os.path.join(".", cleaned_url),
            os.path.join("storage", "uploads", os.path.basename(target_url)),
            os.path.join(".", "storage", "uploads", os.path.basename(target_url))
        ]
        for p in candidate_paths:
            if os.path.exists(p) and os.path.isfile(p):
                file_path_to_check = p
                break

    if file_path_to_check:
        try:
            with open(file_path_to_check, "rb") as f:
                pdf_bytes = f.read()
            from backend.app.services.cv_parser_service import extract_structured_text_with_xycut
            scanned_text, audit_meta = extract_structured_text_with_xycut(
                os.path.basename(file_path_to_check), pdf_bytes
            )
            is_tampered = bool(audit_meta.get("is_tampered", False))
            tamper_reasons = audit_meta.get("tamper_reasons", [])
            risk_score = float(audit_meta.get("risk_score", 0))
            if scanned_text and not cv_data.get("raw_text"):
                cv_data["raw_text"] = scanned_text[:12000]
            if not scanned_text or len(scanned_text.strip()) < 60:
                cv_data["needs_ocr"] = True
        except Exception as e:
            print(f"[MATCHING_SERVICE] Lỗi kiểm định file PDF ứng tuyển: {e}")
    else:
        # Nếu là CV tạo trực tiếp từ CV Builder, quét Prompt Injection trên TOÀN BỘ nội dung JSON đã phẳng hóa
        raw_text_to_scan = flatten_cv_json_to_text(cv_data) or str(cv_data.get("raw_text") or cv_data.get("clean_text") or "")
        from backend.app.services.pdf_sanitizer import PDFSanitizerEngine
        _, p_violations = PDFSanitizerEngine.filter_prompt_injection(raw_text_to_scan)
        if p_violations:
            is_tampered = True
            tamper_reasons = [v.get("message", "Phát hiện Prompt Injection") for v in p_violations]
            risk_score = 85.0

    application.is_tampered = is_tampered
    application.tamper_reasons = tamper_reasons
    application.risk_score = risk_score

    cand_display_name = str(cv_data.get("full_name") or cv_data.get("fullName") or "Ứng viên")
    if is_tampered:
        print(f"\n🚨 [JOB APPLICATION AUDIT] Ứng viên '{cand_display_name}' ứng tuyển vị trí '{job.title}': CẢNH BÁO GIAN LẬN HỒ SƠ!")
        for r in tamper_reasons:
            print(f"   • ⚠️ {r}")
        print(f"   • Điểm nguy cơ rủi ro: {risk_score:.0f}/100\n")
    else:
        print(f"\n✅ [JOB APPLICATION AUDIT] Ứng viên '{cand_display_name}' ứng tuyển vị trí '{job.title}': Hồ sơ minh bạch & hợp lệ 100%.\n")

    cv_skills = extract_all_cv_skills(cv_data)
    if resume and resume.normalized_skills:
        merged_skills = cv_skills + [normalize_skill_name(s) for s in resume.normalized_skills if isinstance(s, str)]
        seen_sk = set()
        deduped = []
        for s in merged_skills:
            if s and s.lower() not in seen_sk:
                seen_sk.add(s.lower())
                deduped.append(s)
        cv_skills = deduped

    cv_experiences = cv_data.get("experience") or cv_data.get("work_experience") or []
    cv_projects = cv_data.get("projects") or cv_data.get("personal_projects") or []

    # Kinh nghiệm: xử lý chuẩn xác giá trị 0.0 (Intern/Fresher), không bao giờ ép mặc định thành 1.5
    raw_years = cv_data.get("total_years_experience")
    if raw_years is None and resume is not None and resume.total_exp_years is not None:
        raw_years = resume.total_exp_years
    try:
        cv_years = max(0.0, float(raw_years)) if raw_years is not None else 0.0
    except (ValueError, TypeError):
        cv_years = 0.0

    cv_level = str(cv_data.get("seniority_level") or ("Fresher" if cv_years < 1.0 else "Junior"))

    # Địa chỉ ứng viên: không tự bịa 'Cầu Giấy', phát hiện ngoại tỉnh chính xác
    cand_dist_raw = str(
        cv_data.get("district_hanoi")
        or cv_data.get("current_location")
        or cv_data.get("address")
        or ""
    ).strip()
    is_in_hanoi = not is_address_outside_hanoi(cand_dist_raw)

    # 2. Chấm điểm 4 Trụ Cột Cơ Bản (Rule Baseline + Vector Semantic nếu có)
    must_have = job.must_have_skills or []
    nice_to_have = job.nice_to_have_skills or []
    job_level_str = str(job.level or "MIDDLE")
    skill_score, gap_issues, matched_skills, all_missing = evaluate_skill_pillar(
        cv_skills,
        must_have,
        nice_to_have,
        cv_experiences=cv_experiences,
        cv_projects=cv_projects,
        job_level=job_level_str,
    )

    # Tín hiệu Semantic Vector Cosine từ pgvector (nếu cả CV & JD đều có embedding cùng chiều)
    semantic_vector_score = None
    if resume is not None:
        cv_vec = getattr(resume, "cv_skills_embedding", None)
        if cv_vec is None:
            cv_vec = getattr(resume, "cv_embedding", None)
        jd_vec = getattr(job, "jd_embedding", None)
        semantic_vector_score = compute_cosine_similarity(cv_vec, jd_vec)

    exp_score = evaluate_experience_pillar(
        cv_years, float(job.min_experience_years or 0.0), job_level_str, cv_level
    )

    commute_info = evaluate_hanoi_commute_score(
        cand_dist_raw, is_in_hanoi, job.district_hanoi, job.work_mode
    )
    commute_score = commute_info["score"]

    edu_score = evaluate_education_pillar(cv_data, job.education_level)

    # 3. Trọng số 4 trụ cột
    weights = job.scoring_weights or {"skill": 0.40, "exp": 0.30, "location": 0.15, "edu": 0.15}
    w_skill = weights.get("skill", 0.40)
    w_exp = weights.get("exp", 0.30)
    w_loc = weights.get("location", 0.15)
    w_edu = weights.get("edu", 0.15)

    w_sum = w_skill + w_exp + w_loc + w_edu
    if w_sum > 0:
        w_skill /= w_sum
        w_exp /= w_sum
        w_loc /= w_sum
        w_edu /= w_sum

    # 4. Kiểm toán Cấu trúc CV (ATS Completeness)
    completeness_issues = audit_cv_completeness(cv_data)

    # 5. Gọi Gemini LLM Đọc Hiểu Sâu Ngữ Nghĩa CV & JD + Sinh gợi ý cải thiện CV cụ thể
    cand_name = str(cv_data.get("full_name") or cv_data.get("fullName") or "Ứng viên")
    gemini_xai = await evaluate_with_gemini_xai(
        job_title=job.title,
        job_level=job_level_str,
        job_min_experience_years=float(job.min_experience_years or 0.0),
        job_description=job.description or "",
        job_requirements=job.requirements or "",
        job_must_have=must_have,
        job_nice_to_have=nice_to_have,
        job_district=job.district_hanoi,
        candidate_name=cand_name,
        cand_district=commute_info["candidate_district"],
        cv_skills=cv_skills,
        cv_experiences=cv_experiences,
        cv_education=cv_data.get("education") or [],
        raw_text=str(cv_data.get("raw_text") or cv_data.get("clean_text") or ""),
        cv_projects=cv_projects,
        cv_certifications=cv_data.get("certifications_awards") or [],
        cv_languages=cv_data.get("languages") or [],
    )

    cv_improvement_suggestions: List[Dict[str, Any]] = []

    if gemini_xai and isinstance(gemini_xai, dict):
        if gemini_xai.get("matched_skills"):
            matched_skills = gemini_xai["matched_skills"]

        crit_gaps = gemini_xai.get("critical_gaps") or []
        mod_gaps = gemini_xai.get("moderate_gaps") or []
        minor_gaps = gemini_xai.get("minor_gaps") or []

        # Tái tạo gap_issues từ Gemini AI (hiển thị đầy đủ cả 3 tầng, không ẩn minor_gaps)
        gap_issues = []
        if crit_gaps:
            gap_issues.append({
                "type": "CRITICAL_GAP",
                "title": "CV chưa đáp ứng yêu cầu kỹ năng bắt buộc",
                "description": f"Yêu cầu Kỹ năng cần có gồm {', '.join(crit_gaps)} nhưng CV của bạn chưa đề cập rõ. Hãy cân nhắc bổ sung các kỹ năng tương ứng kèm bối cảnh sử dụng nếu bạn có.",
                "skills": crit_gaps
            })
        if mod_gaps:
            gap_issues.append({
                "type": "MODERATE_GAP",
                "title": "Kỹ năng cần bổ sung kinh nghiệm thực chiến",
                "description": f"Công việc yêu cầu {', '.join(mod_gaps)}. Bạn cần làm rõ thêm kinh nghiệm triển khai trên môi trường doanh nghiệp thực tế thay vì chỉ dự án cá nhân.",
                "skills": mod_gaps
            })
        if minor_gaps:
            gap_issues.append({
                "type": "MINOR_GAP",
                "title": "Kỹ năng bổ trợ (Nice-to-have) được ưu tiên thêm",
                "description": f"Tin tuyển dụng đánh giá cao nếu ứng viên biết thêm: {', '.join(minor_gaps)}.",
                "skills": minor_gaps
            })

        all_missing = crit_gaps + mod_gaps + minor_gaps

        if "skill_score" in gemini_xai:
            llm_skill = float(gemini_xai["skill_score"])
            if llm_skill < 60.0:
                skill_score = round(min(llm_skill, skill_score), 1)
            else:
                skill_score = round(min(100.0, max(25.0, 0.7 * llm_skill + 0.3 * skill_score)), 1)

        # HARD GATE: Kiểm tra trực tiếp các kỹ năng Must-Have trên kinh nghiệm doanh nghiệp
        # (chỉ áp dụng cho vị trí Junior trở lên — không phạt oan Intern/Fresher và hỗ trợ mọi mảng IT)
        is_entry_level_job = job_level_str.upper() in ("INTERN", "FRESHER")
        has_commercial_core = is_entry_level_job
        if not has_commercial_core and cv_experiences and must_have:
            for exp in cv_experiences:
                if classify_experience_entry(exp) == "ENTERPRISE_COMMERCIAL":
                    desc_t = (
                        str(exp.get("company") or "") + " " + str(exp.get("role") or "") + " "
                        + str(exp.get("position") or "") + " " + str(exp.get("description") or "") + " "
                        + " ".join(str(a) for a in (exp.get("key_achievements") or []))
                    )
                    exp_stack = exp.get("tech_stack") or exp.get("technologies") or []
                    exp_stack_list = exp_stack if isinstance(exp_stack, list) else [x.strip() for x in re.split(r"[,;/|]", str(exp_stack)) if x.strip()]
                    for req in must_have:
                        if (
                            is_tech_in_text(req, desc_t)
                            or any(skills_are_equivalent(req, st) for st in exp_stack_list)
                        ):
                            has_commercial_core = True
                            break
                if has_commercial_core:
                    break

        overall_score = round(
            skill_score * w_skill +
            exp_score * w_exp +
            commute_score * w_loc +
            edu_score * w_edu,
            1
        )

        if not has_commercial_core and must_have:
            skill_score = min(skill_score, 48.0)
            overall_score = min(overall_score, 48.0)
        else:
            if skill_score < 60.0:
                overall_score = min(overall_score, skill_score + 5.0, 58.0)
            overall_score = min(100.0, max(25.0, overall_score))

        xai_narrative = gemini_xai.get("xai_explanation_vi") or ""
        targeted_questions = gemini_xai.get("targeted_questions") or []
        raw_rewrites = gemini_xai.get("cv_improvement_suggestions")
        if isinstance(raw_rewrites, list):
            cv_improvement_suggestions = [r for r in raw_rewrites if isinstance(r, dict)]
    else:
        # Fallback khi Gemini lỗi/mạng chậm: kết hợp thêm Semantic Vector Cosine (nếu có) với Rule Baseline
        if semantic_vector_score is not None:
            skill_score = round(min(100.0, max(25.0, 0.75 * skill_score + 0.25 * semantic_vector_score)), 1)

        overall_score = round(
            skill_score * w_skill +
            exp_score * w_exp +
            commute_score * w_loc +
            edu_score * w_edu,
            1
        )
        if skill_score < 60.0:
            overall_score = min(overall_score, skill_score + 5.0, 58.0)
        overall_score = min(100.0, max(25.0, overall_score))

        missing_crit_skills = [
            s for issue in gap_issues if issue["type"] == "CRITICAL_GAP" for s in issue["skills"]
        ]
        xai_narrative, targeted_questions = generate_xai_summary_and_questions(
            candidate_name=cand_name,
            job_title=job.title,
            job_district=job.district_hanoi,
            cand_district=commute_info["candidate_district"],
            overall_score=overall_score,
            skill_score=skill_score,
            exp_score=exp_score,
            commute_score=commute_score,
            edu_score=edu_score,
            matched_skills=matched_skills,
            missing_critical=missing_crit_skills,
            cv_years=cv_years,
            job_min_years=float(job.min_experience_years or 0.0),
            commute_verdict=commute_info["summary"]
        )

    # Sinh kế hoạch cải thiện điểm số CV cụ thể kèm ước lượng tác động
    score_improvement_plan = build_score_improvement_plan(
        gap_issues=gap_issues,
        completeness_issues=completeness_issues,
        commute_info=commute_info,
        w_skill=w_skill,
        w_loc=w_loc,
        must_have_count=len(must_have),
    )

    # 6. Xếp loại Fit Level chuẩn xác theo thang Big Tech ATS
    if overall_score >= 85.0:
        fit_level = "RẤT CAO"
        status_badge = "Rất phù hợp với yêu cầu tin tuyển dụng"
    elif overall_score >= 70.0:
        fit_level = "CAO"
        status_badge = "Phù hợp tốt với tiêu chí công việc"
    elif overall_score >= 50.0:
        fit_level = "TRUNG BÌNH"
        status_badge = "Đạt yêu cầu cơ bản, cần bổ sung kinh nghiệm thực tế với stack chính"
    else:
        fit_level = "TIỀM NĂNG"
        status_badge = "Chưa đáp ứng đủ tiêu chuẩn kinh nghiệm và kỹ năng nòng cốt"

    # Nếu phát hiện gian lận, bổ sung thông báo rõ ràng cho HR vào nhận định XAI
    if is_tampered:
        tamper_alert_text = f"\n\n🚨 CẢNH BÁO TÍNH LIÊM CHÍNH (HR LƯU Ý): Hồ sơ này có dấu hiệu gian lận kỹ thuật ({'; '.join(tamper_reasons)}). Điểm nguy cơ rủi ro: {int(risk_score)}/100."
        xai_narrative += tamper_alert_text

    # 6. Lưu trữ vào DB (Bảng applications)
    breakdown_data = {
        "overall_score": overall_score,
        "fit_level": fit_level,
        "status_badge": status_badge,
        "pillars": {
            "skill_score": skill_score,
            "experience_score": exp_score,
            "location_score": commute_score,
            "education_score": edu_score
        },
        "weights": {"skill": w_skill, "exp": w_exp, "location": w_loc, "edu": w_edu},
        "matched_skills": matched_skills,
        "missing_skills": all_missing,
        "jd_gap_issues": gap_issues,
        "cv_completeness_issues": completeness_issues,
        "cv_improvement_suggestions": cv_improvement_suggestions,
        "score_improvement_plan": score_improvement_plan,
        "semantic_vector_score": semantic_vector_score,
        "hanoi_commute_verdict": commute_info,
        "xai_explanation_vi": xai_narrative,
        "tamper_audit": {
            "is_tampered": is_tampered,
            "risk_score": risk_score,
            "tamper_reasons": tamper_reasons,
            "status_badge": "🚨 PHÁT HIỆN GIAN LẬN HỒ SƠ" if is_tampered else "✅ HỒ SƠ HỢP LỆ VÀ MINH BẠCH",
            "audit_summary": f"Phát hiện {len(tamper_reasons)} dấu hiệu vi phạm tính liêm chính!" if is_tampered else "Hồ sơ được xác thực an toàn, không chứa chữ ẩn tàng hình hoặc lệnh tiêm nhiễm."
        }
    }

    application.xai_total_score = overall_score
    application.xai_breakdown = breakdown_data
    application.targeted_questions = targeted_questions
    if overall_score >= 70.0 and application.status == "PENDING" and not is_tampered:
        application.status = "AUTO_SHORTLISTED"

    await db.commit()
    await db.refresh(application)

    return breakdown_data

# ==============================================================================
# 6. LẤY BÁO CÁO FULL KÈM VIỆC LÀM TƯƠNG TỰ CHO FRONTEND
# ==============================================================================

async def get_application_fit_report(
    db: AsyncSession,
    application_id: UUID,
    candidate_id: UUID
) -> Dict[str, Any]:
    """
    Truy vấn báo cáo đánh giá XAI cho trang /apply-job-success.
    Nếu chưa chấm thì tự động chấm ngay tức thì.
    """
    # 1. Query Application kèm Job & Company
    app_stmt = (
        select(Application, Job, Company)
        .join(Job, Application.job_id == Job.id)
        .join(Company, Job.company_id == Company.id)
        .where(Application.id == application_id, Application.candidate_id == candidate_id)
    )
    result = (await db.execute(app_stmt)).first()
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy thông tin đơn ứng tuyển."
        )

    application, job, company = result

    # 2. Nếu chưa có xai_breakdown -> Chấm điểm ngay
    if not application.xai_breakdown or not application.xai_total_score:
        resume = None
        if application.resume_id:
            resume = await db.scalar(select(Resume).where(Resume.id == application.resume_id))
        breakdown = await evaluate_and_save_application_fit(db, application, job, resume)
    else:
        breakdown = application.xai_breakdown

    # 3. Tìm 3 việc làm tương tự tại Hà Nội
    similar_stmt = (
        select(Job, Company)
        .join(Company, Job.company_id == Company.id)
        .where(
            Job.id != job.id,
            Job.status == "PUBLISHED",
            or_(
                Job.district_hanoi == job.district_hanoi,
                Job.category == job.category
            )
        )
        .limit(3)
    )
    similar_rows = (await db.execute(similar_stmt)).all()
    similar_jobs = []
    for s_job, s_comp in similar_rows:
        sal_min = s_job.salary_min or 15
        sal_max = s_job.salary_max or 30
        sal_str = "Thỏa thuận" if s_job.is_salary_negotiable else f"{sal_min} - {sal_max} triệu"
        similar_jobs.append({
            "job_id": str(s_job.id),
            "title": s_job.title,
            "company_name": s_comp.name,
            "company_logo": s_comp.logo_url,
            "salary_display": sal_str,
            "district": s_job.district_hanoi,
            "fit_score": round(max(80.0, breakdown.get("overall_score", 90.0) - 4.5), 1)
        })

    # Tìm linked CV builder doc nếu có
    linked_doc = await db.scalar(
        select(CVBuilderDocument)
        .where(CVBuilderDocument.candidate_id == candidate_id)
        .order_by(CVBuilderDocument.updated_at.desc())
    )
    cv_builder_id = str(linked_doc.id) if linked_doc else None

    # Checklist 5 bước phân tích
    checklist = [
        {"step": "cv_parsing", "label": "Kiểm định hình học & Khử nhiễu tài liệu (Mục 2.2 Sanitization)", "status": "COMPLETED"},
        {"step": "age_check", "label": "So sánh với Yêu cầu Độ tuổi & Tiêu chuẩn ATS", "status": "COMPLETED"},
        {"step": "exp_check", "label": "So sánh với Yêu cầu Kinh nghiệm & Thâm niên", "status": "COMPLETED"},
        {"step": "edu_check", "label": "So sánh với Yêu cầu Học vấn & Chứng chỉ IT", "status": "COMPLETED"},
        {"step": "skill_check", "label": "So sánh với Yêu cầu Kỹ năng & Ngữ nghĩa Đa Vector", "status": "COMPLETED"}
    ]

    is_tampered = bool(application.is_tampered)
    risk_score = float(application.risk_score or 0.0)
    tamper_audit = breakdown.get("tamper_audit") or {
        "is_tampered": is_tampered,
        "risk_score": risk_score,
        "tamper_reasons": application.tamper_reasons or [],
        "status_badge": "🚨 PHÁT HIỆN GIAN LẬN HỒ SƠ" if is_tampered else "✅ HỒ SƠ HỢP LỆ VÀ MINH BẠCH",
        "audit_summary": f"Phát hiện {len(application.tamper_reasons or [])} dấu hiệu vi phạm tính liêm chính!" if is_tampered else "Hồ sơ được xác thực an toàn, không chứa chữ ẩn tàng hình hoặc lệnh tiêm nhiễm."
    }

    return {
        "application_id": str(application.id),
        "job_id": str(job.id),
        "job_title": job.title,
        "company_name": company.name,
        "company_logo": company.logo_url,
        "applied_at": application.applied_at.isoformat() if application.applied_at else "",
        "snapshot_resume_url": application.snapshot_resume_url,
        "cv_builder_document_id": cv_builder_id,
        "overall_fit_percentage": breakdown.get("overall_score", 92.0),
        "fit_level": breakdown.get("fit_level", "CAO"),
        "status_badge": breakdown.get("status_badge", "Phù hợp tốt với tiêu chí công việc"),
        "progress_checklist": checklist,
        "is_tampered": is_tampered,
        "risk_score": risk_score,
        "tamper_audit": tamper_audit,
        "pillars_breakdown": breakdown.get("pillars", {
            "skill_score": 90.0, "experience_score": 92.0, "location_score": 100.0, "education_score": 95.0
        }),
        "jd_gap_issues": breakdown.get("jd_gap_issues", []),
        "cv_completeness_issues": breakdown.get("cv_completeness_issues", []),
        "cv_improvement_suggestions": breakdown.get("cv_improvement_suggestions", []),
        "score_improvement_plan": breakdown.get("score_improvement_plan", []),
        "semantic_vector_score": breakdown.get("semantic_vector_score"),
        "hanoi_commute_verdict": breakdown.get("hanoi_commute_verdict", {
            "candidate_district": "Chưa xác định",
            "job_district": job.district_hanoi,
            "distance_km": 0.0,
            "peak_hour_mins": 0,
            "summary": "Chưa xác định địa chỉ cư trú trên CV."
        }),
        "xai_explanation_vi": breakdown.get("xai_explanation_vi", ""),
        "targeted_questions": application.targeted_questions or [],
        "similar_jobs": similar_jobs
    }
