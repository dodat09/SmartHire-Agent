from typing import List, Optional, Dict, Any
from uuid import UUID
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import select, update, delete, func
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.user import User, CandidateProfile
from backend.app.models.company import Company
from backend.app.models.job import Job, SavedJob
from backend.app.models.resume import Resume, ResumeViewAndUnlock
from backend.app.models.cv_builder import CVBuilderDocument
from backend.app.models.application import Application
from backend.app.schemas.candidate import (
    CandidateProfileUpdateInput,
    CandidateProfileFullResponse,
    ApplyJobInput,
    ApplicationListItemResponse,
    ResumeViewNotificationResponse
)

async def get_candidate_profile(
    db: AsyncSession,
    candidate_id: UUID
) -> CandidateProfileFullResponse:
    """Lấy thông tin chi tiết hồ sơ cá nhân và quyền riêng tư của ứng viên."""
    user = await db.scalar(select(User).where(User.id == candidate_id))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy người dùng."
        )

    profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.user_id == candidate_id)
    )
    if not profile:
        profile = CandidateProfile(user_id=candidate_id)
        db.add(profile)
        await db.commit()
        await db.refresh(profile)

    return CandidateProfileFullResponse(
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        district_hanoi=user.district_hanoi,
        avatar_url=profile.avatar_url,
        headline_title=profile.headline_title,
        current_level=profile.current_level,
        desired_salary_min=profile.desired_salary_min,
        desired_work_modes=profile.desired_work_modes or ["ONSITE", "HYBRID"],
        preferred_districts_hanoi=profile.preferred_districts_hanoi or [],
        github_url=profile.github_url,
        linkedin_url=profile.linkedin_url,
        portfolio_url=profile.portfolio_url,
        is_job_searching=profile.is_job_searching,
        allow_recruiter_search=profile.allow_recruiter_search,
        blocked_company_ids=[str(cid) for cid in (profile.blocked_company_ids or [])],
        profile_completeness=profile.profile_completeness
    )

async def update_candidate_profile(
    db: AsyncSession,
    candidate_id: UUID,
    data: CandidateProfileUpdateInput
) -> CandidateProfileFullResponse:
    """Cập nhật thông tin tìm việc và công tắc bảo mật (chặn công ty cũ)."""
    profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.user_id == candidate_id)
    )
    if not profile:
        profile = CandidateProfile(user_id=candidate_id)
        db.add(profile)

    if data.headline_title is not None:
        profile.headline_title = data.headline_title
    if data.current_level is not None:
        profile.current_level = data.current_level
    if data.desired_salary_min is not None:
        profile.desired_salary_min = data.desired_salary_min
    if data.desired_work_modes is not None:
        profile.desired_work_modes = data.desired_work_modes
    if data.preferred_districts_hanoi is not None:
        profile.preferred_districts_hanoi = data.preferred_districts_hanoi
    if data.github_url is not None:
        profile.github_url = data.github_url
    if data.linkedin_url is not None:
        profile.linkedin_url = data.linkedin_url
    if data.portfolio_url is not None:
        profile.portfolio_url = data.portfolio_url
    if data.is_job_searching is not None:
        setattr(profile, "is_job_searching", data.is_job_searching)
    if data.allow_recruiter_search is not None:
        setattr(profile, "allow_recruiter_search", data.allow_recruiter_search)
    if data.blocked_company_ids is not None:
        profile.blocked_company_ids = data.blocked_company_ids

    # Tính độ hoàn thiện hồ sơ (profile completeness)
    score = 30
    if profile.headline_title:
        score += 15
    if profile.preferred_districts_hanoi:
        score += 15
    if profile.github_url or profile.portfolio_url:
        score += 20
    if profile.desired_salary_min:
        score += 20
    profile.profile_completeness = min(100, score)
    profile.updated_at = datetime.now(timezone.utc)

    await db.commit()
    from backend.app.services.recommendation_service import invalidate_recommendation_cache
    await invalidate_recommendation_cache(candidate_id)
    return await get_candidate_profile(db, candidate_id)

