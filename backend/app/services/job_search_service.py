from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any
from uuid import UUID
from sqlalchemy import select, or_, and_, func
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.models.job import Job, SavedJob
from backend.app.models.company import Company
from backend.app.models.resume import Resume

CATEGORY_ALIASES: Dict[str, List[str]] = {
    "IT - Phần mềm": ["IT - Phần mềm", "Software", "Developer", "Lập trình"],
    "Trí tuệ nhân tạo (AI / Machine Learning)": ["AI", "Machine Learning", "Trí tuệ nhân tạo", "LLM", "NLP", "Deep Learning"],
    "Lập trình viên Backend": ["Backend", "Back-end", "Back End"],
    "Lập trình viên Frontend": ["Frontend", "Front-end", "Front End", "React", "Vue", "Angular"],
    "Fullstack Developer": ["Fullstack", "Full-Stack", "Full - Stack", "Full Stack"],
    "Lập trình viên Mobile": ["Mobile", "Android", "iOS", "Flutter", "React Native"],
    "DevOps / Cloud Engineer": ["DevOps", "Cloud", "SRE", "AWS", "Kubernetes"],
    "Data Engineer / Phân tích dữ liệu": ["Data", "ETL", "BI", "Analytics"],
    "QA / QC / Software Tester": ["QA", "QC", "Tester", "Automation Test"],
    "Quản trị hệ thống & Bảo mật": ["Security", "Cyber", "System Admin", "Network", "An toàn thông tin"],
}


