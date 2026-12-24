from __future__ import annotations

import asyncio
import hashlib
import json
import math
import re
import time
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Protocol, Sequence, Set, Tuple
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import and_, delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.models.application import Application
from backend.app.models.company import Company
from backend.app.models.cv_builder import CVBuilderDocument
from backend.app.models.job import Job, RecommendationFeedback, SavedJob
from backend.app.models.resume import Resume
from backend.app.models.user import CandidateProfile, User
from backend.app.services.job_search_service import (
    CATEGORY_ALIASES,
    build_job_filter_conditions,
)
from backend.app.services.knowledge_service import get_embedding
from backend.app.services.matching_service import (
    are_sibling_skills,
    evaluate_education_pillar,
    evaluate_experience_pillar,
    evaluate_hanoi_commute_score,
    evaluate_skill_pillar,
    extract_all_cv_skills,
)

# ==============================================================================
# 1. CẤU HÌNH HẰNG SỐ & BẢN ĐỒ CHUẨN HÓA NGHIỆP VỤ
# ==============================================================================

SENIORITY_ORDER: Dict[str, int] = {
    "INTERN": 0,
    "THỰC TẬP SINH": 0,
    "FRESHER": 1,
    "MỚI TỐT NGHIỆP": 1,
    "JUNIOR": 2,
    "NHÂN VIÊN": 2,
    "MIDDLE": 3,
    "MID-LEVEL": 3,
    "MID": 3,
    "SENIOR": 4,
    "CHUYÊN VIÊN": 4,
    "LEAD": 5,
    "TECH LEAD": 5,
    "TEAM LEAD": 5,
    "MANAGER": 5,
    "TRƯỞNG NHÓM": 5,
}

BASE_CRITERIA_WEIGHTS: Dict[str, float] = {
    "skill": 0.30,
    "semantic": 0.20,
    "experience": 0.20,
    "seniority": 0.10,
    "category": 0.08,
    "location": 0.07,
    "education": 0.05,
}

ENTRY_LEVEL_WEIGHTS: Dict[str, float] = {
    "skill": 0.37,
    "semantic": 0.20,
    "experience": 0.08,
    "seniority": 0.10,
    "category": 0.08,
    "location": 0.07,
    "education": 0.10,
}

VALID_FEEDBACK_TYPES: Set[str] = {"THUMBS_UP", "THUMBS_DOWN", "DISMISS"}
RECOMMENDATION_CACHE_TTL_SECONDS = 300
STAGE1_POOL_LIMIT = 150
MIN_RECOMMENDED_MATCH_PERCENT = 70

# Fallback Cache trong bộ nhớ khi Redis cục bộ không chạy
_MEMORY_CACHE: Dict[str, Tuple[float, Dict[str, Any]]] = {}
_MEMORY_USER_KEYS: Dict[str, Set[str]] = {}
_REDIS_CLIENT: Any = None
_REDIS_UNAVAILABLE_UNTIL: float = 0.0


# ==============================================================================
# 2. XỬ LÝ HẠN NỘP HỒ SƠ (DEADLINE) & TOÁN HỌC EMBEDDING
# ==============================================================================

_NO_DEADLINE_TOKENS = (
    "không giới hạn",
    "khong gioi han",
    "vô thời hạn",
    "vo thoi han",
    "thỏa thuận",
    "thoa thuan",
    "tuyển liên tục",
    "liên tục",
)


def parse_deadline_to_utc(deadline_str: Optional[str]) -> Optional[datetime]:
    """Chuyển chuỗi hạn nộp hồ sơ sang timestamp UTC cuối ngày (23:59:59) nếu phân tích được."""
    if not deadline_str:
        return None
    raw = str(deadline_str).strip()
    if not raw:
        return None
    lowered = raw.lower()
    if any(tok in lowered for tok in _NO_DEADLINE_TOKENS):
        return None

    # ISO format: YYYY-MM-DD hoặc YYYY-MM-DDTHH:MM:SS...
    iso_match = re.search(r"(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?", raw)
    if iso_match:
        try:
            year, month, day = int(iso_match.group(1)), int(iso_match.group(2)), int(iso_match.group(3))
            if iso_match.group(4) is not None:
                hour = int(iso_match.group(4))
                minute = int(iso_match.group(5))
                sec = int(iso_match.group(6) or 0)
            else:
                hour, minute, sec = 23, 59, 59
            return datetime(year, month, day, hour, minute, sec, tzinfo=timezone.utc)
        except ValueError:
            return None

    # Việt Nam format: DD/MM/YYYY hoặc DD-MM-YYYY
    vn_match = re.search(r"(\d{1,2})[/-](\d{1,2})[/-](\d{4})", raw)
    if vn_match:
        try:
            day, month, year = int(vn_match.group(1)), int(vn_match.group(2)), int(vn_match.group(3))
            return datetime(year, month, day, 23, 59, 59, tzinfo=timezone.utc)
        except ValueError:
            return None

    return None


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def is_job_expired(
    deadline_at: Optional[datetime],
    deadline_str: Optional[str],
    now: Optional[datetime] = None,
) -> bool:
    """Kiểm tra tin tuyển dụng đã hết hạn hay chưa."""
    ref_now = now or datetime.now(timezone.utc)
    if deadline_at is not None:
        return _ensure_utc(deadline_at) < ref_now
    parsed = parse_deadline_to_utc(deadline_str)
    if parsed is not None:
        return parsed < ref_now
    return False


def _to_float_list(vec: Any) -> Optional[List[float]]:
    if vec is None:
        return None
    if isinstance(vec, str):
        stripped = vec.strip()
        if not stripped:
            return None
        try:
            if stripped.startswith("[") and stripped.endswith("]"):
                parsed = [float(x) for x in stripped[1:-1].split(",") if x.strip()]
                return parsed or None
        except ValueError:
            return None
        return None
    try:
        out = [float(x) for x in vec]
        return out or None
    except (TypeError, ValueError):
        return None


def compute_cosine_similarity(vec_a: Any, vec_b: Any) -> float:
    """Tính Cosine Similarity an toàn trên list/vector (trả về khoảng [0.0, 1.0])."""
    a = _to_float_list(vec_a)
    b = _to_float_list(vec_b)
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = 0.0
    norm_a = 0.0
    norm_b = 0.0
    for x, y in zip(a, b):
        dot += x * y
        norm_a += x * x
        norm_b += y * y
    if norm_a <= 1e-12 or norm_b <= 1e-12:
        return 0.0
    cos = dot / (math.sqrt(norm_a) * math.sqrt(norm_b))
    return max(0.0, min(1.0, float(cos)))