async def get_companies_who_viewed_cv(
    db: AsyncSession,
    candidate_id: UUID
) -> List[ResumeViewNotificationResponse]:
    """Danh sách các nhà tuyển dụng đã xem CV của ứng viên (Rule PRIV-03)."""
    stmt = (
        select(ResumeViewAndUnlock, Company)
        .join(Company, ResumeViewAndUnlock.company_id == Company.id)
        .where(ResumeViewAndUnlock.candidate_id == candidate_id)
        .order_by(ResumeViewAndUnlock.viewed_at.desc())
    )
    rows = (await db.execute(stmt)).all()
    results = []
    for view, company in rows:
        results.append(
            ResumeViewNotificationResponse(
                company_name=company.name,
                company_type=company.company_type,
                district_hanoi=company.district_hanoi,
                viewed_at=view.viewed_at,
                is_contact_unlocked=view.is_contact_unlocked
            )
        )
    return results

async def apply_for_job(
    db: AsyncSession,
    candidate_id: UUID,
    job_id: UUID,
    data: ApplyJobInput
) -> Dict[str, Any]:
    """
    Quy trình ứng tuyển 1-Click (TopCV Rule C4):
    1. Kiểm tra tồn tại Job.
    2. Kiểm tra điều kiện nộp lại (Re-apply Cooldown): nếu đang xử lý thì chặn nộp trùng.
    3. Xác định nguồn CV (CV Builder Document hoặc Resume đã có hoặc Primary CV).
    4. Lưu bản chụp bất biến snapshot_parsed_json và snapshot_resume_url.
    5. Tạo bản ghi Application với status = 'PENDING'.
    """
    job = await db.scalar(select(Job).where(Job.id == job_id, Job.status == "PUBLISHED"))
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tin tuyển dụng không tồn tại hoặc đã đóng."
        )

    # Kiểm tra hạn nộp hồ sơ: Chặn nộp nếu công việc đã hết hạn
    from backend.app.services.recommendation_service import is_job_expired
    if is_job_expired(job.deadline_at, job.deadline):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tin tuyển dụng này đã hết hạn nộp hồ sơ ứng tuyển."
        )

    # 1. Kiểm tra đơn đã nộp
    existing_app = await db.scalar(
        select(Application).where(
            Application.candidate_id == candidate_id,
            Application.job_id == job_id
        )
    )
    active_statuses = ["PENDING", "CV_SCREENED", "AUTO_SHORTLISTED", "INTERVIEW_INVITED"]
    if existing_app and existing_app.status in active_statuses:
        if not data.update_cv:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Bạn đã ứng tuyển job này trước đó rồi. Bạn có muốn thay đổi CV ứng tuyển bằng CV mới không?"
            )

    # 2. Xác định Resume nguồn
    resume = None
    snapshot_parsed = None
    snapshot_url = None

    if data.application_id:
        old_app = await db.scalar(
            select(Application).where(
                Application.id == data.application_id,
                Application.candidate_id == candidate_id
            )
        )
        if not old_app:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy bản ghi CV đã ứng tuyển trước đó."
            )
        snapshot_parsed = old_app.snapshot_parsed_json
        snapshot_url = old_app.snapshot_resume_url
        if old_app.resume_id:
            resume = await db.scalar(select(Resume).where(Resume.id == old_app.resume_id))
    elif data.cv_builder_document_id:
        doc = await db.scalar(
            select(CVBuilderDocument).where(
                CVBuilderDocument.id == data.cv_builder_document_id,
                CVBuilderDocument.candidate_id == candidate_id
            )
        )
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy bản thiết kế CV Builder chỉ định."
            )
        snapshot_parsed = doc.content_json
        snapshot_url = f"/api/v1/cv-builder/{doc.id}/pdf"
        if doc.linked_resume_id:
            resume = await db.scalar(select(Resume).where(Resume.id == doc.linked_resume_id))
    elif data.resume_id:
        resume = await db.scalar(
            select(Resume).where(
                Resume.id == data.resume_id,
                Resume.candidate_id == candidate_id,
                Resume.is_deleted == False
            )
        )
        if not resume:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Không tìm thấy file CV đã chọn."
            )
        snapshot_parsed = resume.parsed_json
        snapshot_url = resume.file_url
    else:
        # Tự động lấy Primary CV của ứng viên, hoặc CV mới nhất đã tải lên
        resume = await db.scalar(
            select(Resume).where(
                Resume.candidate_id == candidate_id,
                Resume.is_primary == True,
                Resume.is_deleted == False
            )
        )
        if not resume:
            resume = await db.scalar(
                select(Resume).where(
                    Resume.candidate_id == candidate_id,
                    Resume.is_deleted == False
                ).order_by(Resume.created_at.desc())
            )
        if resume:
            snapshot_parsed = resume.parsed_json
            snapshot_url = resume.file_url

    # 3. Tạo bản ghi ứng tuyển mới hoặc cập nhật bản ghi cũ nếu ứng viên muốn đổi CV
    if existing_app:
        existing_app.resume_id = resume.id if resume else None
        existing_app.snapshot_resume_url = snapshot_url
        existing_app.snapshot_parsed_json = snapshot_parsed
        existing_app.applied_at = datetime.now(timezone.utc)
        existing_app.status = "PENDING"
        await db.commit()
        await db.refresh(existing_app)
        from backend.app.services.recommendation_service import invalidate_recommendation_cache
        await invalidate_recommendation_cache(candidate_id)

        # Đánh giá độ phù hợp & gợi ý cải thiện CV ngay lập tức (Module 2 XAI)
        try:
            from backend.app.services.matching_service import evaluate_and_save_application_fit
            await evaluate_and_save_application_fit(db, existing_app, job, resume)
        except Exception as e:
            print(f"[Matching XAI Warning] Không thể tính điểm tự động cho existing_app: {e}")

        return {
            "message": "Thay đổi CV ứng tuyển thành công! Nhà tuyển dụng sẽ nhận được bản CV mới nhất của bạn.",
            "application_id": existing_app.id,
            "job_id": job.id,
            "job_title": job.title,
            "status": existing_app.status,
            "applied_at": existing_app.applied_at,
            "is_updated": True
        }

    new_app = Application(
        job_id=job.id,
        candidate_id=candidate_id,
        resume_id=resume.id if resume else None,
        status="PENDING",
        snapshot_resume_url=snapshot_url,
        snapshot_parsed_json=snapshot_parsed,
        applied_at=datetime.now(timezone.utc)
    )
    db.add(new_app)
    await db.commit()
    await db.refresh(new_app)
    from backend.app.services.recommendation_service import invalidate_recommendation_cache
    await invalidate_recommendation_cache(candidate_id)

    # Đánh giá độ phù hợp & gợi ý cải thiện CV ngay lập tức (Module 2 XAI)
    try:
        from backend.app.services.matching_service import evaluate_and_save_application_fit
        await evaluate_and_save_application_fit(db, new_app, job, resume)
    except Exception as e:
        print(f"[Matching XAI Warning] Không thể tính điểm tự động cho new_app: {e}")

    return {
        "message": "Nộp đơn ứng tuyển thành công! Nhà tuyển dụng sẽ nhận được hồ sơ của bạn.",
        "application_id": new_app.id,
        "job_id": job.id,
        "job_title": job.title,
        "status": new_app.status,
        "applied_at": new_app.applied_at,
        "is_updated": False
    }