def build_job_filter_conditions(
    keyword: Optional[str] = None,
    districts_hanoi: Optional[List[str]] = None,
    ward: Optional[str] = None,
    levels: Optional[List[str]] = None,
    work_modes: Optional[List[str]] = None,
    skills: Optional[List[str]] = None,
    min_salary_million: Optional[int] = None,
    max_salary_million: Optional[int] = None,
    is_negotiable_only: Optional[bool] = None,
    categories: Optional[List[str]] = None,
    employment_types: Optional[List[str]] = None,
    posted_within_days: Optional[int] = None,
    min_experience_years: Optional[float] = None,
    max_experience_years: Optional[float] = None,
    saved_only_candidate_id: Optional[UUID] = None,
) -> List[Any]:
    """Xây dựng danh sách điều kiện lọc chuẩn dùng chung cho tìm kiếm và đề xuất việc làm (DRY)."""
    base_conditions: List[Any] = [Job.status == "PUBLISHED"]

    # Chỉ hiển thị các job chưa hết hạn cho ứng viên khi tìm kiếm/xem danh sách
    now_utc = datetime.now(timezone.utc)
    if saved_only_candidate_id is None:
        base_conditions.append(or_(Job.deadline_at.is_(None), Job.deadline_at >= now_utc))

    if saved_only_candidate_id is not None:
        base_conditions.append(
            Job.id.in_(
                select(SavedJob.job_id).where(SavedJob.candidate_id == saved_only_candidate_id)
            )
        )

    if keyword and keyword.strip():
        kw = keyword.strip()
        base_conditions.append(
            or_(
                Job.title.ilike(f"%{kw}%"),
                Company.name.ilike(f"%{kw}%"),
                Job.category.ilike(f"%{kw}%"),
            )
        )

    if districts_hanoi:
        clean_districts = []
        loc_clauses = []
        for d in districts_hanoi:
            clean_d = (d or "").strip()
            if not clean_d or clean_d in {"Tất cả địa điểm", "Hà Nội"}:
                continue
            if " - " in clean_d:
                # Dạng phân cấp: 'Quận Cầu Giấy - Phường Dịch Vọng Hậu' hoặc 'Cầu Giấy - Dịch Vọng Hậu'
                dist_part, ward_part = clean_d.split(" - ", 1)
                dist_clean = dist_part.replace("Quận ", "").replace("Huyện ", "").replace("Thị xã ", "").strip()
                ward_clean = ward_part.replace("Phường ", "").replace("Xã ", "").replace("Thị trấn ", "").strip()
                loc_clauses.append(
                    and_(
                        Job.district_hanoi.ilike(f"%{dist_clean}%"),
                        or_(
                            Job.work_address_detail.ilike(f"%{ward_clean}%"),
                            Job.district_hanoi.ilike(f"%{ward_clean}%"),
                            Job.title.ilike(f"%{ward_clean}%")
                        )
                    )
                )
            else:
                dist_clean = clean_d.replace("Quận ", "").replace("Huyện ", "").replace("Thị xã ", "").strip()
                clean_districts.append(dist_clean)

        if clean_districts:
            loc_clauses.append(
                or_(*[Job.district_hanoi.ilike(f"%{cd}%") for cd in clean_districts])
            )

        if loc_clauses:
            base_conditions.append(or_(*loc_clauses))

    if ward and ward.strip():
        clean_w = ward.strip().replace("Phường ", "").replace("Xã ", "").replace("Thị trấn ", "")
        base_conditions.append(
            or_(
                Job.work_address_detail.ilike(f"%{clean_w}%"),
                Job.district_hanoi.ilike(f"%{clean_w}%")
            )
        )

    if levels:
        clean_levels = [lvl.strip().upper() for lvl in levels if lvl and lvl.strip()]
        if clean_levels:
            base_conditions.append(Job.level.in_(clean_levels))

    if work_modes:
        clean_modes = [wm.strip().upper() for wm in work_modes if wm and wm.strip()]
        if clean_modes:
            base_conditions.append(Job.work_mode.in_(clean_modes))

    if employment_types:
        et_clauses = []
        for et in employment_types:
            clean_et = (et or "").strip()
            if not clean_et:
                continue
            if "thực tập" in clean_et.lower():
                et_clauses.append(or_(Job.employment_type.ilike(f"%{clean_et}%"), Job.level == "INTERN"))
            else:
                et_clauses.append(Job.employment_type.ilike(f"%{clean_et}%"))
        if et_clauses:
            base_conditions.append(or_(*et_clauses))

    if categories:
        cat_clauses = []
        for cat in categories:
            clean_cat = (cat or "").strip()
            if not clean_cat or clean_cat == "Tất cả ngành nghề":
                continue
            cat_clauses.append(Job.category.ilike(f"%{clean_cat}%"))
            for term in CATEGORY_ALIASES.get(clean_cat, []):
                cat_clauses.append(Job.category.ilike(f"%{term}%"))
                cat_clauses.append(Job.title.ilike(f"%{term}%"))
        if cat_clauses:
            base_conditions.append(or_(*cat_clauses))

    if is_negotiable_only:
        base_conditions.append(
            or_(
                Job.is_salary_negotiable.is_(True),
                and_(Job.salary_min.is_(None), Job.salary_max.is_(None)),
            )
        )
    elif min_salary_million is not None or max_salary_million is not None:
        base_conditions.append(or_(Job.salary_min.is_not(None), Job.salary_max.is_not(None)))
        if min_salary_million is not None:
            base_conditions.append(func.coalesce(Job.salary_max, Job.salary_min) >= min_salary_million)
        if max_salary_million is not None:
            base_conditions.append(func.coalesce(Job.salary_min, Job.salary_max) <= max_salary_million)

    if posted_within_days is not None and posted_within_days > 0:
        if posted_within_days == 1:
            vn_tz = timezone(timedelta(hours=7))
            cutoff_dt = datetime.now(vn_tz).replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)
        else:
            cutoff_dt = datetime.now(timezone.utc) - timedelta(days=posted_within_days)
        base_conditions.append(Job.created_at >= cutoff_dt)

    if min_experience_years is not None:
        base_conditions.append(func.coalesce(Job.min_experience_years, 0.0) >= min_experience_years)

    if max_experience_years is not None:
        base_conditions.append(func.coalesce(Job.min_experience_years, 0.0) <= max_experience_years)

    if skills:
        # Lọc các job có ít nhất 1 kỹ năng trùng khớp trong must_have_skills (JSONB)
        base_conditions.append(or_(*[Job.must_have_skills.contains([s]) for s in skills]))

    return base_conditions