def build_resume_text_slices(
    cv_data: Dict[str, Any],
    normalized_skills: Optional[Sequence[str]] = None,
    raw_text: str = "",
) -> Tuple[str, str, str]:
    """Tạo 3 lát cắt văn bản phi-PII từ CV để sinh Multi-Vector Embedding."""
    data = cv_data if isinstance(cv_data, dict) else {}
    extracted = extract_all_cv_skills(data) if data else []
    merged_skills = list(dict.fromkeys([str(s).strip() for s in (list(normalized_skills or []) + extracted) if str(s).strip()]))
    soft_skills = data.get("soft_skills") if isinstance(data.get("soft_skills"), list) else []
    languages = data.get("languages") if isinstance(data.get("languages"), list) else []
    certs = data.get("certifications") or data.get("certifications_awards") or []
    certs_list = [str(c) for c in certs] if isinstance(certs, list) else ([str(certs)] if certs else [])

    personal = data.get("personal_info") if isinstance(data.get("personal_info"), dict) else {}
    target_role = (
        personal.get("title")
        or personal.get("position")
        or data.get("target_role")
        or data.get("current_level")
        or ""
    )

    skills_parts = [str(target_role)] if target_role else []
    if merged_skills:
        skills_parts.append("Technical skills: " + ", ".join(merged_skills))
    if soft_skills:
        skills_parts.append("Soft skills: " + ", ".join(str(s) for s in soft_skills))
    if languages:
        skills_parts.append("Languages: " + ", ".join(str(l) for l in languages))
    if certs_list:
        skills_parts.append("Certifications: " + ", ".join(certs_list[:8]))
    skills_text = "\n".join(p for p in skills_parts if p.strip()).strip()

    exp_list = data.get("experience") or data.get("work_experience") or []
    proj_list = data.get("projects") or data.get("technical_projects") or []
    exp_chunks: List[str] = []
    if isinstance(exp_list, list):
        for exp in exp_list[:8]:
            if isinstance(exp, dict):
                role = exp.get("role") or exp.get("position_title") or exp.get("position") or ""
                comp = exp.get("company") or exp.get("company_name") or ""
                ach = exp.get("key_achievements") or exp.get("description") or []
                ach_text = " ".join(str(x) for x in ach) if isinstance(ach, list) else str(ach or "")
                exp_chunks.append(f"{role} at {comp}: {ach_text}".strip())
    if isinstance(proj_list, list):
        for prj in proj_list[:6]:
            if isinstance(prj, dict):
                pname = prj.get("name") or prj.get("title") or ""
                pdesc = prj.get("description") or ""
                techs = prj.get("tech_stack") or prj.get("technologies") or []
                t_str = ", ".join(str(t) for t in techs) if isinstance(techs, list) else str(techs or "")
                exp_chunks.append(f"Project {pname} ({t_str}): {pdesc}".strip())
    summary = data.get("summary") or data.get("career_objective") or ""
    projects_text = "\n".join(x for x in ([str(summary)] + exp_chunks) if x.strip()).strip()

    industries = data.get("industries") if isinstance(data.get("industries"), list) else []
    domain_kw = data.get("domain_keywords") if isinstance(data.get("domain_keywords"), list) else []
    edu_list = data.get("education") if isinstance(data.get("education"), list) else []
    edu_chunks: List[str] = []
    for ed in edu_list[:3]:
        if isinstance(ed, dict):
            edu_chunks.append(" ".join(str(ed.get(k) or "") for k in ("degree", "major", "school")))
        elif isinstance(ed, str):
            edu_chunks.append(ed)

    domain_parts: List[str] = []
    if target_role:
        domain_parts.append(str(target_role))
    if industries:
        domain_parts.append("Industries: " + ", ".join(str(i) for i in industries))
    if domain_kw:
        domain_parts.append("Keywords: " + ", ".join(str(k) for k in domain_kw))
    if edu_chunks:
        domain_parts.append("Education: " + "; ".join(c.strip() for c in edu_chunks if c.strip()))
    if summary:
        domain_parts.append(str(summary))
    domain_text = "\n".join(p for p in domain_parts if p.strip()).strip()

    safe_raw = (raw_text or "").strip()[:1500]
    if not skills_text and safe_raw:
        skills_text = safe_raw
    if not projects_text:
        projects_text = skills_text or safe_raw
    if not domain_text:
        domain_text = projects_text or skills_text or safe_raw

    return skills_text, projects_text, domain_text


def build_job_text_slices(
    title: str,
    level: str = "",
    category: str = "",
    must_have_skills: Optional[Sequence[str]] = None,
    nice_to_have_skills: Optional[Sequence[str]] = None,
    description: str = "",
    requirements: str = "",
    company_name: str = "",
    company_type: str = "",
) -> Tuple[str, str, str]:
    """Tạo 3 lát cắt văn bản từ tin tuyển dụng để sinh Multi-Vector Embedding."""
    must_str = ", ".join(str(s) for s in (must_have_skills or []) if str(s).strip())
    nice_str = ", ".join(str(s) for s in (nice_to_have_skills or []) if str(s).strip())
    skills_text = "\n".join(
        p for p in [
            f"{title} ({level}) - {category}".strip(),
            f"Must-have skills: {must_str}" if must_str else "",
            f"Nice-to-have skills: {nice_str}" if nice_str else "",
        ] if p
    ).strip()

    projects_text = "\n".join(
        p for p in [
            title,
            (requirements or "").strip()[:1800],
            (description or "").strip()[:1800],
        ] if p
    ).strip()

    domain_text = "\n".join(
        p for p in [
            f"{title} | Category: {category} | Level: {level}",
            f"Company: {company_name} ({company_type})" if company_name else "",
            (description or "").strip()[:1000],
            (requirements or "").strip()[:1000],
        ] if p
    ).strip()

    return skills_text, projects_text, domain_text


async def compute_resume_embeddings(
    cv_data: Dict[str, Any],
    normalized_skills: Optional[Sequence[str]] = None,
    raw_text: str = "",
) -> Dict[str, Optional[List[float]]]:
    """Sinh đồng thời 3 vector embedding cho CV (chạy an toàn trong threadpool)."""
    s_txt, p_txt, d_txt = build_resume_text_slices(cv_data, normalized_skills, raw_text)
    if not (s_txt or p_txt or d_txt):
        return {
            "cv_skills_embedding": None,
            "cv_projects_embedding": None,
            "cv_domain_embedding": None,
        }

    async def _embed(txt: str) -> Optional[List[float]]:
        if not txt.strip():
            return None
        return await asyncio.to_thread(get_embedding, txt, True)

    v_s, v_p, v_d = await asyncio.gather(_embed(s_txt), _embed(p_txt), _embed(d_txt))
    return {
        "cv_skills_embedding": v_s,
        "cv_projects_embedding": v_p,
        "cv_domain_embedding": v_d,
    }


async def compute_job_embeddings(
    title: str,
    level: str = "",
    category: str = "",
    must_have_skills: Optional[Sequence[str]] = None,
    nice_to_have_skills: Optional[Sequence[str]] = None,
    description: str = "",
    requirements: str = "",
    company_name: str = "",
    company_type: str = "",
) -> Dict[str, Optional[List[float]]]:
    """Sinh đồng thời 3 vector embedding cho Job."""
    s_txt, p_txt, d_txt = build_job_text_slices(
        title=title,
        level=level,
        category=category,
        must_have_skills=must_have_skills,
        nice_to_have_skills=nice_to_have_skills,
        description=description,
        requirements=requirements,
        company_name=company_name,
        company_type=company_type,
    )

    async def _embed(txt: str) -> Optional[List[float]]:
        if not txt.strip():
            return None
        return await asyncio.to_thread(get_embedding, txt, False)

    v_s, v_p, v_d = await asyncio.gather(_embed(s_txt), _embed(p_txt), _embed(d_txt))
    return {
        "jd_skills_embedding": v_s,
        "jd_projects_embedding": v_p,
        "jd_domain_embedding": v_d,
    }


# ==============================================================================
# 3. CACHE TTL (REDIS + FALLBACK IN-MEMORY AN TOÀN)
# ==============================================================================

async def _get_redis_client():
    global _REDIS_CLIENT, _REDIS_UNAVAILABLE_UNTIL
    now = time.monotonic()
    if now < _REDIS_UNAVAILABLE_UNTIL:
        return None
    if _REDIS_CLIENT is not None:
        return _REDIS_CLIENT
    try:
        import redis.asyncio as aioredis
        client = aioredis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
            socket_connect_timeout=0.3,
            socket_timeout=0.3,
        )
        await client.ping()
        _REDIS_CLIENT = client
        return _REDIS_CLIENT
    except Exception:
        _REDIS_UNAVAILABLE_UNTIL = now + 60.0
        _REDIS_CLIENT = None
        return None


def _build_cache_key(candidate_id: UUID, params_payload: Dict[str, Any]) -> str:
    raw = json.dumps(params_payload, sort_keys=True, default=str)
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]
    return f"rec:jobs:v2:{candidate_id}:{digest}"


async def _cache_get(key: str) -> Optional[Dict[str, Any]]:
    now = time.monotonic()
    entry = _MEMORY_CACHE.get(key)
    if entry is not None:
        exp_at, payload = entry
        if exp_at > now:
            return payload
        _MEMORY_CACHE.pop(key, None)

    client = await _get_redis_client()
    if client is not None:
        try:
            raw = await client.get(key)
            if raw:
                parsed = json.loads(raw)
                _MEMORY_CACHE[key] = (now + RECOMMENDATION_CACHE_TTL_SECONDS, parsed)
                return parsed
        except Exception:
            pass
    return None


async def _cache_set(candidate_id: UUID, key: str, value: Dict[str, Any]) -> None:
    now = time.monotonic()
    uid_str = str(candidate_id)
    _MEMORY_CACHE[key] = (now + RECOMMENDATION_CACHE_TTL_SECONDS, value)
    _MEMORY_USER_KEYS.setdefault(uid_str, set()).add(key)

    # Giới hạn bộ nhớ tránh phình cache trong tiến trình dài hạn
    if len(_MEMORY_CACHE) > 500:
        oldest_key = min(_MEMORY_CACHE, key=lambda k: _MEMORY_CACHE[k][0])
        _MEMORY_CACHE.pop(oldest_key, None)

    client = await _get_redis_client()
    if client is not None:
        try:
            serialized = json.dumps(value, default=str)
            await client.setex(key, RECOMMENDATION_CACHE_TTL_SECONDS, serialized)
            await client.sadd(f"rec:keys:{uid_str}", key)
            await client.expire(f"rec:keys:{uid_str}", RECOMMENDATION_CACHE_TTL_SECONDS + 30)
        except Exception:
            pass