async def get_job_application_status(
    db: AsyncSession,
    candidate_id: UUID,
    job_id: UUID
) -> Dict[str, Any]:
    """Kiểm tra xem ứng viên đã nộp đơn vào job này trước đó chưa và lấy thông tin chi tiết."""
    app = await db.scalar(
        select(Application).where(
            Application.candidate_id == candidate_id,
            Application.job_id == job_id
        )
    )
    applicant_count = await db.scalar(
        select(func.count(Application.id)).where(Application.job_id == job_id)
    ) or 0

    if not app:
        return {
            "has_applied": False,
            "application": None,
            "applicant_count": applicant_count
        }

    parsed = app.snapshot_parsed_json or {}
    cv_title = parsed.get("cv_title") or parsed.get("title")
    if not cv_title and app.snapshot_resume_url:
        import os
        cv_title = os.path.basename(str(app.snapshot_resume_url)).split('_', 1)[-1]

    stage_labels = {
        "PENDING": "Chờ duyệt hồ sơ",
        "CV_SCREENED": "Đã duyệt CV",
        "AUTO_SHORTLISTED": "Hồ sơ phù hợp",
        "INTERVIEW_INVITED": "Mời phỏng vấn",
        "OFFER_EXTENDED": "Gửi đề nghị nhận việc (Offer)",
        "REJECTED": "Chưa phù hợp đợt này",
    }

    applied_time_str = app.applied_at.strftime("%d/%m/%Y %H:%M") if app.applied_at else ""
    applied_date_str = app.applied_at.strftime("%d/%m/%Y") if app.applied_at else ""

    return {
        "has_applied": True,
        "applicant_count": applicant_count,
        "application": {
            "id": str(app.id),
            "status": app.status,
            "status_label": stage_labels.get(app.status, app.status),
            "applied_at": applied_time_str,
            "applied_date": applied_date_str,
            "cv_title": cv_title or "CV đã ứng tuyển",
            "snapshot_resume_url": app.snapshot_resume_url,
            "snapshot_parsed_json": app.snapshot_parsed_json
        }
    }


