import asyncio
from typing import List, Optional, Dict, Any
from uuid import UUID
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import select, func, text, update, or_, cast, String
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.user import User, CandidateProfile
from backend.app.models.company import Company, RecruitmentCampaign
from backend.app.models.job import Job
from backend.app.models.application import Application
from backend.app.models.interview import InterviewSession
from backend.app.models.resume import Resume, ResumeViewAndUnlock
from backend.app.models.notification import Notification
from backend.app.services.email_service import send_candidate_stage_update_email
from backend.app.modules.ai_interviewer.service import InterviewService, DEFAULT_BACKEND_QUESTIONS
from backend.app.modules.ai_interviewer.post_interview_evaluator import build_question_breakdown_and_score
from backend.app.schemas.studio import (
    CampaignCreateInput,
    JobCreateInput,
    ApplicationKanbanCardResponse,
    KanbanBoardResponse,
    TalentPoolCandidateResponse,
    UnlockCVResponse,
    RecruiterProfileUpdateInput,
    RecruiterDirectMessageResponse,
    HRInterviewReviewInput,
)

async def get_recruiter_company(db: AsyncSession, recruiter_id: UUID) -> Company:
    """Lấy thông tin công ty của nhà tuyển dụng."""
    company = await db.scalar(
        select(Company).where(Company.recruiter_id == recruiter_id)
    )
    if not company:
        user = await db.scalar(select(User).where(User.id == recruiter_id))
        if user:
            company = Company(
                recruiter_id=recruiter_id,
                name=f"Doanh nghiệp {user.full_name or 'SmartHire Partner'}",
                district_hanoi=user.district_hanoi or "Cầu Giấy",
                company_type="PRODUCT",
                cv_unlock_credits=50,
                is_verified=True,
            )
            db.add(company)
            await db.commit()
            await db.refresh(company)
            return company
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tài khoản của bạn chưa được liên kết với hồ sơ Công ty nào."
        )
    return company

# 1. Quản lý Chiến dịch tuyển dụng
async def create_campaign(
    db: AsyncSession,
    recruiter_id: UUID,
    data: CampaignCreateInput
) -> RecruitmentCampaign:
    company = await get_recruiter_company(db, recruiter_id)
    campaign = RecruitmentCampaign(
        company_id=company.id,
        recruiter_id=recruiter_id,
        name=data.name,
        target_hires=data.target_hires,
        status="ACTIVE"
    )
    db.add(campaign)
    await db.commit()
    await db.refresh(campaign)
    return campaign

async def list_campaigns(
    db: AsyncSession,
    recruiter_id: UUID
) -> List[Dict[str, Any]]:
    company = await get_recruiter_company(db, recruiter_id)
    campaigns = await db.scalars(
        select(RecruitmentCampaign)
        .where(RecruitmentCampaign.company_id == company.id)
        .order_by(RecruitmentCampaign.created_at.desc())
    )
    campaign_list = list(campaigns.all())
    result = []
    for camp in campaign_list:
        jobs_count = await db.scalar(
            select(func.count(Job.id))
            .where(Job.campaign_id == camp.id, Job.status == "PUBLISHED")
        ) or 0
        applicants_count = await db.scalar(
            select(func.count(Application.id))
            .join(Job, Application.job_id == Job.id)
            .where(Job.campaign_id == camp.id)
        ) or 0
        result.append({
            "id": camp.id,
            "company_id": camp.company_id,
            "recruiter_id": camp.recruiter_id,
            "name": camp.name,
            "target_hires": camp.target_hires,
            "status": camp.status,
            "created_at": camp.created_at,
            "active_jobs_count": jobs_count,
            "total_applicants_count": applicants_count
        })
    return result

def normalize_work_mode(mode: Optional[str]) -> str:
    if not mode:
        return "ONSITE"
    m = mode.strip().lower()
    if "hybrid" in m:
        return "HYBRID"
    if "remote" in m or "từ xa" in m:
        return "REMOTE"
    if "onsite" in m or "văn phòng" in m:
        return "ONSITE"
    return mode.strip()[:255]