async def invalidate_recommendation_cache(candidate_id: Optional[UUID]) -> None:
    """Xóa toàn bộ cache gợi ý việc làm của ứng viên khi CV, Feedback, Saved/Applied thay đổi."""
    if not candidate_id:
        return
    uid_str = str(candidate_id)
    keys = _MEMORY_USER_KEYS.pop(uid_str, set())
    for k in keys:
        _MEMORY_CACHE.pop(k, None)

    prefix = f"rec:jobs:v2:{uid_str}:"
    for k in [key for key in _MEMORY_CACHE if key.startswith(prefix)]:
        _MEMORY_CACHE.pop(k, None)

    client = await _get_redis_client()
    if client is not None:
        try:
            set_key = f"rec:keys:{uid_str}"
            redis_keys = await client.smembers(set_key)
            if redis_keys:
                await client.delete(*list(redis_keys), set_key)
            else:
                await client.delete(set_key)
        except Exception:
            pass


# ==============================================================================
# 4. CANDIDATE PROFILE RESOLVER (SINGLE RESPONSIBILITY)
# ==============================================================================

@dataclass
class ResolvedCandidateProfile:
    candidate_id: UUID
    source_cv_id: Optional[str] = None
    source_cv_title: Optional[str] = None
    source_cv_type: Optional[str] = None  # UPLOADED | BUILDER | NONE
    cv_status: str = "OK"  # OK | NO_CV | TAMPERED_SKIPPED | SPARSE_CV
    tampered_warning: Optional[str] = None
    cv_data: Dict[str, Any] = field(default_factory=dict)
    cv_skills: List[str] = field(default_factory=list)
    soft_skills: List[str] = field(default_factory=list)
    cv_experiences: List[Dict[str, Any]] = field(default_factory=list)
    total_exp_years: float = 0.0
    cv_level: str = "JUNIOR"
    cv_domains: List[str] = field(default_factory=list)
    raw_text: str = ""
    preferred_districts: List[str] = field(default_factory=list)
    desired_work_modes: List[str] = field(default_factory=list)
    desired_salary_min: Optional[int] = None
    blocked_company_ids: Set[str] = field(default_factory=set)
    cv_skills_embedding: Optional[List[float]] = None
    cv_projects_embedding: Optional[List[float]] = None
    cv_domain_embedding: Optional[List[float]] = None
    available_cvs: List[Dict[str, Any]] = field(default_factory=list)


def _infer_candidate_level(
    profile_level: Optional[str],
    parsed_json: Dict[str, Any],
    total_exp_years: float,
) -> str:
    parsed_lvl = str(parsed_json.get("current_level") or parsed_json.get("level") or "").strip().upper()
    if parsed_lvl in SENIORITY_ORDER:
        return parsed_lvl
    # CandidateProfile.current_level mặc định trong DB là JUNIOR ngay cả khi chưa sửa
    prof_lvl = str(profile_level or "").strip().upper()
    if total_exp_years >= 7.0:
        return "LEAD"
    if total_exp_years >= 4.0:
        return "SENIOR"
    if total_exp_years >= 2.0:
        return "MIDDLE"
    if prof_lvl in SENIORITY_ORDER and not (prof_lvl == "JUNIOR" and total_exp_years <= 0.3):
        return prof_lvl
    if total_exp_years >= 0.8:
        return "JUNIOR"
    if total_exp_years >= 0.2:
        return "FRESHER"
    return prof_lvl if prof_lvl in SENIORITY_ORDER else "FRESHER"


