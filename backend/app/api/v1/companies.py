from uuid import UUID
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from backend.app.core.database import get_db
from backend.app.models.company import Company
from backend.app.models.job import Job
from backend.app.services.recommendation_service import is_job_expired

router = APIRouter()


@router.get("/{company_id}", summary="Lấy thông tin công khai chi tiết công ty và các việc làm đang tuyển")
async def get_public_company_detail(
    company_id: UUID,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    company = await db.scalar(select(Company).where(Company.id == company_id))
    if not company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy thông tin doanh nghiệp.",
        )

    stmt = (
        select(Job)
        .where(Job.company_id == company.id, Job.status == "PUBLISHED")
        .order_by(Job.created_at.desc())
    )
    raw_jobs = (await db.scalars(stmt)).all()

    active_jobs: List[Dict[str, Any]] = []
    aggregated_techs: List[str] = []
    seen_tech = set()

    for t in (company.tech_stack or []):
        if isinstance(t, str) and t.strip() and t.strip().lower() not in seen_tech:
            seen_tech.add(t.strip().lower())
            aggregated_techs.append(t.strip())

    for job in raw_jobs:
        if is_job_expired(job.deadline_at, job.deadline):
            continue

        for sk in (job.must_have_skills or []):
            if isinstance(sk, str) and sk.strip() and sk.strip().lower() not in seen_tech:
                seen_tech.add(sk.strip().lower())
                aggregated_techs.append(sk.strip())

        active_jobs.append({
            "id": str(job.id),
            "title": job.title,
            "level": job.level,
            "work_mode": job.work_mode,
            "district_hanoi": job.district_hanoi,
            "work_address_detail": job.work_address_detail or company.address_detail,
            "salary_min": job.salary_min,
            "salary_max": job.salary_max,
            "is_salary_negotiable": job.is_salary_negotiable,
            "min_experience_years": job.min_experience_years,
            "must_have_skills": job.must_have_skills or [],
            "nice_to_have_skills": job.nice_to_have_skills or [],
            "deadline": job.deadline,
            "deadline_at": job.deadline_at.isoformat() if job.deadline_at else None,
            "category": job.category,
            "employment_type": job.employment_type,
            "target_hires": job.target_hires,
            "created_at": job.created_at.isoformat() if job.created_at else None,
        })

    return {
        "success": True,
        "data": {
            "id": str(company.id),
            "name": company.name,
            "company_type": company.company_type,
            "size_range": company.size_range,
            "district_hanoi": company.district_hanoi,
            "address_detail": company.address_detail,
            "tech_stack": aggregated_techs[:20],
            "description": company.description,
            "logo_url": company.logo_url,
            "tax_code": company.tax_code,
            "is_verified": company.is_verified,
            "created_at": company.created_at.isoformat() if company.created_at else None,
            "active_jobs_count": len(active_jobs),
            "jobs": active_jobs,
        },
    }