# 2. Tạo tin tuyển dụng (Job Posting)
async def create_job_posting(
    db: AsyncSession,
    recruiter_id: UUID,
    data: JobCreateInput
) -> Job:
    company = await get_recruiter_company(db, recruiter_id)
    from backend.app.services.recommendation_service import (
        compute_job_embeddings,
        parse_deadline_to_utc,
    )
    deadline_at = parse_deadline_to_utc(data.deadline)
    embs: Dict[str, Any] = {}
    try:
        embs = await compute_job_embeddings(
            title=data.title,
            level=data.level,
            category=data.category,
            must_have_skills=data.must_have_skills or [],
            nice_to_have_skills=data.nice_to_have_skills or [],
            description=data.description or "",
            requirements=data.requirements or "",
            company_name=company.name or "",
            company_type=company.company_type or "",
        )
    except Exception:
        embs = {}

    job = Job(
        company_id=company.id,
        campaign_id=data.campaign_id,
        title=data.title.strip()[:500] if data.title else "Vị trí tuyển dụng",
        level=data.level.strip()[:255] if data.level else "MIDDLE",
        work_mode=normalize_work_mode(data.work_mode)[:255],
        district_hanoi=data.district_hanoi.strip()[:255] if data.district_hanoi else "Cầu Giấy",
        salary_min=data.salary_min,
        salary_max=data.salary_max,
        min_experience_years=data.min_experience_years,
        must_have_skills=data.must_have_skills,
        nice_to_have_skills=data.nice_to_have_skills,
        description=data.description,
        requirements=data.requirements,
        benefits=data.benefits,
        work_address_detail=data.work_address_detail,
        work_time=data.work_time.strip()[:500] if data.work_time else "Thứ 2 - Thứ 6: 08:30 - 18:00",
        target_hires=data.target_hires,
        education_level=data.education_level.strip()[:255] if data.education_level else "Đại học trở lên",
        employment_type=data.employment_type.strip()[:255] if data.employment_type else "Toàn thời gian",
        age_range=data.age_range.strip()[:255] if data.age_range else "Không yêu cầu",
        deadline=data.deadline.strip()[:255] if data.deadline else None,
        deadline_at=deadline_at,
        category=data.category.strip()[:500] if data.category else "IT - Phần mềm",
        is_salary_negotiable=data.is_salary_negotiable,
        scoring_weights=data.scoring_weights,
        jd_skills_embedding=embs.get("jd_skills_embedding"),
        jd_projects_embedding=embs.get("jd_projects_embedding"),
        jd_domain_embedding=embs.get("jd_domain_embedding"),
        status="PUBLISHED"
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)
    return job

# 3. Quản trị Phễu Ứng viên Kanban & Chế độ Blind Hiring
async def get_campaign_kanban(
    db: AsyncSession,
    recruiter_id: UUID,
    campaign_id: UUID,
    blind_mode: bool = False
) -> KanbanBoardResponse:
    company = await get_recruiter_company(db, recruiter_id)
    campaign = await db.scalar(
        select(RecruitmentCampaign)
        .where(
            RecruitmentCampaign.id == campaign_id,
            RecruitmentCampaign.company_id == company.id
        )
    )
    if not campaign:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chiến dịch tuyển dụng không tồn tại hoặc bạn không có quyền truy cập."
        )

    # Lấy toàn bộ đơn ứng tuyển thuộc các job trong chiến dịch này kèm phiên phỏng vấn AI
    stmt = (
        select(Application, User, Resume, InterviewSession)
        .join(Job, Application.job_id == Job.id)
        .join(User, Application.candidate_id == User.id)
        .outerjoin(Resume, Application.resume_id == Resume.id)
        .outerjoin(InterviewSession, Application.id == InterviewSession.application_id)
        .where(Job.campaign_id == campaign_id)
        .order_by(Application.applied_at.desc())
    )
    rows = (await db.execute(stmt)).all()

    kanban_columns: Dict[str, List[ApplicationKanbanCardResponse]] = {
        "APPLIED_SCREENED": [],
        "AUTO_SHORTLISTED": [],
        "INTERVIEW_COMPLETED": [],
        "HR_INTERVIEW": [],
        "OFFER_SENT": [],
        "REJECTED": []
    }

    for app, candidate, resume, interview_sess in rows:
        target_col = app.status
        if target_col in ["PENDING", "CV_SCREENED"]:
            target_col = "APPLIED_SCREENED"
        elif target_col == "INTERVIEW_INVITED":
            target_col = "AUTO_SHORTLISTED"
        elif target_col == "OFFER_EXTENDED":
            target_col = "OFFER_SENT"
        elif target_col not in kanban_columns:
            target_col = "APPLIED_SCREENED"

        if blind_mode:
            short_id = str(candidate.id)[:6].upper()
            display_name = f"Ứng viên #SH-{short_id}"
            display_email = None
            display_phone = None
            avatar_url = None
            district_hanoi = None
        else:
            display_name = candidate.full_name
            display_email = candidate.email
            display_phone = candidate.phone
            avatar_url = None
            district_hanoi = candidate.district_hanoi

        is_tampered = getattr(app, "is_tampered", False)
        if not is_tampered and app.xai_breakdown and isinstance(app.xai_breakdown, dict):
            is_tampered = bool(app.xai_breakdown.get("tamper_audit", {}).get("is_tampered", False))
        if not is_tampered and resume:
            is_tampered = getattr(resume, "is_tampered", False)

        card = ApplicationKanbanCardResponse(
            id=app.id,
            job_id=app.job_id,
            candidate_id=app.candidate_id,
            resume_id=app.resume_id,
            candidate_name=display_name,
            avatar_url=avatar_url,
            email=display_email,
            phone=display_phone,
            district_hanoi=district_hanoi,
            status=app.status,
            xai_total_score=app.xai_total_score,
            xai_breakdown=app.xai_breakdown,
            is_tampered=is_tampered,
            applied_at=app.applied_at,
            is_blind_mode=blind_mode,
            interview_session_id=str(interview_sess.id) if interview_sess else None,
            interview_status=interview_sess.status if interview_sess else None,
            interview_score_10=interview_sess.overall_score_10 if interview_sess else None,
            interview_recommendation=interview_sess.recommendation if interview_sess else None,
            hr_score_10=interview_sess.hr_score_10 if interview_sess else None,
            hr_decision=interview_sess.hr_decision if interview_sess else None,
            proctoring_risk_score=(interview_sess.proctoring_risk_score or 0) if interview_sess else 0,
            integrity_status=(interview_sess.integrity_status or "CLEAN") if interview_sess else "CLEAN",
            proctoring_violations_count=len(interview_sess.proctoring_events or []) if interview_sess else 0,
        )
        kanban_columns[target_col].append(card)

    return KanbanBoardResponse(
        campaign_id=campaign.id,
        campaign_name=campaign.name,
        columns=kanban_columns
    )