class CandidateProfileResolver:
    """Chịu trách nhiệm chọn CV hợp lệ và chuẩn hóa hồ sơ ứng viên phục vụ chấm điểm."""

    async def resolve(
        self,
        db: AsyncSession,
        candidate_id: UUID,
        resume_id: Optional[UUID] = None,
    ) -> ResolvedCandidateProfile:
        user = await db.scalar(select(User).where(User.id == candidate_id))
        profile = await db.scalar(select(CandidateProfile).where(CandidateProfile.user_id == candidate_id))

        resumes = (
            await db.scalars(
                select(Resume)
                .where(Resume.candidate_id == candidate_id, Resume.is_deleted == False)
                .order_by(Resume.is_primary.desc(), Resume.created_at.desc())
            )
        ).all()

        docs = (
            await db.scalars(
                select(CVBuilderDocument)
                .where(CVBuilderDocument.candidate_id == candidate_id)
                .order_by(CVBuilderDocument.updated_at.desc())
            )
        ).all()

        docs_by_linked_resume: Dict[str, CVBuilderDocument] = {
            str(d.linked_resume_id): d for d in docs if d.linked_resume_id
        }

        available_cvs: List[Dict[str, Any]] = []
        for r in resumes:
            linked_doc = docs_by_linked_resume.get(str(r.id))
            is_builder = bool(linked_doc) or (r.file_url or "").startswith("/api/v1/cv-builder/")
            available_cvs.append({
                "id": str(r.id),
                "source_type": "BUILDER" if is_builder else "UPLOADED",
                "title": linked_doc.title if linked_doc else r.file_name,
                "is_primary": bool(r.is_primary),
                "is_tampered": bool(r.is_tampered),
                "total_exp_years": float(r.total_exp_years or 0.0),
                "updated_at": r.created_at.isoformat() if r.created_at else None,
            })

        linked_resume_ids = {str(r.id) for r in resumes}
        for d in docs:
            if d.linked_resume_id and str(d.linked_resume_id) in linked_resume_ids:
                continue
            available_cvs.append({
                "id": str(d.id),
                "source_type": "BUILDER",
                "title": d.title,
                "is_primary": False,
                "is_tampered": False,
                "total_exp_years": 0.0,
                "updated_at": d.updated_at.isoformat() if d.updated_at else None,
            })

        preferred_districts: List[str] = []
        if profile and profile.preferred_districts_hanoi:
            preferred_districts.extend(str(x) for x in profile.preferred_districts_hanoi if x)
        if user and user.district_hanoi and user.district_hanoi not in preferred_districts:
            preferred_districts.append(user.district_hanoi)

        desired_work_modes = (
            [str(w).upper() for w in profile.desired_work_modes]
            if profile and profile.desired_work_modes
            else ["ONSITE", "HYBRID"]
        )
        blocked_ids = (
            {str(cid) for cid in profile.blocked_company_ids if cid}
            if profile and profile.blocked_company_ids
            else set()
        )

        selected_resume: Optional[Resume] = None
        selected_doc: Optional[CVBuilderDocument] = None
        no_cv_status: Optional[str] = None
        primary_resume = next((r for r in resumes if r.is_primary), None)

        if resume_id is not None:
            # Nếu người dùng truyền resume_id cụ thể, kiểm tra CV thuộc quyền sở hữu
            target_resume = next((r for r in resumes if r.id == resume_id), None)
            if target_resume is None:
                target_doc = next((d for d in docs if d.id == resume_id), None)
                if target_doc and target_doc.linked_resume_id:
                    target_resume = next((r for r in resumes if r.id == target_doc.linked_resume_id), None)
                elif target_doc:
                    # Là bản nháp builder chưa tạo thành Resume chính thức
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Bản nháp CV này chưa được xuất bản và đặt làm CV Chính. Vui lòng xuất bản và đặt làm CV Chính tại trang Quản lý CV.",
                    )

            if target_resume is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Không tìm thấy CV được chọn thuộc quyền sở hữu của bạn.",
                )

            # Ràng buộc nghiêm ngặt: Tính năng Việc làm phù hợp chỉ chấp nhận CV Chính
            if not target_resume.is_primary:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Hệ thống chỉ so khớp Việc làm phù hợp với CV Chính. Vui lòng thiết lập CV này làm CV Chính tại trang Quản lý CV trước khi sử dụng.",
                )

            if target_resume.is_tampered:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="CV Chính của bạn đã bị gắn cờ bất thường (tampered) nên không thể dùng để gợi ý việc làm.",
                )
            selected_resume = target_resume
        else:
            # Không truyền resume_id -> Tự động so khớp DUY NHẤT với CV Chính
            if not resumes and not docs:
                no_cv_status = "NO_CV"
            elif primary_resume is None:
                no_cv_status = "NO_PRIMARY_CV"
            elif primary_resume.is_tampered:
                no_cv_status = "TAMPERED_SKIPPED"
            else:
                selected_resume = primary_resume

        resolved = ResolvedCandidateProfile(
            candidate_id=candidate_id,
            preferred_districts=preferred_districts,
            desired_work_modes=desired_work_modes,
            desired_salary_min=profile.desired_salary_min if profile else None,
            blocked_company_ids=blocked_ids,
            available_cvs=available_cvs,
        )

        if selected_resume is None:
            resolved.source_cv_type = "NONE"
            if no_cv_status == "TAMPERED_SKIPPED":
                resolved.cv_status = "TAMPERED_SKIPPED"
                resolved.tampered_warning = (
                    "CV Chính của bạn bị gắn cờ bất thường (tampered) nên hệ thống tạm dừng gợi ý việc làm. "
                    "Vui lòng tải lên hoặc đặt một CV hợp lệ khác làm CV Chính."
                )
            elif no_cv_status == "NO_PRIMARY_CV":
                resolved.cv_status = "NO_PRIMARY_CV"
                resolved.tampered_warning = (
                    "Bạn chưa cài đặt CV Chính. Vui lòng chọn một CV làm CV Chính tại trang Quản lý CV "
                    "để hệ thống tự động so khớp việc làm phù hợp nhất."
                )
            else:
                resolved.cv_status = "NO_CV"
                resolved.tampered_warning = (
                    "Bạn chưa có CV nào trên hệ thống. Vui lòng tạo hoặc tải lên CV để nhận gợi ý việc làm phù hợp."
                )
            return resolved

        if selected_resume is not None:
            cv_data = dict(selected_resume.parsed_json or {})
            norm_skills = [str(s) for s in (selected_resume.normalized_skills or []) if s]
            extracted = extract_all_cv_skills(cv_data)
            merged_skills = list(dict.fromkeys(norm_skills + extracted))
            raw_text = selected_resume.raw_text or ""
            total_exp = float(selected_resume.total_exp_years or 0.0)
            linked_doc = docs_by_linked_resume.get(str(selected_resume.id))

            resolved.source_cv_id = str(selected_resume.id)
            resolved.source_cv_title = linked_doc.title if linked_doc else selected_resume.file_name
            resolved.source_cv_type = (
                "BUILDER"
                if (linked_doc or (selected_resume.file_url or "").startswith("/api/v1/cv-builder/"))
                else "UPLOADED"
            )
            resolved.cv_data = cv_data
            resolved.cv_skills = merged_skills
            resolved.soft_skills = [str(s) for s in (cv_data.get("soft_skills") or []) if s]
            resolved.cv_experiences = list(cv_data.get("experience") or cv_data.get("work_experience") or [])
            resolved.total_exp_years = total_exp
            resolved.raw_text = raw_text
            resolved.cv_level = _infer_candidate_level(
                profile.current_level if profile else None,
                cv_data,
                total_exp,
            )
            resolved.cv_domains = list(
                dict.fromkeys(
                    [str(x) for x in (cv_data.get("industries") or []) if x]
                    + [str(x) for x in (cv_data.get("domain_keywords") or []) if x]
                )
            )
            if not resolved.preferred_districts and cv_data.get("location"):
                resolved.preferred_districts = [str(cv_data["location"])]

            # Lazy-backfill embedding nếu CV trong CSDL chưa được tính vector
            s_emb = _to_float_list(selected_resume.cv_skills_embedding)
            p_emb = _to_float_list(selected_resume.cv_projects_embedding)
            d_emb = _to_float_list(selected_resume.cv_domain_embedding)
            if s_emb is None or p_emb is None or d_emb is None:
                embs = await compute_resume_embeddings(cv_data, merged_skills, raw_text)
                s_emb = embs["cv_skills_embedding"]
                p_emb = embs["cv_projects_embedding"]
                d_emb = embs["cv_domain_embedding"]
                if s_emb is not None:
                    selected_resume.cv_skills_embedding = s_emb
                    selected_resume.cv_projects_embedding = p_emb
                    selected_resume.cv_domain_embedding = d_emb
                    await db.commit()

            resolved.cv_skills_embedding = s_emb
            resolved.cv_projects_embedding = p_emb
            resolved.cv_domain_embedding = d_emb

        elif selected_doc is not None:
            cv_data = dict(selected_doc.content_json or {})
            merged_skills = extract_all_cv_skills(cv_data)
            exps = list(cv_data.get("work_experience") or cv_data.get("experience") or [])
            total_exp = max(0.0, float(len(exps)) * 1.0)
            embs = await compute_resume_embeddings(cv_data, merged_skills, "")

            resolved.source_cv_id = str(selected_doc.id)
            resolved.source_cv_title = selected_doc.title
            resolved.source_cv_type = "BUILDER"
            resolved.cv_data = cv_data
            resolved.cv_skills = merged_skills
            resolved.soft_skills = [str(s) for s in (cv_data.get("soft_skills") or []) if s]
            resolved.cv_experiences = exps
            resolved.total_exp_years = total_exp
            resolved.cv_level = _infer_candidate_level(
                profile.current_level if profile else None,
                cv_data,
                total_exp,
            )
            resolved.cv_skills_embedding = embs["cv_skills_embedding"]
            resolved.cv_projects_embedding = embs["cv_projects_embedding"]
            resolved.cv_domain_embedding = embs["cv_domain_embedding"]

        if (
            len(resolved.cv_skills) < 2
            and resolved.total_exp_years <= 0.0
            and len(resolved.cv_experiences) == 0
            and len(resolved.raw_text.strip()) < 100
        ):
            resolved.cv_status = "SPARSE_CV"

        return resolved


# ==============================================================================
# 5. JOB ELIGIBILITY FILTER (SINGLE RESPONSIBILITY - HARD FILTERS)
# ==============================================================================

@dataclass
class CandidateActionState:
    applied_job_ids: Set[str] = field(default_factory=set)
    saved_job_ids: Set[str] = field(default_factory=set)
    dismissed_job_ids: Set[str] = field(default_factory=set)
    feedback_map: Dict[str, str] = field(default_factory=dict)
    liked_categories: Set[str] = field(default_factory=set)
    liked_skills: Set[str] = field(default_factory=set)