async def get_candidate_applications(
    db: AsyncSession,
    candidate_id: UUID
) -> List[ApplicationListItemResponse]:
    """Danh sách các công việc ứng viên đã nộp đơn."""
    stmt = (
        select(Application, Job, Company)
        .join(Job, Application.job_id == Job.id)
        .join(Company, Job.company_id == Company.id)
        .where(Application.candidate_id == candidate_id)
        .order_by(Application.applied_at.desc())
    )
    rows = (await db.execute(stmt)).all()
    results = []
    for app, job, company in rows:
        results.append(
            ApplicationListItemResponse(
                id=app.id,
                job_id=job.id,
                job_title=job.title,
                company_name=company.name,
                company_logo=company.logo_url,
                district_hanoi=job.district_hanoi,
                salary_min=job.salary_min,
                salary_max=job.salary_max,
                status=app.status,
                xai_total_score=app.xai_total_score,
                applied_at=app.applied_at
            )
        )
    return results

async def toggle_save_job(
    db: AsyncSession,
    candidate_id: UUID,
    job_id: UUID
) -> Dict[str, Any]:
    """Lưu hoặc bỏ lưu công việc (Bookmark)."""
    saved = await db.scalar(
        select(SavedJob).where(
            SavedJob.candidate_id == candidate_id,
            SavedJob.job_id == job_id
        )
    )
    if saved:
        await db.delete(saved)
        await db.commit()
        from backend.app.services.recommendation_service import invalidate_recommendation_cache
        await invalidate_recommendation_cache(candidate_id)
        return {"job_id": job_id, "is_saved": False, "message": "Đã bỏ lưu tin tuyển dụng."}
    else:
        new_saved = SavedJob(candidate_id=candidate_id, job_id=job_id)
        db.add(new_saved)
        await db.commit()
        from backend.app.services.recommendation_service import invalidate_recommendation_cache
        await invalidate_recommendation_cache(candidate_id)
        return {"job_id": job_id, "is_saved": True, "message": "Đã lưu tin tuyển dụng thành công."}