async def get_job_applications_for_recruiter(
    db: AsyncSession,
    recruiter_id: UUID,
    job_id: UUID
) -> Dict[str, Any]:
    company = await get_recruiter_company(db, recruiter_id)
    job = await db.scalar(
        select(Job).where(
            Job.id == job_id,
            Job.company_id == company.id
        )
    )
    if not job:
        # Kiểm tra xem job có tồn tại trong hệ thống không
        job = await db.scalar(select(Job).where(Job.id == job_id))
        if not job:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tin tuyển dụng không tồn tại hoặc công ty không có quyền quản lý."
            )

    stmt = (
        select(Application, User, Resume, CandidateProfile, InterviewSession)
        .join(User, Application.candidate_id == User.id)
        .outerjoin(Resume, Application.resume_id == Resume.id)
        .outerjoin(CandidateProfile, User.id == CandidateProfile.user_id)
        .outerjoin(InterviewSession, Application.id == InterviewSession.application_id)
        .where(Application.job_id == job_id)
        .order_by(Application.applied_at.desc())
    )
    rows = (await db.execute(stmt)).all()

    results = []
    for app, candidate, resume, cand_profile, interview_sess in rows:
        parsed = app.snapshot_parsed_json or {}
        cv_title = parsed.get("cv_title") or parsed.get("title")
        if not cv_title and app.snapshot_resume_url:
            import os
            cv_title = os.path.basename(str(app.snapshot_resume_url)).split('_', 1)[-1]

        district_val = candidate.district_hanoi
        if not district_val and cand_profile and cand_profile.preferred_districts_hanoi:
            if isinstance(cand_profile.preferred_districts_hanoi, list) and len(cand_profile.preferred_districts_hanoi) > 0:
                district_val = cand_profile.preferred_districts_hanoi[0]

        app_tamper = getattr(app, "is_tampered", False)
        app_reasons = getattr(app, "tamper_reasons", []) or []
        app_risk = float(getattr(app, "risk_score", 0.0) or 0.0)

        if not app_tamper and app.xai_breakdown and isinstance(app.xai_breakdown, dict):
            t_audit = app.xai_breakdown.get("tamper_audit") or {}
            app_tamper = bool(t_audit.get("is_tampered", False))
            app_reasons = t_audit.get("tamper_reasons") or []
            app_risk = float(t_audit.get("risk_score", 0.0) or 0.0)

        results.append({
            "id": str(app.id),
            "job_id": str(app.job_id),
            "job_title": job.title,
            "candidate_id": str(candidate.id),
            "candidate_name": candidate.full_name,
            "email": candidate.email,
            "phone": candidate.phone,
            "district_hanoi": district_val,
            "avatar_url": cand_profile.avatar_url if cand_profile else None,
            "headline_title": cand_profile.headline_title if cand_profile else None,
            "current_level": cand_profile.current_level if cand_profile else None,
            "status": app.status,
            "applied_at": app.applied_at.strftime("%d/%m/%Y %H:%M") if app.applied_at else "",
            "snapshot_resume_url": app.snapshot_resume_url,
            "cv_title": cv_title or "Bản CV ứng tuyển",
            "xai_total_score": app.xai_total_score or 85.0,
            "is_tampered": app_tamper,
            "tamper_reasons": app_reasons,
            "risk_score": app_risk,
            "tamper_audit": (app.xai_breakdown.get("tamper_audit") if (app.xai_breakdown and isinstance(app.xai_breakdown, dict)) else None),
            "xai_breakdown": app.xai_breakdown,
            "interview_session_id": str(interview_sess.id) if interview_sess else None,
            "interview_status": interview_sess.status if interview_sess else None,
            "interview_score_10": interview_sess.overall_score_10 if interview_sess else None,
            "interview_recommendation": interview_sess.recommendation if interview_sess else None,
            "report_status": interview_sess.report_status if interview_sess else None,
            "hr_score_10": interview_sess.hr_score_10 if interview_sess else None,
            "hr_decision": interview_sess.hr_decision if interview_sess else None,
            "proctoring_risk_score": (interview_sess.proctoring_risk_score or 0) if interview_sess else 0,
            "integrity_status": (interview_sess.integrity_status or "CLEAN") if interview_sess else "CLEAN",
            "proctoring_violations_count": len(interview_sess.proctoring_events or []) if interview_sess else 0,
        })

    job_level = getattr(job, "level", "MIDDLE")
    job_work_mode = getattr(job, "work_mode", "ONSITE")

    return {
        "job": {
            "id": str(job.id),
            "title": job.title,
            "category": getattr(job, "category", "IT - Phần mềm"),
            "district_hanoi": getattr(job, "district_hanoi", "Hà Nội"),
            "level": job_level,
            "experience_level": job_level,
            "work_mode": job_work_mode,
            "workplace_type": job_work_mode,
            "employment_type": getattr(job, "employment_type", "Toàn thời gian"),
            "salary_min": getattr(job, "salary_min", None),
            "salary_max": getattr(job, "salary_max", None),
            "is_salary_negotiable": getattr(job, "is_salary_negotiable", False),
            "target_hires": getattr(job, "target_hires", 1),
            "deadline": getattr(job, "deadline", None),
            "campaign_id": str(job.campaign_id) if getattr(job, "campaign_id", None) else None,
            "status": getattr(job, "status", "PUBLISHED"),
            "applicants_count": len(results),
            "must_have_skills": getattr(job, "must_have_skills", []) or [],
            "nice_to_have_skills": getattr(job, "nice_to_have_skills", []) or [],
        },
        "applications": results
    }