class JobEligibilityFilter:
    """Lọc tin tuyển dụng hợp lệ theo trạng thái, hạn nộp, blacklist, dismiss & UI filter."""

    async def load_candidate_action_state(
        self,
        db: AsyncSession,
        candidate_id: UUID,
    ) -> CandidateActionState:
        app_rows = (
            await db.execute(select(Application.job_id).where(Application.candidate_id == candidate_id))
        ).scalars().all()
        saved_rows = (
            await db.execute(select(SavedJob.job_id).where(SavedJob.candidate_id == candidate_id))
        ).scalars().all()
        fb_rows = (
            await db.execute(
                select(
                    RecommendationFeedback.job_id,
                    RecommendationFeedback.feedback_type,
                    Job.category,
                    Job.must_have_skills,
                )
                .join(Job, Job.id == RecommendationFeedback.job_id)
                .where(RecommendationFeedback.candidate_id == candidate_id)
            )
        ).all()

        state = CandidateActionState(
            applied_job_ids={str(jid) for jid in app_rows},
            saved_job_ids={str(jid) for jid in saved_rows},
        )
        for job_id, fb_type, cat, must_skills in fb_rows:
            jid_str = str(job_id)
            state.feedback_map[jid_str] = fb_type
            if fb_type == "DISMISS":
                state.dismissed_job_ids.add(jid_str)
            elif fb_type == "THUMBS_UP":
                if cat:
                    state.liked_categories.add(str(cat).lower())
                for sk in (must_skills or []):
                    state.liked_skills.add(str(sk).lower())
        return state

    async def fetch_eligible_jobs(
        self,
        db: AsyncSession,
        profile: ResolvedCandidateProfile,
        action_state: CandidateActionState,
        *,
        keyword: Optional[str] = None,
        districts_hanoi: Optional[List[str]] = None,
        levels: Optional[List[str]] = None,
        work_modes: Optional[List[str]] = None,
        skills: Optional[List[str]] = None,
        min_salary_million: Optional[int] = None,
        max_salary_million: Optional[int] = None,
        is_negotiable_only: bool = False,
        categories: Optional[List[str]] = None,
        employment_types: Optional[List[str]] = None,
        posted_within_days: Optional[int] = None,
        min_experience_years: Optional[float] = None,
        max_experience_years: Optional[float] = None,
        exclude_applied: bool = False,
    ) -> List[Dict[str, Any]]:
        conditions = build_job_filter_conditions(
            keyword=keyword,
            districts_hanoi=districts_hanoi,
            levels=levels,
            work_modes=work_modes,
            skills=skills,
            min_salary_million=min_salary_million,
            max_salary_million=max_salary_million,
            is_negotiable_only=is_negotiable_only,
            categories=categories,
            employment_types=employment_types,
            posted_within_days=posted_within_days,
            min_experience_years=min_experience_years,
            max_experience_years=max_experience_years,
        )

        now_utc = datetime.now(timezone.utc)
        conditions.append(or_(Job.deadline_at.is_(None), Job.deadline_at >= now_utc))

        if profile.blocked_company_ids:
            blocked_uuids = []
            for cid in profile.blocked_company_ids:
                try:
                    blocked_uuids.append(UUID(cid))
                except ValueError:
                    continue
            if blocked_uuids:
                conditions.append(~Company.id.in_(blocked_uuids))

        if action_state.dismissed_job_ids:
            dismiss_uuids = []
            for jid in action_state.dismissed_job_ids:
                try:
                    dismiss_uuids.append(UUID(jid))
                except ValueError:
                    continue
            if dismiss_uuids:
                conditions.append(~Job.id.in_(dismiss_uuids))

        if exclude_applied and action_state.applied_job_ids:
            applied_uuids = []
            for jid in action_state.applied_job_ids:
                try:
                    applied_uuids.append(UUID(jid))
                except ValueError:
                    continue
            if applied_uuids:
                conditions.append(~Job.id.in_(applied_uuids))

        stmt = (
            select(
                Job.id.label("job_id"),
                Job.title,
                Job.level,
                Job.work_mode,
                Job.district_hanoi,
                Job.salary_min,
                Job.salary_max,
                Job.min_experience_years,
                Job.must_have_skills,
                Job.nice_to_have_skills,
                Job.created_at,
                Job.description,
                Job.requirements,
                Job.benefits,
                Job.work_address_detail,
                Job.work_time,
                Job.education_level,
                Job.employment_type,
                Job.deadline,
                Job.deadline_at,
                Job.category,
                Job.is_salary_negotiable,
                Job.scoring_weights,
                Job.jd_skills_embedding,
                Job.jd_projects_embedding,
                Job.jd_domain_embedding,
                Company.id.label("company_id"),
                Company.name.label("company_name"),
                Company.logo_url.label("company_logo"),
                Company.company_type,
                Company.is_verified.label("company_verified"),
            )
            .join(Company, Job.company_id == Company.id)
            .where(*conditions)
            .order_by(Company.is_verified.desc(), Job.created_at.desc())
            .limit(STAGE1_POOL_LIMIT)
        )

        rows = (await db.execute(stmt)).all()
        eligible: List[Dict[str, Any]] = []
        jobs_needing_backfill: List[UUID] = []

        for row in rows:
            item = dict(row._mapping)
            if is_job_expired(item.get("deadline_at"), item.get("deadline"), now_utc):
                continue
            if item.get("jd_skills_embedding") is None:
                jobs_needing_backfill.append(item["job_id"])
            eligible.append(item)

        # Lazy-heal embedding cho các job chưa từng được vector hóa
        if jobs_needing_backfill:
            job_objs = (
                await db.scalars(select(Job).where(Job.id.in_(jobs_needing_backfill)))
            ).all()
            job_map = {str(j.id): j for j in job_objs}
            for item in eligible:
                jid_str = str(item["job_id"])
                if jid_str in job_map and item.get("jd_skills_embedding") is None:
                    j_obj = job_map[jid_str]
                    embs = await compute_job_embeddings(
                        title=j_obj.title,
                        level=j_obj.level,
                        category=j_obj.category,
                        must_have_skills=j_obj.must_have_skills or [],
                        nice_to_have_skills=j_obj.nice_to_have_skills or [],
                        description=j_obj.description or "",
                        requirements=j_obj.requirements or "",
                        company_name=item.get("company_name") or "",
                        company_type=item.get("company_type") or "",
                    )
                    j_obj.jd_skills_embedding = embs["jd_skills_embedding"]
                    j_obj.jd_projects_embedding = embs["jd_projects_embedding"]
                    j_obj.jd_domain_embedding = embs["jd_domain_embedding"]
                    if not j_obj.deadline_at and j_obj.deadline:
                        j_obj.deadline_at = parse_deadline_to_utc(j_obj.deadline)
                    item["jd_skills_embedding"] = embs["jd_skills_embedding"]
                    item["jd_projects_embedding"] = embs["jd_projects_embedding"]
                    item["jd_domain_embedding"] = embs["jd_domain_embedding"]
            await db.commit()

        return eligible


# ==============================================================================
# 6. STRATEGY PATTERN - 7 TIÊU CHÍ ĐỐI SOÁT ĐA CHIỀU
# ==============================================================================

@dataclass
class ScoringContext:
    profile: ResolvedCandidateProfile
    job: Dict[str, Any]
    action_state: CandidateActionState
    stage1_similarity: float = 0.0
    matched_skills: List[str] = field(default_factory=list)
    missing_skills: List[str] = field(default_factory=list)
    has_any_skill_signal: bool = True
    underqualified_gap: int = 0
    best_commute_summary: str = ""


class ScoringCriterion(Protocol):
    name: str
    base_weight: float

    def score(self, ctx: ScoringContext) -> float:
        ...


def _skill_in_cv_or_text(req: str, cv_skills_lower: Sequence[str], cv_text_lower: str) -> bool:
    req_norm = req.lower().strip()
    if not req_norm:
        return False
    if any(
        req_norm == cs or (len(req_norm) >= 2 and (req_norm in cs or cs in req_norm))
        for cs in cv_skills_lower
    ):
        return True
    if len(req_norm) >= 2:
        pattern = rf"(?<![a-z0-9]){re.escape(req_norm)}(?![a-z0-9])"
        return bool(re.search(pattern, cv_text_lower))
    return False


class SkillCriterion:
    """Tiêu chí Kỹ năng (0.30): Kết hợp evaluate_skill_pillar và đối chiếu trực tiếp CV + tech sibling."""

    name = "skill"
    base_weight = 0.30

    def score(self, ctx: ScoringContext) -> float:
        must_have = [str(s) for s in (ctx.job.get("must_have_skills") or []) if str(s).strip()]
        nice_have = [str(s) for s in (ctx.job.get("nice_to_have_skills") or []) if str(s).strip()]

        if not must_have and not nice_have:
            ctx.has_any_skill_signal = bool(ctx.profile.cv_skills)
            return 0.65 if ctx.profile.cv_skills else 0.30

        cv_skills = ctx.profile.cv_skills
        cv_skills_lower = [s.lower().strip() for s in cv_skills]
        cv_text_lower = " ".join([ctx.profile.raw_text or "", json.dumps(ctx.profile.cv_experiences, ensure_ascii=False)]).lower()

        pillar_score, _, commercial_matched, _ = evaluate_skill_pillar(
            cv_skills=cv_skills,
            job_must_have=must_have,
            job_nice_to_have=nice_have,
            cv_experiences=ctx.profile.cv_experiences,
        )
        commercial_lower = {s.lower() for s in commercial_matched}

        matched_ordered: List[str] = []
        missing_ordered: List[str] = []
        points = 0.0
        max_points = 0.0
        any_signal = False

        for req in must_have:
            max_points += 1.0
            req_l = req.lower().strip()
            if req_l in commercial_lower:
                points += 1.0
                matched_ordered.append(req)
                any_signal = True
            elif _skill_in_cv_or_text(req, cv_skills_lower, cv_text_lower):
                points += 0.80
                matched_ordered.append(req)
                any_signal = True
            elif any(are_sibling_skills(req, cs) for cs in cv_skills):
                points += 0.45
                any_signal = True
                missing_ordered.append(req)
            else:
                missing_ordered.append(req)

        for req in nice_have:
            max_points += 0.35
            if _skill_in_cv_or_text(req, cv_skills_lower, cv_text_lower):
                points += 0.35
                if req not in matched_ordered:
                    matched_ordered.append(req)
                any_signal = True

        ctx.matched_skills = matched_ordered[:6]
        ctx.missing_skills = missing_ordered[:5]
        ctx.has_any_skill_signal = any_signal if must_have else True

        if max_points <= 0.0:
            return 0.60

        direct_ratio = min(1.0, points / max_points)
        if not any_signal:
            return 0.0
        # Hòa trộn nhẹ với điểm đánh giá thực chiến của Bar Raiser (khi có matched commercial)
        pillar_norm = max(0.0, (pillar_score - 35.0) / 65.0)
        return max(0.0, min(1.0, 0.75 * direct_ratio + 0.25 * pillar_norm))


