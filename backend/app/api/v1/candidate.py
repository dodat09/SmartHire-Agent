from typing import List, Dict, Any, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.models.user import User
from backend.app.api.v1.deps import require_role
from backend.app.schemas.candidate import (
    CandidateProfileUpdateInput,
    CandidateProfileFullResponse,
    ApplyJobInput,
    ApplicationListItemResponse,
    ResumeViewNotificationResponse,
    CandidateCVForApplyItem
)
from backend.app.schemas.matching import ApplicationFitReportResponse
from backend.app.services.candidate_service import (
    get_candidate_profile,
    update_candidate_profile,
    get_companies_who_viewed_cv,
    apply_for_job,
    get_job_application_status,
    get_candidate_applications,
    toggle_save_job,
    get_candidate_resumes_for_apply
)

router = APIRouter()

@router.get("/resumes/for-apply", response_model=List[CandidateCVForApplyItem], summary="Lấy danh sách những CV đã ứng tuyển trước đó và CV trong tài khoản")
async def list_resumes_for_apply(
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await get_candidate_resumes_for_apply(db, current_user.id)

@router.get("/profile", response_model=CandidateProfileFullResponse, summary="Lấy hồ sơ ứng viên và cài đặt quyền riêng tư")
async def get_my_candidate_profile(
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await get_candidate_profile(db, current_user.id)

@router.put("/profile", response_model=CandidateProfileFullResponse, summary="Cập nhật hồ sơ ứng viên & Danh sách chặn công ty cũ")
async def update_my_candidate_profile(
    data: CandidateProfileUpdateInput,
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await update_candidate_profile(db, current_user.id, data)

@router.get("/resumes/views", response_model=List[ResumeViewNotificationResponse], summary="Xem ai đã xem hồ sơ CV của tôi")
async def list_cv_views(
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await get_companies_who_viewed_cv(db, current_user.id)

@router.get("/jobs/{job_id}/application-status", summary="Kiểm tra xem ứng viên đã ứng tuyển job này chưa")
async def get_job_application_status_endpoint(
    job_id: UUID,
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await get_job_application_status(db, current_user.id, job_id)

@router.post("/jobs/{job_id}/apply", status_code=status.HTTP_200_OK, summary="Ứng tuyển nhanh 1-Click hoặc cập nhật CV ứng tuyển")
async def apply_job_endpoint(
    job_id: UUID,
    data: ApplyJobInput,
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await apply_for_job(db, current_user.id, job_id, data)

@router.get("/applications", response_model=List[ApplicationListItemResponse], summary="Danh sách công việc đã ứng tuyển")
async def list_my_applications(
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await get_candidate_applications(db, current_user.id)

@router.get("/jobs/saved", summary="Danh sách việc làm ứng viên đã lưu")
async def list_saved_jobs(
    keyword: Optional[str] = Query(None),
    districts_hanoi: Optional[List[str]] = Query(None),
    levels: Optional[List[str]] = Query(None),
    work_modes: Optional[List[str]] = Query(None),
    min_salary_million: Optional[int] = Query(None),
    max_salary_million: Optional[int] = Query(None),
    is_negotiable: Optional[bool] = Query(None),
    categories: Optional[List[str]] = Query(None),
    employment_types: Optional[List[str]] = Query(None),
    posted_within_days: Optional[int] = Query(None, ge=1, le=365),
    min_experience_years: Optional[float] = Query(None, ge=0),
    max_experience_years: Optional[float] = Query(None, ge=0),
    sort_by: str = Query("NEWEST", pattern="^(AI_MATCH|NEWEST|SALARY_DESC)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=50),
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    from backend.app.services.job_search_service import search_it_jobs_faceted

    result = await search_it_jobs_faceted(
        db=db,
        keyword=keyword,
        districts_hanoi=districts_hanoi,
        levels=levels,
        work_modes=work_modes,
        min_salary_million=min_salary_million,
        max_salary_million=max_salary_million,
        is_negotiable_only=is_negotiable,
        categories=categories,
        employment_types=employment_types,
        posted_within_days=posted_within_days,
        min_experience_years=min_experience_years,
        max_experience_years=max_experience_years,
        saved_only_candidate_id=current_user.id,
        sort_by=sort_by,
        page=page,
        page_size=page_size,
    )
    items = result.get("items", [])
    return {
        "success": True,
        "total": result.get("total", 0),
        "items": items,
        "saved_ids": [item.get("job_id") for item in items if item.get("job_id")],
        "data": result,
    }


@router.post("/jobs/{job_id}/save", summary="Lưu hoặc bỏ lưu tin tuyển dụng (Bookmark)")
async def save_job_endpoint(
    job_id: UUID,
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await toggle_save_job(db, current_user.id, job_id)

@router.get("/applications/{application_id}/fit-report", response_model=ApplicationFitReportResponse, summary="Lấy báo cáo đánh giá độ phù hợp CV & gợi ý cải thiện chuẩn TopCV sau khi ứng tuyển")
async def get_fit_report_endpoint(
    application_id: UUID,
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    from backend.app.services.matching_service import get_application_fit_report
    return await get_application_fit_report(db, application_id, current_user.id)