async def update_application_stage(
    db: AsyncSession,
    recruiter_id: UUID,
    application_id: UUID,
    new_stage: str
) -> Application:
    company = await get_recruiter_company(db, recruiter_id)
    app = await db.scalar(
        select(Application)
        .join(Job, Application.job_id == Job.id)
        .where(
            Application.id == application_id,
            Job.company_id == company.id
        )
    )
    if not app:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy đơn ứng tuyển hoặc công ty không có quyền xử lý."
        )

    app.status = new_stage

    # Tự động thông báo cho ứng viên về trạng thái mới
    stage_labels = {
        "PENDING": "Chờ duyệt hồ sơ",
        "CV_SCREENED": "Đã duyệt CV",
        "AUTO_SHORTLISTED": "Hồ sơ phù hợp",
        "INTERVIEW_INVITED": "Mời phỏng vấn AI",
        "INTERVIEW_COMPLETED": "Đã hoàn thành Phỏng vấn AI",
        "HR_INTERVIEW": "Mời Phỏng vấn trực tiếp",
        "OFFER_EXTENDED": "Gửi đề nghị nhận việc (Offer)",
        "OFFER_SENT": "Gửi đề nghị nhận việc (Offer)",
        "REJECTED": "Chưa phù hợp đợt này",
    }
    stage_name = stage_labels.get(new_stage, new_stage)
    job = await db.scalar(select(Job).where(Job.id == app.job_id))
    job_title = job.title if job else "Vị trí ứng tuyển"
    company_name = company.name if company else "Nhà tuyển dụng"

    notification = Notification(
        user_id=app.candidate_id,
        title=f"Cập nhật hồ sơ: {job_title}",
        message=f"Nhà tuyển dụng {company_name} đã chuyển hồ sơ ứng tuyển của bạn sang trạng thái: {stage_name}.",
        type="APPLICATION_STATUS_CHANGED",
        link=f"/jobs/{app.job_id}",
        is_read=False
    )
    db.add(notification)

    await db.commit()
    await db.refresh(app)

    # Gửi email thông báo tự động tới Gmail của ứng viên trong tác vụ nền (Background Task)
    try:
        candidate_user = await db.scalar(select(User).where(User.id == app.candidate_id))
        if candidate_user and candidate_user.email:
            asyncio.create_task(
                send_candidate_stage_update_email(
                    candidate_email=candidate_user.email,
                    candidate_name=candidate_user.full_name or "Ứng viên",
                    job_title=job_title,
                    company_name=company_name,
                    stage_code=new_stage,
                    stage_name=stage_name,
                    job_id=str(app.job_id) if app.job_id else None,
                )
            )
    except Exception as exc:
        # Không làm gián đoạn luồng chính nếu truy vấn user gửi email gặp lỗi
        pass

    return app

# 4. Kho Ứng viên Chủ động & Cơ chế Mở khóa Tín dụng (Talent Pool)
def _mask_email(email: str) -> str:
    if "@" not in email:
        return "***"
    username, domain = email.split("@", 1)
    if len(username) <= 2:
        return f"{username[:1]}***@{domain}"
    return f"{username[:2]}***@{domain}"

def _mask_phone(phone: Optional[str]) -> Optional[str]:
    if not phone or len(phone) < 7:
        return "0987***321"
    return f"{phone[:4]}***{phone[-3:]}"