class SemanticCriterion:
    """Tiêu chí Ngữ nghĩa Multi-Vector (0.20): Kết hợp Cosine 3 vector + tín hiệu từ khóa JD."""

    name = "semantic"
    base_weight = 0.20

    def score(self, ctx: ScoringContext) -> float:
        p = ctx.profile
        j = ctx.job

        sim_s = compute_cosine_similarity(p.cv_skills_embedding, j.get("jd_skills_embedding"))
        sim_p = compute_cosine_similarity(p.cv_projects_embedding, j.get("jd_projects_embedding"))
        sim_d = compute_cosine_similarity(p.cv_domain_embedding, j.get("jd_domain_embedding"))

        weighted_sim = 0.50 * sim_s + 0.30 * sim_p + 0.20 * sim_d
        # Hiệu chuẩn dải cosine thực tế của gemini-embedding-001 (~0.32 - 0.82)
        calibrated = max(0.0, min(1.0, (weighted_sim - 0.30) / 0.50))

        # Bảo vệ khi offline fallback embedding (hash vector) bằng lexical token overlap nhẹ
        jd_tokens = set(
            re.findall(
                r"[a-z0-9\+\.#]{2,}",
                f"{j.get('title', '')} {j.get('description', '')[:800]} {j.get('requirements', '')[:800]}".lower(),
            )
        )
        cv_tokens = set(
            re.findall(
                r"[a-z0-9\+\.#]{2,}",
                f"{' '.join(p.cv_skills)} {' '.join(p.cv_domains)} {p.raw_text[:800]}".lower(),
            )
        )
        overlap_ratio = 0.0
        if jd_tokens and cv_tokens:
            common = jd_tokens & cv_tokens
            overlap_ratio = min(1.0, len(common) / max(6.0, min(len(jd_tokens), 20.0)))

        return max(0.0, min(1.0, 0.70 * calibrated + 0.30 * overlap_ratio))


class ExperienceCriterion:
    """Tiêu chí Kinh nghiệm (0.20): Tái sử dụng evaluate_experience_pillar."""

    name = "experience"
    base_weight = 0.20

    def score(self, ctx: ScoringContext) -> float:
        raw_score = evaluate_experience_pillar(
            cv_years=ctx.profile.total_exp_years,
            job_min_years=float(ctx.job.get("min_experience_years") or 0.0),
            job_level=str(ctx.job.get("level") or "MIDDLE"),
            cv_level=ctx.profile.cv_level,
        )
        return max(0.0, min(1.0, raw_score / 100.0))


class SeniorityCriterion:
    """Tiêu chí Cấp bậc (0.10): Đối chiếu bậc nghề nghiệp chuẩn."""

    name = "seniority"
    base_weight = 0.10

    def score(self, ctx: ScoringContext) -> float:
        cv_rank = SENIORITY_ORDER.get(ctx.profile.cv_level.upper(), 2)
        job_lvl = str(ctx.job.get("level") or "MIDDLE").upper().strip()
        job_rank = SENIORITY_ORDER.get(job_lvl, 3)

        under_gap = job_rank - cv_rank
        ctx.underqualified_gap = under_gap
        abs_gap = abs(under_gap)

        if abs_gap == 0:
            return 1.0
        if under_gap > 0:
            # Ứng viên thiếu cấp bậc so với tin tuyển dụng
            return {1: 0.72, 2: 0.40}.get(under_gap, 0.15)
        # Ứng viên dư cấp bậc (overqualified) bị trừ nhẹ hơn
        return {1: 0.80, 2: 0.58}.get(abs_gap, 0.40)


class CategoryCriterion:
    """Tiêu chí Ngành nghề / Lĩnh vực (0.08): Chuẩn hóa theo CATEGORY_ALIASES."""

    name = "category"
    base_weight = 0.08

    def score(self, ctx: ScoringContext) -> float:
        job_cat = str(ctx.job.get("category") or "").strip().lower()
        job_title = str(ctx.job.get("title") or "").strip().lower()
        cv_context = " ".join(
            [
                str(ctx.profile.cv_data.get("target_role") or ""),
                " ".join(ctx.profile.cv_domains),
                " ".join(ctx.profile.cv_skills[:12]),
            ]
        ).lower()

        if not job_cat:
            return 0.60

        # Kiểm tra từ khóa ngành nghề khớp trực tiếp trong hồ sơ/CV
        for canonical, aliases in CATEGORY_ALIASES.items():
            alias_lower = [a.lower() for a in aliases]
            job_matches_group = canonical.lower() in job_cat or any(a in job_cat or a in job_title for a in alias_lower)
            if job_matches_group:
                if canonical.lower() in cv_context or any(a in cv_context for a in alias_lower):
                    return 1.0

        # Fallback: nếu tin là IT - Phần mềm và CV có kỹ năng công nghệ
        if "it" in job_cat or "phần mềm" in job_cat:
            return 0.72 if ctx.profile.cv_skills else 0.45
        return 0.45


class LocationCriterion:
    """Tiêu chí Địa điểm tại Hà Nội (0.07): Tái sử dụng evaluate_hanoi_commute_score."""

    name = "location"
    base_weight = 0.07

    def score(self, ctx: ScoringContext) -> float:
        work_mode = str(ctx.job.get("work_mode") or "ONSITE").upper()
        job_district = str(ctx.job.get("district_hanoi") or "")
        if work_mode == "REMOTE":
            ctx.best_commute_summary = "Làm việc từ xa (Remote)"
            return 1.0

        districts = ctx.profile.preferred_districts or ["Cầu Giấy"]
        best_score = 0.0
        best_summary = ""
        for dist in districts:
            res = evaluate_hanoi_commute_score(
                cand_district_raw=dist,
                is_in_hanoi=True,
                job_district_raw=job_district,
                work_mode=work_mode,
            )
            sc = float(res.get("score") or 0.0)
            if sc > best_score:
                best_score = sc
                best_summary = str(res.get("summary") or "")
        ctx.best_commute_summary = best_summary
        return max(0.0, min(1.0, best_score / 100.0))


class EducationCriterion:
    """Tiêu chí Học vấn (0.05): Tái sử dụng evaluate_education_pillar."""

    name = "education"
    base_weight = 0.05

    def score(self, ctx: ScoringContext) -> float:
        raw_score = evaluate_education_pillar(
            cv_data=ctx.profile.cv_data,
            job_edu_req=str(ctx.job.get("education_level") or "Đại học trở lên"),
        )
        return max(0.0, min(1.0, raw_score / 100.0))


# ==============================================================================
# 7. RECOMMENDATION ORCHESTRATOR (TWO-STAGE FUNNEL + XAI EXPLAINABILITY)
# ==============================================================================

DEFAULT_CRITERIA: Tuple[ScoringCriterion, ...] = (
    SkillCriterion(),
    SemanticCriterion(),
    ExperienceCriterion(),
    SeniorityCriterion(),
    CategoryCriterion(),
    LocationCriterion(),
    EducationCriterion(),
)


def _compute_adaptive_weights(profile: ResolvedCandidateProfile, job: Dict[str, Any]) -> Dict[str, float]:
    base = dict(ENTRY_LEVEL_WEIGHTS if profile.cv_level in ("INTERN", "FRESHER") or profile.total_exp_years <= 0.8 else BASE_CRITERIA_WEIGHTS)
    jw = job.get("scoring_weights")
    if isinstance(jw, dict) and jw:
        # Cho phép cấu hình trọng số từ phía NTD điều chỉnh nhẹ (+/- 25% ảnh hưởng)
        mapped = {
            "skill": float(jw.get("skill", 0.40)),
            "experience": float(jw.get("exp", 0.30)),
            "location": float(jw.get("location", 0.15)),
            "education": float(jw.get("edu", 0.15)),
        }
        total_jw = sum(mapped.values())
        if total_jw > 0:
            for k, val in mapped.items():
                norm_val = (val / total_jw) * 0.62  # Phần chiếm bởi 4 nhóm gốc
                base[k] = 0.75 * base[k] + 0.25 * norm_val
    total = sum(base.values()) or 1.0
    return {k: v / total for k, v in base.items()}


