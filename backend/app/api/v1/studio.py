from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.models.user import User
from backend.app.api.v1.deps import require_role
from backend.app.schemas.studio import (
    CampaignCreateInput,
    CampaignResponse,
    JobCreateInput,
    ApplicationStageUpdateInput,
    KanbanBoardResponse,
    TalentPoolCandidateResponse,
    UnlockCVResponse,
    RecruiterJobItemResponse,
    RecruiterProfileResponse,
    RecruiterProfileUpdateInput,
    RecruiterDirectMessageInput,
    RecruiterDirectMessageResponse,
    HRInterviewReviewInput,
)
from backend.app.services.studio_service import (
    create_campaign,
    list_campaigns,
    create_job_posting,
    get_campaign_kanban,
    get_job_applications_for_recruiter,
    update_application_stage,
    search_talent_pool,
    unlock_candidate_contact,
    send_recruiter_message_to_candidate,
    list_recruiter_jobs,
    get_recruiter_profile_and_company,
    update_recruiter_profile_and_company,
    get_application_interview_report_for_recruiter,
    submit_hr_interview_review,
)

router = APIRouter()

# 1. Quản lý Chiến dịch
@router.post("/campaigns", response_model=CampaignResponse, status_code=status.HTTP_201_CREATED, summary="Tạo mới Chiến dịch tuyển dụng")
async def create_campaign_endpoint(
    data: CampaignCreateInput,
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    camp = await create_campaign(db, current_user.id, data)
    return CampaignResponse(
        id=camp.id,
        company_id=camp.company_id,
        recruiter_id=camp.recruiter_id,
        name=camp.name,
        target_hires=camp.target_hires,
        status=camp.status,
        created_at=camp.created_at,
        active_jobs_count=0,
        total_applicants_count=0
    )

@router.get("/campaigns", response_model=List[CampaignResponse], summary="Danh sách Chiến dịch tuyển dụng")
async def list_campaigns_endpoint(
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await list_campaigns(db, current_user.id)

# 2. Đăng tin tuyển dụng (Job Posting)
@router.post("/jobs", status_code=status.HTTP_201_CREATED, summary="Tạo tin tuyển dụng (JD) trong Studio")
async def create_job_endpoint(
    data: JobCreateInput,
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    job = await create_job_posting(db, current_user.id, data)
    return {
        "message": "Đăng tin tuyển dụng thành công.",
        "job_id": job.id,
        "title": job.title,
        "district_hanoi": job.district_hanoi,
        "status": job.status
    }

@router.get("/jobs", response_model=List[RecruiterJobItemResponse], summary="Danh sách tin tuyển dụng của Nhà tuyển dụng")
async def list_jobs_endpoint(
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await list_recruiter_jobs(db, current_user.id)

# 2.1 Hồ sơ Nhà tuyển dụng & Công ty
@router.get("/profile", response_model=RecruiterProfileResponse, summary="Lấy thông tin cá nhân & Doanh nghiệp")
async def get_recruiter_profile_endpoint(
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await get_recruiter_profile_and_company(db, current_user.id)

@router.put("/profile", response_model=RecruiterProfileResponse, summary="Cập nhật thông tin cá nhân & Doanh nghiệp")
async def update_recruiter_profile_endpoint(
    data: RecruiterProfileUpdateInput,
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await update_recruiter_profile_and_company(db, current_user.id, data)


# 3. Quản trị Phễu Ứng viên Kanban & Chế độ Blind Hiring
@router.get("/campaigns/{campaign_id}/kanban", response_model=KanbanBoardResponse, summary="Bảng Kanban 6 cột quản trị ứng viên")
async def get_kanban_endpoint(
    campaign_id: UUID,
    blind_mode: bool = Query(False, description="Bật chế độ tuyển dụng ẩn danh (Blind Hiring) che giấu thông tin cá nhân"),
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await get_campaign_kanban(db, current_user.id, campaign_id, blind_mode=blind_mode)

@router.get("/jobs/{job_id}/applications", summary="Xem danh sách ứng viên đã nộp đơn vào một job cụ thể")
async def get_job_applications_endpoint(
    job_id: UUID,
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await get_job_applications_for_recruiter(db, current_user.id, job_id)

@router.patch("/applications/{application_id}/stage", summary="Cập nhật trạng thái phễu Kanban cho đơn ứng tuyển")
async def update_stage_endpoint(
    application_id: UUID,
    data: ApplicationStageUpdateInput,
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    app = await update_application_stage(db, current_user.id, application_id, data.status)
    return {
        "message": f"Cập nhật trạng thái đơn ứng tuyển thành công ({app.status}).",
        "application_id": app.id,
        "status": app.status
    }


@router.get("/applications/{application_id}/interview-report", summary="HR xem báo cáo tóm tắt và biên bản phỏng vấn AI của ứng viên")
async def get_interview_report_endpoint(
    application_id: UUID,
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await get_application_interview_report_for_recruiter(db, current_user.id, application_id)


@router.patch("/applications/{application_id}/hr-review", summary="HR chấm điểm lại, ghi chú và ra quyết định sau khi xem phỏng vấn AI")
async def submit_hr_review_endpoint(
    application_id: UUID,
    data: HRInterviewReviewInput,
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await submit_hr_interview_review(db, current_user.id, application_id, data)

# 4. Kho Ứng viên Chủ động & Mở khóa Tín dụng (Talent Pool)
@router.get("/talent-pool", summary="Tìm kiếm trong Kho ứng viên chủ động IT Hà Nội")
async def search_talent_pool_endpoint(
    keyword: Optional[str] = Query(None, description="Từ khóa kỹ năng hoặc chức danh"),
    skills: Optional[List[str]] = Query(None, description="Kỹ năng yêu cầu"),
    level: Optional[str] = Query(None, description="Cấp bậc ứng viên (INTERN, FRESHER, JUNIOR, MIDDLE, SENIOR, LEAD)"),
    min_exp_years: Optional[float] = Query(None, description="Số năm kinh nghiệm tối thiểu"),
    max_exp_years: Optional[float] = Query(None, description="Số năm kinh nghiệm tối đa"),
    district_hanoi: Optional[str] = Query(None, description="Quận/Huyện làm việc tại Hà Nội"),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=50),
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await search_talent_pool(
        db,
        recruiter_id=current_user.id,
        keyword=keyword,
        skills=skills,
        level=level,
        min_exp_years=min_exp_years,
        max_exp_years=max_exp_years,
        district_hanoi=district_hanoi,
        page=page,
        page_size=page_size
    )

@router.post("/talent-pool/{resume_id}/unlock", response_model=UnlockCVResponse, summary="Mở khóa thông tin liên hệ ứng viên (Miễn phí kết nối)")
async def unlock_cv_endpoint(
    resume_id: UUID,
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await unlock_candidate_contact(db, current_user.id, resume_id)

@router.post("/talent-pool/message", response_model=RecruiterDirectMessageResponse, summary="Nhà tuyển dụng chủ động nhắn tin / gửi lời mời phỏng vấn tới ứng viên")
async def send_message_to_candidate_endpoint(
    data: RecruiterDirectMessageInput,
    current_user: User = Depends(require_role("RECRUITER", "ADMIN")),
    db: AsyncSession = Depends(get_db)
):
    return await send_recruiter_message_to_candidate(
        db,
        recruiter_id=current_user.id,
        candidate_id=data.candidate_id,
        subject=data.subject,
        content=data.content,
        resume_id=data.resume_id
    )