async def search_talent_pool(
    db: AsyncSession,
    recruiter_id: UUID,
    keyword: Optional[str] = None,
    skills: Optional[List[str]] = None,
    level: Optional[str] = None,
    min_exp_years: Optional[float] = None,
    max_exp_years: Optional[float] = None,
    district_hanoi: Optional[str] = None,
    page: int = 1,
    page_size: int = 10
) -> Dict[str, Any]:
    company = await get_recruiter_company(db, recruiter_id)
    recruiter_company_id_str = str(company.id)

    # Truy vấn ứng viên đang bật tìm việc (is_job_searching == TRUE)
    # Rule PRIV-02: Không thuộc danh sách đen blocked_company_ids của ứng viên
    offset = (max(1, page) - 1) * page_size

    stmt = (
        select(Resume, CandidateProfile, User)
        .join(User, Resume.candidate_id == User.id)
        .join(CandidateProfile, User.id == CandidateProfile.user_id)
        .where(
            Resume.is_primary == True,
            Resume.is_deleted == False,
            CandidateProfile.is_job_searching == True,
            CandidateProfile.allow_recruiter_search == True,
            ~CandidateProfile.blocked_company_ids.contains([recruiter_company_id_str])
        )
    )

    if keyword and keyword.strip():
        kw = f"%{keyword.strip()}%"
        stmt = stmt.where(
            or_(
                User.full_name.ilike(kw),
                CandidateProfile.headline_title.ilike(kw),
                cast(Resume.normalized_skills, String).ilike(kw)
            )
        )

    if skills:
        for s in skills:
            if s and s.strip():
                stmt = stmt.where(Resume.normalized_skills.contains([s.strip()]))

    if level and level.strip().upper() not in ["ALL", "TẤT CẢ", ""]:
        stmt = stmt.where(CandidateProfile.current_level.ilike(f"%{level.strip()}%"))

    if min_exp_years is not None:
        stmt = stmt.where(Resume.total_exp_years >= min_exp_years)

    if max_exp_years is not None:
        stmt = stmt.where(Resume.total_exp_years <= max_exp_years)

    if district_hanoi and district_hanoi.strip():
        dh = district_hanoi.strip()
        stmt = stmt.where(
            or_(
                CandidateProfile.preferred_districts_hanoi.contains([dh]),
                User.district_hanoi.ilike(f"%{dh}%")
            )
        )

    stmt = stmt.order_by(CandidateProfile.updated_at.desc()).offset(offset).limit(page_size)
    rows = (await db.execute(stmt)).all()

    candidates_result: List[TalentPoolCandidateResponse] = []

    for resume, profile, user in rows:
        # Kiểm tra xem công ty này đã mở khóa liên hệ CV chưa
        unlock_record = await db.scalar(
            select(ResumeViewAndUnlock)
            .where(
                ResumeViewAndUnlock.company_id == company.id,
                ResumeViewAndUnlock.resume_id == resume.id,
                ResumeViewAndUnlock.is_contact_unlocked == True
            )
        )
        is_unlocked = unlock_record is not None

        # Ghi nhận lượt xem CV nếu chưa từng xem
        existing_view = await db.scalar(
            select(ResumeViewAndUnlock)
            .where(
                ResumeViewAndUnlock.company_id == company.id,
                ResumeViewAndUnlock.resume_id == resume.id
            )
        )
        if not existing_view:
            new_view = ResumeViewAndUnlock(
                company_id=company.id,
                recruiter_id=recruiter_id,
                candidate_id=user.id,
                resume_id=resume.id,
                is_contact_unlocked=False
            )
            db.add(new_view)
            await db.commit()

        # Trích xuất mục tiêu nghề nghiệp (Career Objective)
        objective = None
        if resume.parsed_json and isinstance(resume.parsed_json, dict):
            objective = (
                resume.parsed_json.get("objective")
                or resume.parsed_json.get("career_objective")
                or (resume.parsed_json.get("careerObjective") if isinstance(resume.parsed_json.get("careerObjective"), str) else None)
            )
        if not objective and profile.headline_title:
            objective = f"Mục tiêu ứng tuyển vị trí {profile.headline_title} và phát triển chuyên môn tại doanh nghiệp."

        candidates_result.append(
            TalentPoolCandidateResponse(
                resume_id=resume.id,
                candidate_id=user.id,
                candidate_name=user.full_name,
                headline_title=profile.headline_title,
                current_level=profile.current_level,
                district_hanoi=user.district_hanoi,
                total_exp_years=resume.total_exp_years,
                normalized_skills=resume.normalized_skills or [],
                is_contact_unlocked=is_unlocked,
                email=user.email if is_unlocked else _mask_email(user.email),
                phone=user.phone if is_unlocked else _mask_phone(user.phone),
                resume_url=resume.file_url if is_unlocked else None,
                objective=objective,
                parsed_json=resume.parsed_json
            )
        )

    return {
        "page": page,
        "page_size": page_size,
        "items": candidates_result
    }