def _build_xai_match_reason(
    ctx: ScoringContext,
    breakdown_100: Dict[str, float],
    match_pct: float,
) -> str:
    parts: List[str] = []
    if ctx.matched_skills:
        shown = ", ".join(ctx.matched_skills[:3])
        extra = f" (+{len(ctx.matched_skills) - 3})" if len(ctx.matched_skills) > 3 else ""
        parts.append(f"Khớp {shown}{extra}")
    elif not ctx.has_any_skill_signal and ctx.job.get("must_have_skills"):
        missing = ", ".join(ctx.missing_skills[:2])
        parts.append(f"Cần bổ sung kỹ năng lõi ({missing})")

    if breakdown_100.get("experience", 0.0) >= 80.0:
        min_exp = float(ctx.job.get("min_experience_years") or 0.0)
        if min_exp > 0:
            parts.append(f"Đáp ứng yêu cầu {min_exp:g}+ năm kinh nghiệm")
        else:
            parts.append("Phù hợp mức kinh nghiệm hiện tại")

    if breakdown_100.get("location", 0.0) >= 85.0:
        wm = str(ctx.job.get("work_mode") or "ONSITE").upper()
        dist = ctx.job.get("district_hanoi") or "Hà Nội"
        parts.append("Làm việc từ xa (Remote)" if wm == "REMOTE" else f"Thuận tiện di chuyển tại {dist}")

    if not parts:
        parts.append(f"Tương đồng tổng thể {round(match_pct)}% với hồ sơ của bạn")
    return " · ".join(parts[:3])


def _serialize_job_item(
    job: Dict[str, Any],
    action_state: CandidateActionState,
    match_percentage: Optional[float] = None,
    matched_skills: Optional[List[str]] = None,
    missing_skills: Optional[List[str]] = None,
    score_breakdown: Optional[Dict[str, float]] = None,
    match_reason: Optional[str] = None,
) -> Dict[str, Any]:
    jid_str = str(job["job_id"])
    created_at = job.get("created_at")
    deadline_at = job.get("deadline_at")
    return {
        "job_id": jid_str,
        "title": job.get("title"),
        "level": job.get("level"),
        "work_mode": job.get("work_mode"),
        "district_hanoi": job.get("district_hanoi"),
        "salary_min": job.get("salary_min"),
        "salary_max": job.get("salary_max"),
        "min_experience_years": job.get("min_experience_years"),
        "must_have_skills": job.get("must_have_skills") or [],
        "nice_to_have_skills": job.get("nice_to_have_skills") or [],
        "created_at": created_at.isoformat() if hasattr(created_at, "isoformat") else created_at,
        "description": job.get("description"),
        "requirements": job.get("requirements"),
        "benefits": job.get("benefits"),
        "work_address_detail": job.get("work_address_detail"),
        "work_time": job.get("work_time"),
        "education_level": job.get("education_level"),
        "employment_type": job.get("employment_type"),
        "deadline": job.get("deadline"),
        "deadline_at": deadline_at.isoformat() if hasattr(deadline_at, "isoformat") else deadline_at,
        "category": job.get("category"),
        "is_salary_negotiable": bool(job.get("is_salary_negotiable")),
        "company_id": str(job["company_id"]) if job.get("company_id") else None,
        "company_name": job.get("company_name"),
        "company_logo": job.get("company_logo"),
        "company_type": job.get("company_type"),
        "company_verified": bool(job.get("company_verified")),
        "match_percentage": match_percentage,
        "matched_skills": matched_skills or [],
        "missing_skills": missing_skills or [],
        "score_breakdown": score_breakdown or {},
        "match_reason": match_reason,
        "is_applied": jid_str in action_state.applied_job_ids,
        "is_saved": jid_str in action_state.saved_job_ids,
        "user_feedback": action_state.feedback_map.get(jid_str),
    }