async def search_it_jobs_faceted(
    db: AsyncSession,
    keyword: Optional[str] = None,
    districts_hanoi: Optional[List[str]] = None,
    ward: Optional[str] = None,
    levels: Optional[List[str]] = None,
    work_modes: Optional[List[str]] = None,
    skills: Optional[List[str]] = None,
    min_salary_million: Optional[int] = None,
    max_salary_million: Optional[int] = None,
    is_negotiable_only: Optional[bool] = None,
    categories: Optional[List[str]] = None,
    employment_types: Optional[List[str]] = None,
    posted_within_days: Optional[int] = None,
    min_experience_years: Optional[float] = None,
    max_experience_years: Optional[float] = None,
    saved_only_candidate_id: Optional[UUID] = None,
    candidate_primary_resume_id: Optional[UUID] = None,
    sort_by: str = "AI_MATCH",  # AI_MATCH | NEWEST | SALARY_DESC
    page: int = 1,
    page_size: int = 12
) -> Dict[str, Any]:
    """
    Thực thi truy vấn tìm kiếm việc làm IT tại Hà Nội tốc độ cao, hỗ trợ Faceted Search
    và tính điểm độ hợp CV theo Cosine Similarity trên pgvector.
    Sử dụng dynamic query building để tránh lỗi kiểu dữ liệu parameter của asyncpg.
    """
    offset = (max(1, page) - 1) * page_size

    # 1. Xây dựng điều kiện lọc cơ bản
    base_conditions = build_job_filter_conditions(
        keyword=keyword,
        districts_hanoi=districts_hanoi,
        ward=ward,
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
        saved_only_candidate_id=saved_only_candidate_id,
    )

    # 2. Kiểm tra embedding CV của ứng viên (nếu có) để tính % độ hợp
    cv_embedding = None
    if candidate_primary_resume_id:
        resume_res = await db.execute(
            select(Resume.cv_skills_embedding).where(Resume.id == candidate_primary_resume_id)
        )
        cv_embedding = resume_res.scalar_one_or_none()

    # 3. Câu truy vấn chính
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
            Job.jd_skills_embedding,
            Company.id.label("company_id"),
            Company.name.label("company_name"),
            Company.logo_url.label("company_logo"),
            Company.company_type,
            Company.is_verified.label("company_verified"),
        )
        .join(Company, Job.company_id == Company.id)
        .where(*base_conditions)
    )

    # 4. Sắp xếp kết quả
    if sort_by == "SALARY_DESC":
        stmt = stmt.order_by(func.coalesce(Job.salary_max, 0).desc(), Job.created_at.desc())
    else:
        stmt = stmt.order_by(Job.created_at.desc())

    # 5. Đếm tổng số bản ghi thỏa mãn điều kiện
    count_stmt = (
        select(func.count(Job.id))
        .join(Company, Job.company_id == Company.id)
        .where(*base_conditions)
    )
    total_res = await db.execute(count_stmt)
    total = total_res.scalar_one_or_none() or 0

    # 6. Phân trang & thực thi truy vấn (nếu AI_MATCH có CV thì fetch để xếp hạng chính xác trước khi cắt trang)
    if sort_by == "AI_MATCH" and cv_embedding is not None:
        result = await db.execute(stmt)
    else:
        stmt = stmt.limit(page_size).offset(offset)
        result = await db.execute(stmt)

    from backend.app.services.recommendation_service import compute_cosine_similarity, is_job_expired

    items = []
    now_utc = datetime.now(timezone.utc)
    for row in result:
        row_dict = dict(row._mapping)
        d_at = row_dict.get("deadline_at")
        d_str = row_dict.get("deadline")
        expired = is_job_expired(d_at, d_str, now_utc)

        # Với tìm kiếm/xem việc chung, loại bỏ hoàn toàn việc làm đã hết hạn
        if saved_only_candidate_id is None and expired:
            continue

        row_dict["is_expired"] = expired
        if d_at and hasattr(d_at, "isoformat"):
            row_dict["deadline_at"] = d_at.isoformat()

        jd_emb = row_dict.pop("jd_skills_embedding", None)
        if cv_embedding is not None and jd_emb is not None:
            cos_sim = compute_cosine_similarity(cv_embedding, jd_emb)
            row_dict["match_percentage"] = round(max(0.0, min(100.0, ((cos_sim - 0.35) / 0.47) * 100.0)), 0)
        else:
            row_dict["match_percentage"] = None
        if row_dict.get("job_id"):
            row_dict["job_id"] = str(row_dict["job_id"])
        if row_dict.get("company_id"):
            row_dict["company_id"] = str(row_dict["company_id"])
        if row_dict.get("created_at") and hasattr(row_dict["created_at"], "isoformat"):
            row_dict["created_at"] = row_dict["created_at"].isoformat()
        items.append(row_dict)

    if sort_by == "AI_MATCH" and cv_embedding is not None:
        items.sort(key=lambda it: (-(it.get("match_percentage") or -1.0)), reverse=False)
        items = items[offset : offset + page_size]

    return {
        "page": page,
        "page_size": page_size,
        "total": total,
        "items": items
    }
