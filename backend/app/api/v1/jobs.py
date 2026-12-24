from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.api.v1.deps import require_role
from backend.app.core.database import get_db
from backend.app.models.user import User
from backend.app.services.job_search_service import search_it_jobs_faceted
from backend.app.services.recommendation_service import get_recommended_jobs

router = APIRouter()

@router.get("/search", summary="Tìm kiếm việc làm IT Hà Nội đa tiêu chí kèm điểm độ hợp CV")
async def search_jobs(
    keyword: Optional[str] = Query(None, description="Từ khóa kỹ năng, chức danh hoặc tên công ty"),
    districts: Optional[List[str]] = Query(None, description="Danh sách Quận/Huyện tại Hà Nội"),
    districts_hanoi: Optional[List[str]] = Query(None, description="Danh sách Quận/Huyện tại Hà Nội (alias)"),
    ward: Optional[str] = Query(None, description="Phường/Xã tại Hà Nội"),
    levels: Optional[List[str]] = Query(None, description="Cấp bậc: INTERN, FRESHER, JUNIOR, MIDDLE, SENIOR, LEAD"),
    work_modes: Optional[List[str]] = Query(None, description="Hình thức: ONSITE, HYBRID, REMOTE"),
    skills: Optional[List[str]] = Query(None, description="Danh sách kỹ năng công nghệ lọc cứng"),
    min_salary: Optional[int] = Query(None, description="Mức lương tối thiểu (triệu VNĐ)"),
    min_salary_million: Optional[int] = Query(None, description="Mức lương tối thiểu (triệu VNĐ) (alias)"),
    max_salary: Optional[int] = Query(None, description="Mức lương tối đa (triệu VNĐ)"),
    max_salary_million: Optional[int] = Query(None, description="Mức lương tối đa (triệu VNĐ) (alias)"),
    is_negotiable: Optional[bool] = Query(None, description="Chỉ lọc các tin tuyển dụng lương thỏa thuận"),
    categories: Optional[List[str]] = Query(None, description="Danh sách ngành nghề IT"),
    employment_types: Optional[List[str]] = Query(None, description="Loại hình công việc (Toàn thời gian, Bán thời gian, Thực tập)"),
    posted_within_days: Optional[int] = Query(None, ge=1, le=365, description="Lọc tin đăng trong vòng N ngày gần nhất"),
    min_experience_years: Optional[float] = Query(None, ge=0, description="Số năm kinh nghiệm tối thiểu"),
    max_experience_years: Optional[float] = Query(None, ge=0, description="Số năm kinh nghiệm tối đa"),
    candidate_resume_id: Optional[UUID] = Query(None, description="ID CV mặc định của ứng viên để tính % độ hợp"),
    sort_by: str = Query("AI_MATCH", pattern="^(AI_MATCH|NEWEST|SALARY_DESC)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=50),
    db: AsyncSession = Depends(get_db)
):
    """
    Thực thi tìm kiếm việc làm IT tại Hà Nội tốc độ cao, hỗ trợ Faceted Search
    và tính điểm độ hợp CV theo Cosine Similarity trên pgvector.
    """
    eff_districts = districts_hanoi if districts_hanoi is not None else districts
    eff_min_salary = min_salary_million if min_salary_million is not None else min_salary
    eff_max_salary = max_salary_million if max_salary_million is not None else max_salary

    result = await search_it_jobs_faceted(
        db=db,
        keyword=keyword,
        districts_hanoi=eff_districts,
        ward=ward,
        levels=levels,
        work_modes=work_modes,
        skills=skills,
        min_salary_million=eff_min_salary,
        max_salary_million=eff_max_salary,
        is_negotiable_only=is_negotiable,
        categories=categories,
        employment_types=employment_types,
        posted_within_days=posted_within_days,
        min_experience_years=min_experience_years,
        max_experience_years=max_experience_years,
        candidate_primary_resume_id=candidate_resume_id,
        sort_by=sort_by,
        page=page,
        page_size=page_size
    )

    return {
        "success": True,
        "page": result.get("page", 1),
        "page_size": result.get("page_size", 12),
        "total": result.get("total", 0),
        "items": result.get("items", []),
        "data": result
    }


@router.get("/recommended", summary="Gợi ý việc làm phù hợp dựa trên AI đối soát CV & JD")
async def get_recommended_jobs_endpoint(
    resume_id: Optional[UUID] = Query(None, description="ID CV cụ thể muốn dùng để đối soát (tùy chọn)"),
    keyword: Optional[str] = Query(None, description="Từ khóa tìm kiếm lọc thêm"),
    districts: Optional[List[str]] = Query(None, description="Danh sách Quận/Huyện tại Hà Nội"),
    districts_hanoi: Optional[List[str]] = Query(None, description="Danh sách Quận/Huyện tại Hà Nội (alias)"),
    levels: Optional[List[str]] = Query(None, description="Cấp bậc: INTERN, FRESHER, JUNIOR, MIDDLE, SENIOR, LEAD"),
    work_modes: Optional[List[str]] = Query(None, description="Hình thức: ONSITE, HYBRID, REMOTE"),
    skills: Optional[List[str]] = Query(None, description="Danh sách kỹ năng lọc cứng"),
    min_salary: Optional[int] = Query(None, description="Mức lương tối thiểu (triệu VNĐ)"),
    min_salary_million: Optional[int] = Query(None, description="Mức lương tối thiểu (triệu VNĐ) (alias)"),
    max_salary: Optional[int] = Query(None, description="Mức lương tối đa (triệu VNĐ)"),
    max_salary_million: Optional[int] = Query(None, description="Mức lương tối đa (triệu VNĐ) (alias)"),
    is_negotiable: Optional[bool] = Query(None, description="Chỉ lọc lương thỏa thuận"),
    categories: Optional[List[str]] = Query(None, description="Danh sách ngành nghề IT"),
    employment_types: Optional[List[str]] = Query(None, description="Loại hình công việc"),
    posted_within_days: Optional[int] = Query(None, ge=1, le=365, description="Tin đăng trong N ngày"),
    min_experience_years: Optional[float] = Query(None, ge=0, description="Số năm kinh nghiệm tối thiểu"),
    max_experience_years: Optional[float] = Query(None, ge=0, description="Số năm kinh nghiệm tối đa"),
    exclude_applied: bool = Query(False, description="Ẩn việc làm đã ứng tuyển"),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
):
    eff_districts = districts_hanoi if districts_hanoi is not None else districts
    eff_min_salary = min_salary_million if min_salary_million is not None else min_salary
    eff_max_salary = max_salary_million if max_salary_million is not None else max_salary

    result = await get_recommended_jobs(
        db=db,
        candidate_id=current_user.id,
        resume_id=resume_id,
        keyword=keyword,
        districts_hanoi=eff_districts,
        levels=levels,
        work_modes=work_modes,
        skills=skills,
        min_salary_million=eff_min_salary,
        max_salary_million=eff_max_salary,
        is_negotiable_only=bool(is_negotiable),
        categories=categories,
        employment_types=employment_types,
        posted_within_days=posted_within_days,
        min_experience_years=min_experience_years,
        max_experience_years=max_experience_years,
        exclude_applied=exclude_applied,
        page=page,
        page_size=page_size,
    )
    return {
        "success": True,
        "page": result.get("page", 1),
        "page_size": result.get("page_size", 12),
        "total": result.get("total", 0),
        "items": result.get("items", []),
        "source_cv_id": result.get("source_cv_id"),
        "source_cv_title": result.get("source_cv_title"),
        "source_cv_type": result.get("source_cv_type"),
        "cv_status": result.get("cv_status"),
        "tampered_warning": result.get("tampered_warning"),
        "fallback_mode": result.get("fallback_mode"),
        "available_cvs": result.get("available_cvs", []),
        "data": result,
    }


@router.get("/{job_id}", summary="Lấy chi tiết tin tuyển dụng chuẩn TopCV")
async def get_job_detail(
    job_id: UUID,
    db: AsyncSession = Depends(get_db)
):
    from fastapi import HTTPException, status
    from sqlalchemy import select, or_
    from backend.app.models.job import Job
    from backend.app.models.company import Company

    stmt = (
        select(Job, Company)
        .join(Company, Job.company_id == Company.id)
        .where(Job.id == job_id)
    )
    result = await db.execute(stmt)
    row = result.first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tin tuyển dụng không tồn tại hoặc đã hết hạn."
        )

    job, company = row

    from datetime import datetime, timezone
    from backend.app.services.recommendation_service import is_job_expired
    now_utc = datetime.now(timezone.utc)
    is_expired = is_job_expired(job.deadline_at, job.deadline, now_utc)

    # Lấy các job gợi ý tương tự (cùng district hoặc cùng level) và CHƯA HẾT HẠN
    similar_stmt = (
        select(Job, Company.name.label("company_name"), Company.logo_url)
        .join(Company, Job.company_id == Company.id)
        .where(
            Job.id != job.id,
            Job.status == "PUBLISHED",
            or_(Job.deadline_at.is_(None), Job.deadline_at >= now_utc)
        )
        .limit(4)
    )
    similar_res = await db.execute(similar_stmt)
    similar_jobs = []
    for s_job, c_name, c_logo in similar_res.all():
        similar_jobs.append({
            "id": str(s_job.id),
            "title": s_job.title,
            "company_name": c_name,
            "logo_url": c_logo,
            "district_hanoi": s_job.district_hanoi,
            "salary_min": s_job.salary_min,
            "salary_max": s_job.salary_max,
            "is_salary_negotiable": s_job.is_salary_negotiable,
        })

    return {
        "success": True,
        "data": {
            "id": str(job.id),
            "title": job.title,
            "level": job.level,
            "work_mode": job.work_mode,
            "district_hanoi": job.district_hanoi,
            "salary_min": job.salary_min,
            "salary_max": job.salary_max,
            "is_salary_negotiable": job.is_salary_negotiable,
            "min_experience_years": job.min_experience_years,
            "must_have_skills": job.must_have_skills or [],
            "nice_to_have_skills": job.nice_to_have_skills or [],
            "description": job.description,
            "requirements": job.requirements,
            "benefits": job.benefits,
            "work_address_detail": job.work_address_detail or company.address_detail,
            "work_time": job.work_time,
            "target_hires": job.target_hires,
            "education_level": job.education_level,
            "employment_type": job.employment_type,
            "age_range": job.age_range,
            "deadline": job.deadline,
            "deadline_at": job.deadline_at.isoformat() if job.deadline_at else None,
            "is_expired": is_expired,
            "category": job.category,
            "status": job.status,
            "created_at": job.created_at.isoformat() if job.created_at else None,
            "company": {
                "id": str(company.id),
                "name": company.name,
                "company_type": company.company_type,
                "size_range": company.size_range,
                "district_hanoi": company.district_hanoi,
                "address_detail": company.address_detail,
                "logo_url": company.logo_url,
                "is_verified": company.is_verified,
            },
            "similar_jobs": similar_jobs
        }
    }