async def get_candidate_resumes_for_apply(
    db: AsyncSession,
    candidate_id: UUID
) -> List[Dict[str, Any]]:
    """
    Lấy danh sách những CV đã ứng tuyển trước đó của ứng viên và các CV có sẵn trong tài khoản.
    Dữ liệu được truy vấn 100% từ Database (bảng applications, resumes, cv_builder_documents).
    KHÔNG tự động seed dữ liệu giả định. Đơn/CV mới nhất sẽ tự động nhận cờ is_recent = True.
    """
    results: List[Dict[str, Any]] = []
    seen_resume_ids = set()
    seen_builder_ids = set()

    # 1. Truy vấn các đơn đã ứng tuyển trước đó của ứng viên
    app_stmt = (
        select(Application)
        .where(Application.candidate_id == candidate_id)
        .order_by(Application.applied_at.desc())
    )
    apps = (await db.scalars(app_stmt)).all()

    for idx, app in enumerate(apps):
        parsed = app.snapshot_parsed_json or {}
        cv_title = parsed.get("cv_title") or parsed.get("title")
        applied_time_str = app.applied_at.strftime("%d/%m/%Y %H:%M")

        is_pdf = bool(app.snapshot_resume_url and app.snapshot_resume_url.lower().endswith(".pdf")) or (cv_title and cv_title.lower().endswith(".pdf"))
        
        # Nếu chưa có cv_title hoặc parsed bị rỗng, tìm trong resume liên kết
        if app.resume_id:
            seen_resume_ids.add(app.resume_id)
            if not parsed or not cv_title:
                linked_res = await db.scalar(select(Resume).where(Resume.id == app.resume_id))
                if linked_res:
                    if not parsed:
                        parsed = linked_res.parsed_json or {}
                    if not cv_title:
                        cv_title = linked_res.file_name

        if not cv_title:
            if app.snapshot_resume_url:
                import os
                cv_title = os.path.basename(str(app.snapshot_resume_url)).split('_', 1)[-1]
            else:
                cv_title = "DoTienDat.pdf" if is_pdf else "CV ứng tuyển"

        type_label = f"CV tải lên - {applied_time_str}" if is_pdf else f"CV online - {applied_time_str}"

        results.append({
            "id": str(app.id),
            "title": cv_title,
            "type": type_label,
            "updated_at": applied_time_str,
            "is_recent": len(results) == 0,
            "source_type": "APPLICATION",
            "application_id": str(app.id),
            "resume_id": str(app.resume_id) if app.resume_id else None,
            "file_url": app.snapshot_resume_url,
            "content": parsed
        })

    # 2. Truy vấn các file CV đã tải lên trong tài khoản (chưa nộp đơn hoặc file vừa upload)
    resume_stmt = (
        select(Resume)
        .where(
            Resume.candidate_id == candidate_id,
            Resume.is_deleted == False
        )
        .order_by(Resume.created_at.desc())
    )
    resumes = (await db.scalars(resume_stmt)).all()

    for res in resumes:
        if res.id in seen_resume_ids:
            continue
        created_time_str = res.created_at.strftime("%d/%m/%Y %H:%M")
        parsed = res.parsed_json or {}
        cv_title = res.file_name or parsed.get("cv_title") or "CV tải lên"

        results.append({
            "id": str(res.id),
            "title": cv_title,
            "type": f"CV tải lên - {created_time_str}",
            "updated_at": created_time_str,
            "is_recent": len(results) == 0,
            "source_type": "RESUME",
            "resume_id": str(res.id),
            "file_url": res.file_url,
            "content": parsed
        })

    # 3. Truy vấn các bản CV Builder trực tuyến của ứng viên
    cv_doc_stmt = (
        select(CVBuilderDocument)
        .where(CVBuilderDocument.candidate_id == candidate_id)
        .order_by(CVBuilderDocument.updated_at.desc())
    )
    cv_docs = (await db.scalars(cv_doc_stmt)).all()
    for doc in cv_docs:
        doc_time_str = doc.updated_at.strftime("%d/%m/%Y %H:%M")
        p_info = doc.content_json.get("personalInfo", {}) if isinstance(doc.content_json, dict) else {}
        results.append({
            "id": str(doc.id),
            "title": doc.title or "CV trực tuyến",
            "type": f"CV online - {doc_time_str}",
            "updated_at": doc_time_str,
            "is_recent": len(results) == 0,
            "source_type": "CV_BUILDER",
            "cv_builder_document_id": str(doc.id),
            "file_url": f"/api/v1/cv-builder/{doc.id}/pdf",
            "theme_color_hex": doc.theme_color_hex or "#00B14F",
            "candidate_name": p_info.get("fullName") or doc.content_json.get("fullName"),
            "candidate_title": p_info.get("jobTitle") or p_info.get("title") or doc.content_json.get("jobTitle"),
            "content": doc.content_json
        })

    return results