async def unlock_candidate_contact(
    db: AsyncSession,
    recruiter_id: UUID,
    resume_id: UUID
) -> UnlockCVResponse:
    """
    Mở khóa thông tin liên hệ của ứng viên (-1 Credit).
    Sử dụng Khóa dòng bi quan (SELECT ... FOR UPDATE) để chống Race Condition khi mở trên nhiều tab.
    """
    company = await get_recruiter_company(db, recruiter_id)

    # 1. Khóa dòng công ty bi quan (Pessimistic Locking)
    locked_company = await db.scalar(
        select(Company)
        .where(Company.id == company.id)
        .with_for_update()
    )
    if not locked_company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy thông tin doanh nghiệp."
        )

    # 2. Lấy thông tin Resume & Ứng viên
    resume = await db.scalar(
        select(Resume).where(Resume.id == resume_id, Resume.is_deleted == False)
    )
    if not resume:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Hồ sơ ứng viên không tồn tại hoặc đã bị xóa."
        )

    candidate = await db.scalar(
        select(User).where(User.id == resume.candidate_id)
    )
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy thông tin ứng viên."
        )

    # 3. Kiểm tra xem đã mở khóa trước đó chưa
    existing_record = await db.scalar(
        select(ResumeViewAndUnlock)
        .where(
            ResumeViewAndUnlock.company_id == locked_company.id,
            ResumeViewAndUnlock.resume_id == resume.id
        )
    )

    if existing_record and existing_record.is_contact_unlocked:
        return UnlockCVResponse(
            message="Hồ sơ ứng viên này đã được mở khóa trước đó.",
            resume_id=resume.id,
            candidate_name=candidate.full_name,
            email=candidate.email,
            phone=candidate.phone,
            resume_url=resume.file_url,
            remaining_credits=locked_company.cv_unlock_credits
        )

    # 4. Cập nhật trạng thái mở khóa liên hệ (Miễn phí kết nối, chưa cần trừ Credit)
    now = datetime.now(timezone.utc)
    if existing_record:
        existing_record.is_contact_unlocked = True
        existing_record.unlocked_at = now
    else:
        new_unlock = ResumeViewAndUnlock(
            company_id=locked_company.id,
            recruiter_id=recruiter_id,
            candidate_id=candidate.id,
            resume_id=resume.id,
            is_contact_unlocked=True,
            viewed_at=now,
            unlocked_at=now
        )
        db.add(new_unlock)

    await db.commit()
    await db.refresh(locked_company)

    return UnlockCVResponse(
        message="Mở khóa hồ sơ ứng viên thành công (Miễn phí kết nối).",
        resume_id=resume.id,
        candidate_name=candidate.full_name,
        email=candidate.email,
        phone=candidate.phone,
        resume_url=resume.file_url,
        remaining_credits=locked_company.cv_unlock_credits
    )

async def send_recruiter_message_to_candidate(
    db: AsyncSession,
    recruiter_id: UUID,
    candidate_id: UUID,
    subject: str,
    content: str,
    resume_id: Optional[UUID] = None
) -> RecruiterDirectMessageResponse:
    """
    Nhà tuyển dụng chủ động gửi tin nhắn / lời mời phỏng vấn tới ứng viên.
    Tự động mở khóa liên hệ và tạo thông báo (Notification) hiển thị trên màn hình ứng viên.
    """
    company = await get_recruiter_company(db, recruiter_id)

    # 1. Kiểm tra ứng viên
    candidate = await db.scalar(select(User).where(User.id == candidate_id))
    if not candidate:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy thông tin ứng viên."
        )

    # 2. Kiểm tra danh sách chặn công ty của ứng viên
    cand_profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.user_id == candidate_id)
    )
    if cand_profile and cand_profile.blocked_company_ids:
        if str(company.id) in cand_profile.blocked_company_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Bạn không thể liên hệ với ứng viên này do chính sách bảo mật riêng tư."
            )

    # 3. Mở khóa kết nối tự động nếu có resume_id
    now = datetime.now(timezone.utc)
    if resume_id:
        existing_unlock = await db.scalar(
            select(ResumeViewAndUnlock).where(
                ResumeViewAndUnlock.company_id == company.id,
                ResumeViewAndUnlock.resume_id == resume_id
            )
        )
        if existing_unlock:
            existing_unlock.is_contact_unlocked = True
            existing_unlock.unlocked_at = now
        else:
            new_unlock = ResumeViewAndUnlock(
                company_id=company.id,
                recruiter_id=recruiter_id,
                candidate_id=candidate.id,
                resume_id=resume_id,
                is_contact_unlocked=True,
                viewed_at=now,
                unlocked_at=now
            )
            db.add(new_unlock)

    # 4. Tạo thông báo (Notification) gửi trực tiếp tới ứng viên
    notif = Notification(
        user_id=candidate.id,
        title=f"📩 Lời nhắn từ NTD {company.name}: {subject}",
        message=f"{content}\n\n(Người gửi: {company.name} - Nhà tuyển dụng trực tiếp)",
        type="RECRUITER_DIRECT_MESSAGE",
        link="/cv-builder/manage",
        is_read=False
    )
    db.add(notif)
    await db.commit()
    await db.refresh(notif)

    return RecruiterDirectMessageResponse(
        success=True,
        message=f"Đã gửi tin nhắn và lời mời tới ứng viên {candidate.full_name} thành công!",
        candidate_id=candidate.id,
        notification_id=notif.id
    )