class RecommendationOrchestrator:
    """Điều phối toàn bộ luồng gợi ý việc làm theo mô hình Two-Stage Funnel."""

    def __init__(
        self,
        resolver: Optional[CandidateProfileResolver] = None,
        eligibility_filter: Optional[JobEligibilityFilter] = None,
        criteria: Sequence[ScoringCriterion] = DEFAULT_CRITERIA,
    ):
        self.resolver = resolver or CandidateProfileResolver()
        self.eligibility_filter = eligibility_filter or JobEligibilityFilter()
        self.criteria = criteria

    async def recommend_jobs(
        self,
        db: AsyncSession,
        candidate_id: UUID,
        *,
        resume_id: Optional[UUID] = None,
        keyword: Optional[str] = None,
        districts_hanoi: Optional[List[str]] = None,
        levels: Optional[List[str]] = None,
        work_modes: Optional[List[str]] = None,
        skills: Optional[List[str]] = None,
        min_salary_million: Optional[int] = None,
        max_salary_million: Optional[int] = None,
        is_negotiable_only: bool = False,
        categories: Optional[List[str]] = None,
        employment_types: Optional[List[str]] = None,
        posted_within_days: Optional[int] = None,
        min_experience_years: Optional[float] = None,
        max_experience_years: Optional[float] = None,
        exclude_applied: bool = False,
        page: int = 1,
        page_size: int = 12,
    ) -> Dict[str, Any]:
        filter_payload = {
            "resume_id": str(resume_id) if resume_id else None,
            "keyword": keyword,
            "districts_hanoi": sorted(districts_hanoi) if districts_hanoi else None,
            "levels": sorted(levels) if levels else None,
            "work_modes": sorted(work_modes) if work_modes else None,
            "skills": sorted(skills) if skills else None,
            "min_salary_million": min_salary_million,
            "max_salary_million": max_salary_million,
            "is_negotiable_only": is_negotiable_only,
            "categories": sorted(categories) if categories else None,
            "employment_types": sorted(employment_types) if employment_types else None,
            "posted_within_days": posted_within_days,
            "min_experience_years": min_experience_years,
            "max_experience_years": max_experience_years,
            "exclude_applied": exclude_applied,
        }
        cache_key = _build_cache_key(candidate_id, filter_payload)
        cached = await _cache_get(cache_key)
        if cached is not None:
            return self._paginate_response(cached, page, page_size)

        profile = await self.resolver.resolve(db, candidate_id=candidate_id, resume_id=resume_id)
        action_state = await self.eligibility_filter.load_candidate_action_state(db, candidate_id)
        eligible_jobs = await self.eligibility_filter.fetch_eligible_jobs(
            db,
            profile,
            action_state,
            keyword=keyword,
            districts_hanoi=districts_hanoi,
            levels=levels,
            work_modes=work_modes,
            skills=skills,
            min_salary_million=min_salary_million,
            max_salary_million=max_salary_million,
            is_negotiable_only=is_negotiable_only,
            categories=categories,
            employment_types=employment_types,
            posted_within_days=posted_within_days,
            min_experience_years=min_experience_years,
            max_experience_years=max_experience_years,
            exclude_applied=exclude_applied,
        )

        has_ui_filters = any([
            bool(keyword and keyword.strip()),
            bool(districts_hanoi),
            bool(levels),
            bool(work_modes),
            bool(skills),
            min_salary_million is not None,
            max_salary_million is not None,
            is_negotiable_only,
            bool(categories),
            bool(employment_types),
            posted_within_days is not None,
            min_experience_years is not None,
            max_experience_years is not None,
        ])

        if profile.cv_status in ("NO_CV", "NO_PRIMARY_CV") or (profile.cv_status == "TAMPERED_SKIPPED" and profile.source_cv_id is None):
            # Chỉ hiển thị các việc làm có độ phù hợp > 70%, nên khi chưa có CV chính hợp lệ danh sách rỗng
            full_payload = {
                "source_cv_id": None,
                "source_cv_title": None,
                "source_cv_type": "NONE",
                "cv_status": profile.cv_status,
                "tampered_warning": profile.tampered_warning,
                "fallback_mode": "NO_PRIMARY_CV" if profile.cv_status == "NO_PRIMARY_CV" else "NO_CV",
                "available_cvs": profile.available_cvs,
                "all_items": [],
            }
            await _cache_set(candidate_id, cache_key, full_payload)
            return self._paginate_response(full_payload, page, page_size)

        # Stage 1: Coarse ranking trên 150 việc làm bằng vector + độ phủ kỹ năng sơ bộ (lấy tối đa 60 ứng viên Stage 2)
        stage1_ranked: List[Tuple[float, Dict[str, Any]]] = []
        cv_skills_set = {s.lower() for s in profile.cv_skills}
        for job in eligible_jobs:
            sim_s = compute_cosine_similarity(profile.cv_skills_embedding, job.get("jd_skills_embedding"))
            must = {str(s).lower() for s in (job.get("must_have_skills") or [])}
            lex = (len(cv_skills_set & must) / max(1, len(must))) if must else 0.3
            coarse = 0.65 * sim_s + 0.35 * lex
            stage1_ranked.append((coarse, job))

        stage1_ranked.sort(key=lambda pair: pair[0], reverse=True)
        stage2_candidates = stage1_ranked[:60]

        # Stage 2: Fine-grained Multi-Criteria Scoring (7 tiêu chí)
        scored_items: List[Tuple[Tuple[float, float, int], Dict[str, Any]]] = []
        for coarse, job in stage2_candidates:
            ctx = ScoringContext(
                profile=profile,
                job=job,
                action_state=action_state,
                stage1_similarity=coarse,
            )
            weights = _compute_adaptive_weights(profile, job)
            breakdown_100: Dict[str, float] = {}
            total_01 = 0.0
            for criterion in self.criteria:
                val01 = criterion.score(ctx)
                breakdown_100[criterion.name] = round(val01 * 100.0, 1)
                total_01 += weights.get(criterion.name, criterion.base_weight) * val01

            match_pct = total_01 * 100.0

            # Hiệu chỉnh nhẹ theo mức lương kỳ vọng & tín hiệu feedback cá nhân hóa
            if (
                profile.desired_salary_min
                and not job.get("is_salary_negotiable")
                and job.get("salary_max") is not None
                and int(job["salary_max"]) > 0
                and int(job["salary_max"]) < int(profile.desired_salary_min)
            ):
                match_pct -= 4.0

            jid_str = str(job["job_id"])
            fb = action_state.feedback_map.get(jid_str)
            if fb == "THUMBS_UP":
                match_pct += 4.0
            elif fb == "THUMBS_DOWN":
                match_pct -= 12.0
            elif action_state.liked_categories or action_state.liked_skills:
                jcat = str(job.get("category") or "").lower()
                j_skills_l = {str(s).lower() for s in (job.get("must_have_skills") or [])}
                if (jcat and jcat in action_state.liked_categories) or (j_skills_l & action_state.liked_skills):
                    match_pct += 2.5

            # Áp dụng Quality Gates chống False Positive
            if job.get("must_have_skills") and not ctx.has_any_skill_signal:
                match_pct = min(match_pct, 45.0)
            if ctx.underqualified_gap >= 3:
                match_pct = min(match_pct, 55.0)

            match_pct = round(max(0.0, min(99.0, match_pct)), 0)
            reason = _build_xai_match_reason(ctx, breakdown_100, match_pct)
            serialized = _serialize_job_item(
                job,
                action_state,
                match_percentage=match_pct,
                matched_skills=ctx.matched_skills,
                missing_skills=ctx.missing_skills,
                score_breakdown=breakdown_100,
                match_reason=reason,
            )

            created_dt = job.get("created_at")
            created_ts = _ensure_utc(created_dt).timestamp() if isinstance(created_dt, datetime) else 0.0
            sort_key = (
                -float(match_pct),
                -created_ts,
                -int(bool(job.get("company_verified"))),
            )
            scored_items.append((sort_key, serialized))

        scored_items.sort(key=lambda pair: pair[0])
        all_scored = [pair[1] for pair in scored_items]

        # Chỉ giữ lại các công việc có tỷ lệ phù hợp > 70%
        final_items = [
            it
            for it in all_scored
            if (it.get("match_percentage") or 0) > MIN_RECOMMENDED_MATCH_PERCENT
        ]
        if not final_items:
            fallback_mode = "NO_MATCH"
        elif has_ui_filters:
            fallback_mode = "FILTERED"
        else:
            fallback_mode = "NONE"

        full_payload = {
            "source_cv_id": profile.source_cv_id,
            "source_cv_title": profile.source_cv_title,
            "source_cv_type": profile.source_cv_type,
            "cv_status": profile.cv_status,
            "tampered_warning": profile.tampered_warning,
            "fallback_mode": fallback_mode,
            "available_cvs": profile.available_cvs,
            "all_items": final_items,
        }
        await _cache_set(candidate_id, cache_key, full_payload)
        return self._paginate_response(full_payload, page, page_size)

    def _paginate_response(
        self,
        payload: Dict[str, Any],
        page: int,
        page_size: int,
    ) -> Dict[str, Any]:
        safe_page = max(1, page)
        safe_size = max(1, min(50, page_size))
        all_items: List[Dict[str, Any]] = payload.get("all_items") or []
        total = len(all_items)
        start = (safe_page - 1) * safe_size
        paged = all_items[start : start + safe_size]
        return {
            "page": safe_page,
            "page_size": safe_size,
            "total": total,
            "source_cv_id": payload.get("source_cv_id"),
            "source_cv_title": payload.get("source_cv_title"),
            "source_cv_type": payload.get("source_cv_type"),
            "cv_status": payload.get("cv_status"),
            "tampered_warning": payload.get("tampered_warning"),
            "fallback_mode": payload.get("fallback_mode"),
            "available_cvs": payload.get("available_cvs") or [],
            "items": paged,
        }


# ==============================================================================
# 8. FEEDBACK SERVICE (THUMBS_UP / THUMBS_DOWN / DISMISS / UNDO)
# ==============================================================================

async def submit_recommendation_feedback(
    db: AsyncSession,
    candidate_id: UUID,
    job_id: UUID,
    feedback_type: str,
    reason: Optional[str] = None,
    resume_id: Optional[UUID] = None,
) -> Dict[str, Any]:
    """Lưu phản hồi của ứng viên về mức độ phù hợp của việc làm gợi ý và xóa cache."""
    fb_upper = (feedback_type or "").strip().upper()
    if fb_upper not in VALID_FEEDBACK_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Loại phản hồi không hợp lệ. Chỉ chấp nhận: {', '.join(sorted(VALID_FEEDBACK_TYPES))}.",
        )

    job_exists = await db.scalar(select(Job.id).where(Job.id == job_id))
    if not job_exists:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy tin tuyển dụng.")

    if resume_id is not None:
        owned_resume = await db.scalar(
            select(Resume.id).where(Resume.id == resume_id, Resume.candidate_id == candidate_id)
        )
        if not owned_resume:
            resume_id = None

    existing = await db.scalar(
        select(RecommendationFeedback).where(
            RecommendationFeedback.candidate_id == candidate_id,
            RecommendationFeedback.job_id == job_id,
        )
    )
    now_utc = datetime.now(timezone.utc)
    if existing:
        existing.feedback_type = fb_upper
        existing.reason = reason.strip()[:100] if reason else None
        if resume_id is not None:
            existing.resume_id = resume_id
        existing.updated_at = now_utc
        fb_record = existing
    else:
        fb_record = RecommendationFeedback(
            candidate_id=candidate_id,
            job_id=job_id,
            resume_id=resume_id,
            feedback_type=fb_upper,
            reason=reason.strip()[:100] if reason else None,
            created_at=now_utc,
            updated_at=now_utc,
        )
        db.add(fb_record)

    await db.commit()
    await db.refresh(fb_record)
    await invalidate_recommendation_cache(candidate_id)

    return {
        "id": str(fb_record.id),
        "job_id": str(fb_record.job_id),
        "feedback_type": fb_record.feedback_type,
        "reason": fb_record.reason,
        "updated_at": fb_record.updated_at.isoformat() if fb_record.updated_at else None,
    }


async def delete_recommendation_feedback(
    db: AsyncSession,
    candidate_id: UUID,
    job_id: UUID,
) -> Dict[str, Any]:
    """Gỡ bỏ phản hồi (hỗ trợ Undo Dismiss) và làm mới cache."""
    res = await db.execute(
        delete(RecommendationFeedback).where(
            RecommendationFeedback.candidate_id == candidate_id,
            RecommendationFeedback.job_id == job_id,
        )
    )
    await db.commit()
    await invalidate_recommendation_cache(candidate_id)
    return {
        "job_id": str(job_id),
        "deleted": (res.rowcount or 0) > 0,
    }


_DEFAULT_ORCHESTRATOR = RecommendationOrchestrator()


async def get_recommended_jobs(
    db: AsyncSession,
    candidate_id: UUID,
    **kwargs: Any,
) -> Dict[str, Any]:
    """Hàm façade gọn nhẹ cho API layer gọi vào RecommendationOrchestrator."""
    return await _DEFAULT_ORCHESTRATOR.recommend_jobs(db, candidate_id=candidate_id, **kwargs)