# 5. Quản lý Tin tuyển dụng của Nhà tuyển dụng
async def list_recruiter_jobs(
    db: AsyncSession,
    recruiter_id: UUID
) -> List[Dict[str, Any]]:
    company = await get_recruiter_company(db, recruiter_id)
    stmt = (
        select(Job, RecruitmentCampaign.name.label("campaign_name"))
        .outerjoin(RecruitmentCampaign, Job.campaign_id == RecruitmentCampaign.id)
        .where(Job.company_id == company.id)
        .order_by(Job.created_at.desc())
    )
    results = await db.execute(stmt)
    rows = results.all()
    job_list = []
    for job, camp_name in rows:
        applicants_count = await db.scalar(
            select(func.count(Application.id)).where(Application.job_id == job.id)
        ) or 0
        job_list.append({
            "id": job.id,
            "campaign_id": job.campaign_id,
            "campaign_name": camp_name,
            "title": job.title,
            "level": job.level,
            "work_mode": job.work_mode,
            "district_hanoi": job.district_hanoi,
            "salary_min": job.salary_min,
            "salary_max": job.salary_max,
            "min_experience_years": job.min_experience_years,
            "must_have_skills": job.must_have_skills or [],
            "nice_to_have_skills": job.nice_to_have_skills or [],
            "description": job.description,
            "requirements": job.requirements,
            "benefits": job.benefits,
            "work_address_detail": job.work_address_detail,
            "work_time": job.work_time,
            "target_hires": job.target_hires,
            "education_level": job.education_level,
            "employment_type": job.employment_type,
            "age_range": job.age_range,
            "deadline": job.deadline,
            "category": job.category,
            "is_salary_negotiable": job.is_salary_negotiable,
            "status": job.status,
            "created_at": job.created_at,
            "applicants_count": applicants_count
        })
    return job_list

# 6. Thông tin Nhà tuyển dụng & Hồ sơ Công ty
async def get_recruiter_profile_and_company(
    db: AsyncSession,
    recruiter_id: UUID
) -> Dict[str, Any]:
    user = await db.scalar(select(User).where(User.id == recruiter_id))
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy thông tin tài khoản.")
    company = await get_recruiter_company(db, recruiter_id)
    return {
        "user_id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "user_district_hanoi": user.district_hanoi,
        "company_id": company.id,
        "company_name": company.name,
        "company_type": company.company_type,
        "size_range": company.size_range,
        "company_district_hanoi": company.district_hanoi,
        "address_detail": company.address_detail,
        "tech_stack": company.tech_stack or [],
        "description": company.description,
        "logo_url": company.logo_url,
        "tax_code": company.tax_code,
        "is_verified": company.is_verified,
        "cv_unlock_credits": company.cv_unlock_credits
    }

async def update_recruiter_profile_and_company(
    db: AsyncSession,
    recruiter_id: UUID,
    data: RecruiterProfileUpdateInput
) -> Dict[str, Any]:
    user = await db.scalar(select(User).where(User.id == recruiter_id))
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy thông tin tài khoản.")
    company = await get_recruiter_company(db, recruiter_id)

    if data.full_name is not None:
        user.full_name = data.full_name
    if data.phone is not None:
        user.phone = data.phone
    if data.user_district_hanoi is not None:
        user.district_hanoi = data.user_district_hanoi

    if data.company_name is not None:
        company.name = data.company_name
    if data.company_type is not None:
        company.company_type = data.company_type
    if data.size_range is not None:
        company.size_range = data.size_range
    if data.company_district_hanoi is not None:
        company.district_hanoi = data.company_district_hanoi
    if data.address_detail is not None:
        company.address_detail = data.address_detail
    if data.tax_code is not None:
        company.tax_code = data.tax_code
    if data.description is not None:
        company.description = data.description
    if data.tech_stack is not None:
        company.tech_stack = data.tech_stack

    await db.commit()
    await db.refresh(user)
    await db.refresh(company)

    return await get_recruiter_profile_and_company(db, recruiter_id)


# 6. Xem Báo cáo Phỏng vấn AI & Đánh giá Human-in-the-Loop cho HR
async def get_application_interview_report_for_recruiter(
    db: AsyncSession,
    recruiter_id: UUID,
    application_id: UUID,
) -> Dict[str, Any]:
    """Lấy toàn bộ báo cáo tóm tắt AI, biên bản từng câu hỏi và đánh giá của HR cho một đơn ứng tuyển."""
    from sqlalchemy.orm import selectinload

    company = await get_recruiter_company(db, recruiter_id)
    row = (
        await db.execute(
            select(Application, Job, User)
            .join(Job, Application.job_id == Job.id)
            .join(User, Application.candidate_id == User.id)
            .where(Application.id == application_id, Job.company_id == company.id)
        )
    ).first()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy đơn ứng tuyển hoặc bạn không có quyền xem báo cáo này.",
        )

    app, job, candidate = row

    sess = await db.scalar(
        select(InterviewSession)
        .where(InterviewSession.application_id == application_id)
        .options(selectinload(InterviewSession.turns))
    )

    if not sess:
        return {
            "has_interview": False,
            "application_id": str(app.id),
            "application_status": app.status,
            "candidate_name": candidate.full_name,
            "candidate_email": candidate.email,
            "job_title": job.title,
            "xai_total_score": app.xai_total_score,
            "session": None,
            "evaluation_report": None,
            "hr_review": None,
        }

    candidate_turns = [t for t in sess.turns if t.speaker == "CANDIDATE"]
    if candidate_turns and (sess.report_status != "READY" or not sess.evaluation_report):
        await InterviewService.generate_and_save_report(db, str(sess.id))
        await db.refresh(sess)

    report = sess.evaluation_report
    if not report:
        questions = sess.targeted_questions_snapshot or app.targeted_questions or DEFAULT_BACKEND_QUESTIONS
        breakdown, overall = build_question_breakdown_and_score(list(sess.turns), list(questions))
        report = {
            "executive_summary": "Ứng viên chưa hoàn thành câu trả lời nào trong phòng phỏng vấn AI.",
            "strengths": [],
            "weaknesses_and_risks": [],
            "star_scores": None,
            "cv_interview_consistency": "Chưa đủ dữ liệu đối chiếu.",
            "recommendation": "CONSIDER",
            "recommendation_reason": "Chưa có câu trả lời của ứng viên để tổng hợp.",
            "overall_score_10": overall,
            "question_breakdown": breakdown,
        }

    return {
        "has_interview": True,
        "application_id": str(app.id),
        "application_status": app.status,
        "candidate_name": candidate.full_name,
        "candidate_email": candidate.email,
        "job_title": job.title,
        "xai_total_score": app.xai_total_score,
        "session": {
            "id": str(sess.id),
            "status": sess.status,
            "report_status": sess.report_status,
            "overall_score_10": sess.overall_score_10,
            "recommendation": sess.recommendation,
            "total_core_questions": sess.total_core_questions,
            "started_at": sess.started_at.isoformat() if sess.started_at else None,
            "completed_at": sess.completed_at.isoformat() if sess.completed_at else None,
            "avg_stt_latency_ms": sess.avg_stt_latency_ms,
            "avg_llm_latency_ms": sess.avg_llm_latency_ms,
            "avg_tts_latency_ms": sess.avg_tts_latency_ms,
        },
        "evaluation_report": report,
        "hr_review": {
            "hr_score_10": sess.hr_score_10,
            "hr_notes": sess.hr_notes,
            "hr_decision": sess.hr_decision,
            "hr_reviewed_at": sess.hr_reviewed_at.isoformat() if sess.hr_reviewed_at else None,
        },
        "proctoring": {
            "risk_score": int(sess.proctoring_risk_score or 0),
            "integrity_status": sess.integrity_status or "CLEAN",
            "total_events": len(sess.proctoring_events or []),
            "events": list(sess.proctoring_events or []),
        },
    }


async def submit_hr_interview_review(
    db: AsyncSession,
    recruiter_id: UUID,
    application_id: UUID,
    review: HRInterviewReviewInput,
) -> Dict[str, Any]:
    """Lưu điểm đánh giá lại, nhận xét và quyết định của HR sau khi xem kết quả phỏng vấn AI."""
    company = await get_recruiter_company(db, recruiter_id)
    app = await db.scalar(
        select(Application)
        .join(Job, Application.job_id == Job.id)
        .where(Application.id == application_id, Job.company_id == company.id)
    )
    if not app:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy đơn ứng tuyển hoặc bạn không có quyền đánh giá.",
        )

    sess = await db.scalar(select(InterviewSession).where(InterviewSession.application_id == application_id))
    if not sess:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ứng viên chưa có phiên phỏng vấn AI nào để đánh giá.",
        )

    if review.hr_score_10 is not None:
        sess.hr_score_10 = review.hr_score_10
    if review.hr_notes is not None:
        sess.hr_notes = review.hr_notes.strip()
    if review.hr_decision is not None:
        sess.hr_decision = review.hr_decision
    sess.hr_reviewed_at = datetime.now(timezone.utc)
    sess.updated_at = datetime.now(timezone.utc)

    await db.commit()

    new_app_status = app.status
    if review.update_application_stage and review.hr_decision in ("HR_INTERVIEW", "OFFER_EXTENDED", "REJECTED"):
        updated_app = await update_application_stage(db, recruiter_id, application_id, review.hr_decision)
        new_app_status = updated_app.status

    await db.refresh(sess)
    return {
        "success": True,
        "application_id": str(app.id),
        "application_status": new_app_status,
        "hr_review": {
            "hr_score_10": sess.hr_score_10,
            "hr_notes": sess.hr_notes,
            "hr_decision": sess.hr_decision,
            "hr_reviewed_at": sess.hr_reviewed_at.isoformat() if sess.hr_reviewed_at else None,
        },
        "proctoring": {
            "risk_score": int(sess.proctoring_risk_score or 0),
            "integrity_status": sess.integrity_status or "CLEAN",
            "total_events": len(sess.proctoring_events or []),
            "events": list(sess.proctoring_events or []),
        },
    }


