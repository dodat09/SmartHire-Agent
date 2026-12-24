from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy import select, func, desc, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from backend.app.models.user import User, CandidateProfile
from backend.app.models.company import Company, RecruitmentCampaign
from backend.app.models.job import Job
from backend.app.models.application import Application
from backend.app.models.resume import Resume
from backend.app.models.interview import InterviewSession
from backend.app.models.cv_template import CVTemplate
from backend.app.models.notification import Notification
from backend.app.models.chatbot import ChatSession, ChatMessage
from backend.app.models.admin import MasterCategory, AdminAuditLog
from backend.app.services.auth_service import hash_password
from backend.app.modules.ai_interviewer.service import InterviewService, DEFAULT_BACKEND_QUESTIONS
from backend.app.modules.ai_interviewer.post_interview_evaluator import build_question_breakdown_and_score
from backend.app.schemas.admin import (
    AdminCreateUserInput,
    AdminCVTemplateCreateInput,
    AdminCVTemplateUpdateInput,
    AdminCategoryCreateInput,
    AdminCategoryUpdateInput,
    AdminBroadcastNotificationInput,
)

DEFAULT_MASTER_CATEGORIES = [
    # Ngành nghề IT
    {"group_code": "INDUSTRY", "code": "IT_SOFTWARE", "name": "IT - Phần mềm / Backend / Frontend", "sort_order": 1},
    {"group_code": "INDUSTRY", "code": "AI_DATA", "name": "AI / Machine Learning / Data Science", "sort_order": 2},
    {"group_code": "INDUSTRY", "code": "DEVOPS_CLOUD", "name": "DevOps / Cloud / Hạ tầng", "sort_order": 3},
    {"group_code": "INDUSTRY", "code": "QA_TESTER", "name": "QA / QC / Automation Testing", "sort_order": 4},
    {"group_code": "INDUSTRY", "code": "PRODUCT_BA", "name": "Business Analyst / Product Owner", "sort_order": 5},
    # Kỹ năng chuẩn
    {"group_code": "SKILL", "code": "PYTHON_FASTAPI", "name": "Python / FastAPI", "sort_order": 1},
    {"group_code": "SKILL", "code": "REACT_NEXTJS", "name": "React / Next.js / TypeScript", "sort_order": 2},
    {"group_code": "SKILL", "code": "POSTGRESQL", "name": "PostgreSQL / pgvector", "sort_order": 3},
    {"group_code": "SKILL", "code": "DOCKER_K8S", "name": "Docker / Kubernetes", "sort_order": 4},
    {"group_code": "SKILL", "code": "REDIS_CELERY", "name": "Redis / Celery / Message Queue", "sort_order": 5},
    # Khu vực Hà Nội
    {"group_code": "DISTRICT", "code": "CAU_GIAY", "name": "Cầu Giấy", "sort_order": 1},
    {"group_code": "DISTRICT", "code": "NAM_TU_LIEM", "name": "Nam Từ Liêm", "sort_order": 2},
    {"group_code": "DISTRICT", "code": "DONG_DA", "name": "Đống Đa", "sort_order": 3},
    {"group_code": "DISTRICT", "code": "THANH_XUAN", "name": "Thanh Xuân", "sort_order": 4},
    {"group_code": "DISTRICT", "code": "HOAN_KIEM", "name": "Hoàn Kiếm", "sort_order": 5},
    {"group_code": "DISTRICT", "code": "HOA_LAC", "name": "Hòa Lạc (Thạch Thất)", "sort_order": 6},
    # Tham số cấu hình hệ thống
    {
        "group_code": "SYSTEM_SETTING",
        "code": "DEFAULT_COMPANY_CREDITS",
        "name": "Số lượt mở khóa CV tặng mặc định cho công ty mới",
        "value_text": "20",
        "sort_order": 1,
    },
    {
        "group_code": "SYSTEM_SETTING",
        "code": "MAX_INTERVIEW_MINUTES",
        "name": "Thời lượng tối đa mỗi phiên phỏng vấn AI (phút)",
        "value_text": "20",
        "sort_order": 2,
    },
    {
        "group_code": "SYSTEM_SETTING",
        "code": "PROCTORING_HIGH_RISK_THRESHOLD",
        "name": "Ngưỡng điểm rủi ro gian lận cảnh báo HIGH_RISK (0-100)",
        "value_text": "40",
        "sort_order": 3,
    },
]


async def seed_default_master_categories(db: AsyncSession) -> None:
    """Nạp danh mục chuẩn và cấu hình hệ thống mặc định nếu chưa tồn tại."""
    try:
        for item in DEFAULT_MASTER_CATEGORIES:
            exists = await db.scalar(
                select(MasterCategory.id).where(
                    MasterCategory.group_code == item["group_code"],
                    MasterCategory.code == item["code"],
                )
            )
            if not exists:
                db.add(MasterCategory(**item))
        await db.commit()
    except Exception as exc:
        await db.rollback()
        print(f"[MASTER CATEGORY SEED NOTICE]: {exc}")


async def _write_audit_log(
    db: AsyncSession,
    admin_user: User,
    action: str,
    target_type: str,
    target_id: Optional[str],
    detail: Dict[str, Any],
) -> None:
    db.add(
        AdminAuditLog(
            admin_id=admin_user.id,
            admin_email=admin_user.email,
            action=action,
            target_type=target_type,
            target_id=target_id,
            detail=detail,
        )
    )


async def get_admin_dashboard_overview(db: AsyncSession) -> Dict[str, Any]:
    total_users = (await db.scalar(select(func.count(User.id)))) or 0
    candidates_count = (await db.scalar(select(func.count(User.id)).where(User.role == "CANDIDATE"))) or 0
    recruiters_count = (await db.scalar(select(func.count(User.id)).where(User.role == "RECRUITER"))) or 0
    locked_users_count = (await db.scalar(select(func.count(User.id)).where(User.is_active == False))) or 0

    total_companies = (await db.scalar(select(func.count(Company.id)))) or 0
    verified_companies = (await db.scalar(select(func.count(Company.id)).where(Company.is_verified == True))) or 0
    pending_companies = total_companies - verified_companies

    total_jobs = (await db.scalar(select(func.count(Job.id)))) or 0
    published_jobs = (await db.scalar(select(func.count(Job.id)).where(Job.status == "PUBLISHED"))) or 0

    total_apps = (await db.scalar(select(func.count(Application.id)))) or 0
    tampered_apps = (await db.scalar(select(func.count(Application.id)).where(Application.is_tampered == True))) or 0

    # Phân bổ phễu đơn ứng tuyển
    status_rows = (
        await db.execute(select(Application.status, func.count(Application.id)).group_by(Application.status))
    ).all()
    application_funnel = {row[0]: int(row[1]) for row in status_rows}

    total_interviews = (await db.scalar(select(func.count(InterviewSession.id)))) or 0
    completed_interviews = (
        await db.scalar(select(func.count(InterviewSession.id)).where(InterviewSession.status == "COMPLETED"))
    ) or 0
    high_risk_interviews = (
        await db.scalar(select(func.count(InterviewSession.id)).where(InterviewSession.integrity_status == "HIGH_RISK"))
    ) or 0
    warning_interviews = (
        await db.scalar(select(func.count(InterviewSession.id)).where(InterviewSession.integrity_status == "WARNING"))
    ) or 0

    avg_latencies_row = (
        await db.execute(
            select(
                func.avg(InterviewSession.avg_stt_latency_ms),
                func.avg(InterviewSession.avg_llm_latency_ms),
                func.avg(InterviewSession.avg_tts_latency_ms),
                func.avg(InterviewSession.overall_score_10),
            )
        )
    ).first()

    total_templates = (await db.scalar(select(func.count(CVTemplate.id)))) or 0
    total_chat_sessions = (await db.scalar(select(func.count(ChatSession.id)))) or 0
    total_chat_messages = (await db.scalar(select(func.count(ChatMessage.id)))) or 0

    # Công ty chờ duyệt E-KYC mới nhất
    pending_comp_rows = (
        await db.execute(
            select(Company, User.email)
            .join(User, Company.recruiter_id == User.id)
            .where(Company.is_verified == False)
            .order_by(Company.created_at.desc())
            .limit(5)
        )
    ).all()

    # Phiên phỏng vấn rủi ro gần nhất
    risky_sess_rows = (
        await db.execute(
            select(InterviewSession, User.full_name, Job.title)
            .join(User, InterviewSession.candidate_id == User.id)
            .join(Job, InterviewSession.job_id == Job.id)
            .where(InterviewSession.proctoring_risk_score >= 15)
            .order_by(InterviewSession.updated_at.desc())
            .limit(5)
        )
    ).all()

    return {
        "kpis": {
            "total_users": total_users,
            "candidates_count": candidates_count,
            "recruiters_count": recruiters_count,
            "locked_users_count": locked_users_count,
            "total_companies": total_companies,
            "verified_companies": verified_companies,
            "pending_companies": pending_companies,
            "total_jobs": total_jobs,
            "published_jobs": published_jobs,
            "total_applications": total_apps,
            "tampered_applications": tampered_apps,
            "total_interviews": total_interviews,
            "completed_interviews": completed_interviews,
            "high_risk_interviews": high_risk_interviews,
            "warning_interviews": warning_interviews,
            "total_templates": total_templates,
            "total_chat_sessions": total_chat_sessions,
            "total_chat_messages": total_chat_messages,
        },
        "ai_benchmarks": {
            "avg_stt_latency_ms": round(float(avg_latencies_row[0] or 0), 1) if avg_latencies_row else 0,
            "avg_llm_latency_ms": round(float(avg_latencies_row[1] or 0), 1) if avg_latencies_row else 0,
            "avg_tts_latency_ms": round(float(avg_latencies_row[2] or 0), 1) if avg_latencies_row else 0,
            "avg_interview_score_10": round(float(avg_latencies_row[3] or 0), 2) if avg_latencies_row else 0,
        },
        "application_funnel": application_funnel,
        "pending_verifications": [
            {
                "id": str(c.id),
                "name": c.name,
                "tax_code": c.tax_code,
                "district_hanoi": c.district_hanoi,
                "recruiter_email": email,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
            for c, email in pending_comp_rows
        ],
        "recent_proctoring_alerts": [
            {
                "session_id": str(s.id),
                "application_id": str(s.application_id),
                "candidate_name": full_name,
                "job_title": job_title,
                "risk_score": s.proctoring_risk_score,
                "integrity_status": s.integrity_status,
                "events_count": len(s.proctoring_events or []),
            }
            for s, full_name, job_title in risky_sess_rows
        ],
    }


async def list_users_for_admin(
    db: AsyncSession,
    search: Optional[str] = None,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    page: int = 1,
    page_size: int = 20,
) -> Dict[str, Any]:
    stmt = select(User)
    count_stmt = select(func.count(User.id))

    filters = []
    if search and search.strip():
        kw = f"%{search.strip()}%"
        filters.append(or_(User.email.ilike(kw), User.full_name.ilike(kw), User.phone.ilike(kw)))
    if role and role != "ALL":
        filters.append(User.role == role.upper())
    if is_active is not None:
        filters.append(User.is_active == is_active)

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = (await db.scalar(count_stmt)) or 0
    rows = (
        await db.execute(
            stmt.order_by(User.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).scalars().all()

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            {
                "id": str(u.id),
                "email": u.email,
                "full_name": u.full_name,
                "role": u.role,
                "phone": u.phone,
                "district_hanoi": u.district_hanoi,
                "is_active": u.is_active,
                "created_at": u.created_at.isoformat() if u.created_at else None,
            }
            for u in rows
        ],
    }


async def create_user_by_admin(
    db: AsyncSession,
    admin_user: User,
    data: AdminCreateUserInput,
) -> Dict[str, Any]:
    email_clean = data.email.strip().lower()
    exists = await db.scalar(select(User).where(User.email == email_clean))
    if exists:
        raise HTTPException(status_code=400, detail="Email đã tồn tại trong hệ thống.")

    role_upper = data.role.upper()
    if role_upper not in ("CANDIDATE", "RECRUITER", "ADMIN"):
        raise HTTPException(status_code=400, detail="Vai trò không hợp lệ.")

    user = User(
        email=email_clean,
        password_hash=hash_password(data.password),
        full_name=data.full_name.strip(),
        role=role_upper,
        phone=data.phone,
        district_hanoi=data.district_hanoi or "Cầu Giấy",
        is_active=True,
    )
    db.add(user)
    await db.flush()

    if role_upper == "CANDIDATE":
        db.add(CandidateProfile(user_id=user.id, headline_title="Ứng viên IT", current_level="JUNIOR"))
    elif role_upper == "RECRUITER":
        db.add(
            Company(
                recruiter_id=user.id,
                name=f"Công ty của {user.full_name}",
                district_hanoi=user.district_hanoi or "Cầu Giấy",
                is_verified=True,
                cv_unlock_credits=20,
            )
        )

    await _write_audit_log(
        db,
        admin_user,
        "USER_CREATED",
        "USER",
        str(user.id),
        {"email": user.email, "role": user.role},
    )
    await db.commit()
    return {"id": str(user.id), "email": user.email, "role": user.role, "full_name": user.full_name}


async def update_user_status_by_admin(
    db: AsyncSession,
    admin_user: User,
    target_user_id: UUID,
    is_active: bool,
    reason: Optional[str] = None,
) -> Dict[str, Any]:
    if str(admin_user.id) == str(target_user_id) and not is_active:
        raise HTTPException(status_code=400, detail="Không thể tự khóa tài khoản Quản trị viên đang đăng nhập.")

    user = await db.scalar(select(User).where(User.id == target_user_id))
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng.")

    user.is_active = is_active
    await _write_audit_log(
        db,
        admin_user,
        "USER_STATUS_UPDATED",
        "USER",
        str(user.id),
        {"email": user.email, "is_active": is_active, "reason": reason},
    )
    await db.commit()
    return {"id": str(user.id), "is_active": user.is_active}


async def update_user_role_by_admin(
    db: AsyncSession,
    admin_user: User,
    target_user_id: UUID,
    new_role: str,
) -> Dict[str, Any]:
    role_upper = new_role.upper()
    if role_upper not in ("CANDIDATE", "RECRUITER", "ADMIN"):
        raise HTTPException(status_code=400, detail="Vai trò không hợp lệ.")
    if str(admin_user.id) == str(target_user_id) and role_upper != "ADMIN":
        raise HTTPException(status_code=400, detail="Không thể tự hạ quyền của chính mình.")

    user = await db.scalar(select(User).where(User.id == target_user_id))
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng.")

    old_role = user.role
    user.role = role_upper
    await _write_audit_log(
        db,
        admin_user,
        "USER_ROLE_UPDATED",
        "USER",
        str(user.id),
        {"email": user.email, "old_role": old_role, "new_role": role_upper},
    )
    await db.commit()
    return {"id": str(user.id), "role": user.role}


async def list_companies_for_admin(
    db: AsyncSession,
    search: Optional[str] = None,
    is_verified: Optional[bool] = None,
    page: int = 1,
    page_size: int = 20,
) -> Dict[str, Any]:
    stmt = select(Company, User).join(User, Company.recruiter_id == User.id)
    count_stmt = select(func.count(Company.id)).join(User, Company.recruiter_id == User.id)

    filters = []
    if search and search.strip():
        kw = f"%{search.strip()}%"
        filters.append(or_(Company.name.ilike(kw), Company.tax_code.ilike(kw), User.email.ilike(kw)))
    if is_verified is not None:
        filters.append(Company.is_verified == is_verified)

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = (await db.scalar(count_stmt)) or 0
    rows = (
        await db.execute(
            stmt.order_by(Company.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()

    job_counts_rows = (
        await db.execute(select(Job.company_id, func.count(Job.id)).group_by(Job.company_id))
    ).all()
    job_counts = {str(r[0]): int(r[1]) for r in job_counts_rows}

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            {
                "id": str(c.id),
                "name": c.name,
                "tax_code": c.tax_code,
                "company_type": c.company_type,
                "size_range": c.size_range,
                "district_hanoi": c.district_hanoi,
                "is_verified": c.is_verified,
                "cv_unlock_credits": c.cv_unlock_credits,
                "recruiter_id": str(u.id),
                "recruiter_email": u.email,
                "recruiter_name": u.full_name,
                "jobs_count": job_counts.get(str(c.id), 0),
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
            for c, u in rows
        ],
    }


async def verify_company_by_admin(
    db: AsyncSession,
    admin_user: User,
    company_id: UUID,
    is_verified: bool,
    note: Optional[str] = None,
) -> Dict[str, Any]:
    company = await db.scalar(select(Company).where(Company.id == company_id))
    if not company:
        raise HTTPException(status_code=404, detail="Không tìm thấy công ty.")

    company.is_verified = is_verified
    db.add(
        Notification(
            user_id=company.recruiter_id,
            title="Cập nhật xác thực Doanh nghiệp (E-KYC)",
            message=(
                f"Doanh nghiệp {company.name} đã được Quản trị viên xác thực thành công."
                if is_verified
                else f"Trạng thái xác thực của {company.name} đã bị thu hồi/tạm giữ. {note or ''}"
            ),
            type="COMPANY_VERIFICATION",
            link="/studio/campaigns",
            is_read=False,
        )
    )
    await _write_audit_log(
        db,
        admin_user,
        "COMPANY_VERIFIED",
        "COMPANY",
        str(company.id),
        {"company_name": company.name, "is_verified": is_verified, "note": note},
    )
    await db.commit()
    return {"id": str(company.id), "is_verified": company.is_verified}


async def adjust_company_credits_by_admin(
    db: AsyncSession,
    admin_user: User,
    company_id: UUID,
    delta: int,
    reason: Optional[str] = None,
) -> Dict[str, Any]:
    company = await db.scalar(select(Company).where(Company.id == company_id))
    if not company:
        raise HTTPException(status_code=404, detail="Không tìm thấy công ty.")

    new_credits = max(0, int(company.cv_unlock_credits or 0) + int(delta))
    old_credits = int(company.cv_unlock_credits or 0)
    company.cv_unlock_credits = new_credits

    db.add(
        Notification(
            user_id=company.recruiter_id,
            title="Điều chỉnh Tín dụng mở khóa CV",
            message=f"Tài khoản công ty {company.name} vừa được điều chỉnh {'+' if delta >= 0 else ''}{delta} credit (Số dư mới: {new_credits}).",
            type="COMPANY_CREDITS",
            link="/studio/talent-pool",
            is_read=False,
        )
    )
    await _write_audit_log(
        db,
        admin_user,
        "CREDITS_ADJUSTED",
        "COMPANY",
        str(company.id),
        {"company_name": company.name, "old_credits": old_credits, "delta": delta, "new_credits": new_credits, "reason": reason},
    )
    await db.commit()
    return {"id": str(company.id), "cv_unlock_credits": new_credits}


async def list_jobs_for_admin(
    db: AsyncSession,
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    page: int = 1,
    page_size: int = 20,
) -> Dict[str, Any]:
    stmt = select(Job, Company.name).join(Company, Job.company_id == Company.id)
    count_stmt = select(func.count(Job.id)).join(Company, Job.company_id == Company.id)

    filters = []
    if search and search.strip():
        kw = f"%{search.strip()}%"
        filters.append(or_(Job.title.ilike(kw), Company.name.ilike(kw)))
    if status_filter and status_filter != "ALL":
        filters.append(Job.status == status_filter.upper())

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = (await db.scalar(count_stmt)) or 0
    rows = (
        await db.execute(
            stmt.order_by(Job.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()

    app_counts_rows = (
        await db.execute(select(Application.job_id, func.count(Application.id)).group_by(Application.job_id))
    ).all()
    app_counts = {str(r[0]): int(r[1]) for r in app_counts_rows}

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            {
                "id": str(j.id),
                "title": j.title,
                "company_name": comp_name,
                "level": j.level,
                "work_mode": j.work_mode,
                "district_hanoi": j.district_hanoi,
                "salary_min": j.salary_min,
                "salary_max": j.salary_max,
                "is_salary_negotiable": j.is_salary_negotiable,
                "status": j.status,
                "applicants_count": app_counts.get(str(j.id), 0),
                "created_at": j.created_at.isoformat() if j.created_at else None,
            }
            for j, comp_name in rows
        ],
    }


async def update_job_status_by_admin(
    db: AsyncSession,
    admin_user: User,
    job_id: UUID,
    new_status: str,
    reason: Optional[str] = None,
) -> Dict[str, Any]:
    allowed = ("DRAFT", "PUBLISHED", "PAUSED", "EXPIRED", "CLOSED")
    st = new_status.upper()
    if st not in allowed:
        raise HTTPException(status_code=400, detail="Trạng thái tin tuyển dụng không hợp lệ.")

    job = await db.scalar(select(Job).where(Job.id == job_id).options(selectinload(Job.company)))
    if not job:
        raise HTTPException(status_code=404, detail="Không tìm thấy tin tuyển dụng.")

    old_status = job.status
    job.status = st
    if job.company:
        db.add(
            Notification(
                user_id=job.company.recruiter_id,
                title=f"Kiểm duyệt tin tuyển dụng: {job.title}",
                message=f"Quản trị viên đã chuyển tin tuyển dụng của bạn sang trạng thái {st}. {reason or ''}",
                type="JOB_MODERATION",
                link=f"/studio/jobs/{job.id}/applicants",
                is_read=False,
            )
        )
    await _write_audit_log(
        db,
        admin_user,
        "JOB_STATUS_UPDATED",
        "JOB",
        str(job.id),
        {"title": job.title, "old_status": old_status, "new_status": st, "reason": reason},
    )
    await db.commit()
    return {"id": str(job.id), "status": job.status}


async def list_applications_for_admin(
    db: AsyncSession,
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    tampered_only: bool = False,
    page: int = 1,
    page_size: int = 20,
) -> Dict[str, Any]:
    stmt = (
        select(Application, User, Job, Company.name)
        .join(User, Application.candidate_id == User.id)
        .join(Job, Application.job_id == Job.id)
        .join(Company, Job.company_id == Company.id)
    )
    count_stmt = (
        select(func.count(Application.id))
        .join(User, Application.candidate_id == User.id)
        .join(Job, Application.job_id == Job.id)
        .join(Company, Job.company_id == Company.id)
    )

    filters = []
    if search and search.strip():
        kw = f"%{search.strip()}%"
        filters.append(or_(User.full_name.ilike(kw), User.email.ilike(kw), Job.title.ilike(kw), Company.name.ilike(kw)))
    if status_filter and status_filter != "ALL":
        filters.append(Application.status == status_filter.upper())
    if tampered_only:
        filters.append(Application.is_tampered == True)

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = (await db.scalar(count_stmt)) or 0
    rows = (
        await db.execute(
            stmt.order_by(Application.applied_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            {
                "id": str(app.id),
                "candidate_id": str(cand.id),
                "candidate_name": cand.full_name,
                "candidate_email": cand.email,
                "job_title": job.title,
                "company_name": comp_name,
                "status": app.status,
                "xai_total_score": app.xai_total_score,
                "is_tampered": app.is_tampered,
                "risk_score": app.risk_score,
                "tamper_reasons": app.tamper_reasons or [],
                "applied_at": app.applied_at.isoformat() if app.applied_at else None,
            }
            for app, cand, job, comp_name in rows
        ],
    }


async def list_interviews_for_admin(
    db: AsyncSession,
    search: Optional[str] = None,
    integrity_filter: Optional[str] = None,
    page: int = 1,
    page_size: int = 20,
) -> Dict[str, Any]:
    stmt = (
        select(InterviewSession, User, Job, Company.name)
        .join(User, InterviewSession.candidate_id == User.id)
        .join(Job, InterviewSession.job_id == Job.id)
        .join(Company, Job.company_id == Company.id)
    )
    count_stmt = (
        select(func.count(InterviewSession.id))
        .join(User, InterviewSession.candidate_id == User.id)
        .join(Job, InterviewSession.job_id == Job.id)
        .join(Company, Job.company_id == Company.id)
    )

    filters = []
    if search and search.strip():
        kw = f"%{search.strip()}%"
        filters.append(or_(User.full_name.ilike(kw), User.email.ilike(kw), Job.title.ilike(kw), Company.name.ilike(kw)))
    if integrity_filter and integrity_filter != "ALL":
        filters.append(InterviewSession.integrity_status == integrity_filter.upper())

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    total = (await db.scalar(count_stmt)) or 0
    rows = (
        await db.execute(
            stmt.order_by(InterviewSession.updated_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).all()

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            {
                "id": str(s.id),
                "application_id": str(s.application_id),
                "candidate_id": str(cand.id),
                "candidate_name": cand.full_name,
                "candidate_email": cand.email,
                "job_title": job.title,
                "company_name": comp_name,
                "status": s.status,
                "report_status": s.report_status,
                "overall_score_10": s.overall_score_10,
                "recommendation": s.recommendation,
                "hr_score_10": s.hr_score_10,
                "hr_decision": s.hr_decision,
                "proctoring_risk_score": s.proctoring_risk_score,
                "integrity_status": s.integrity_status,
                "proctoring_events_count": len(s.proctoring_events or []),
                "avg_stt_latency_ms": s.avg_stt_latency_ms,
                "avg_llm_latency_ms": s.avg_llm_latency_ms,
                "avg_tts_latency_ms": s.avg_tts_latency_ms,
                "completed_at": s.completed_at.isoformat() if s.completed_at else None,
                "created_at": s.created_at.isoformat() if s.created_at else None,
            }
            for s, cand, job, comp_name in rows
        ],
    }


async def get_interview_report_for_admin(db: AsyncSession, session_id: UUID) -> Dict[str, Any]:
    sess = await db.scalar(
        select(InterviewSession)
        .where(InterviewSession.id == session_id)
        .options(
            selectinload(InterviewSession.candidate),
            selectinload(InterviewSession.job),
            selectinload(InterviewSession.application),
            selectinload(InterviewSession.turns),
        )
    )
    if not sess:
        raise HTTPException(status_code=404, detail="Không tìm thấy phiên phỏng vấn.")

    candidate_turns = [t for t in sess.turns if t.speaker == "CANDIDATE"]
    if candidate_turns and (sess.report_status != "READY" or not sess.evaluation_report):
        await InterviewService.generate_and_save_report(db, str(sess.id))
        await db.refresh(sess)

    report = sess.evaluation_report
    if not report:
        questions = sess.targeted_questions_snapshot or (sess.application.targeted_questions if sess.application else None) or DEFAULT_BACKEND_QUESTIONS
        breakdown, overall = build_question_breakdown_and_score(list(sess.turns), list(questions))
        report = {
            "executive_summary": "Phiên chưa có câu trả lời hoàn chỉnh.",
            "strengths": [],
            "weaknesses_and_risks": [],
            "star_scores": None,
            "cv_interview_consistency": "Chưa đủ dữ liệu.",
            "recommendation": "CONSIDER",
            "recommendation_reason": "Chưa đủ dữ liệu.",
            "overall_score_10": overall,
            "question_breakdown": breakdown,
        }

    return {
        "session_id": str(sess.id),
        "application_id": str(sess.application_id),
        "status": sess.status,
        "candidate_name": sess.candidate.full_name if sess.candidate else "Ứng viên",
        "candidate_email": sess.candidate.email if sess.candidate else None,
        "job_title": sess.job.title if sess.job else "Vị trí",
        "xai_total_score": sess.application.xai_total_score if sess.application else None,
        "overall_score_10": sess.overall_score_10,
        "recommendation": sess.recommendation,
        "evaluation_report": report,
        "hr_review": {
            "hr_score_10": sess.hr_score_10,
            "hr_notes": sess.hr_notes,
            "hr_decision": sess.hr_decision,
        },
        "proctoring": {
            "risk_score": int(sess.proctoring_risk_score or 0),
            "integrity_status": sess.integrity_status or "CLEAN",
            "total_events": len(sess.proctoring_events or []),
            "events": list(sess.proctoring_events or []),
        },
    }


async def update_interview_status_by_admin(
    db: AsyncSession,
    admin_user: User,
    session_id: UUID,
    new_status: str,
    note: Optional[str] = None,
) -> Dict[str, Any]:
    st = new_status.upper()
    if st not in ("IN_PROGRESS", "COMPLETED", "ABORTED_CHEATING"):
        raise HTTPException(status_code=400, detail="Trạng thái phiên không hợp lệ.")
    sess = await db.scalar(select(InterviewSession).where(InterviewSession.id == session_id))
    if not sess:
        raise HTTPException(status_code=404, detail="Không tìm thấy phiên phỏng vấn.")

    old_status = sess.status
    sess.status = st
    if st == "ABORTED_CHEATING":
        sess.integrity_status = "HIGH_RISK"
    await _write_audit_log(
        db,
        admin_user,
        "INTERVIEW_STATUS_UPDATED",
        "INTERVIEW",
        str(sess.id),
        {"old_status": old_status, "new_status": st, "note": note},
    )
    await db.commit()
    return {"id": str(sess.id), "status": sess.status, "integrity_status": sess.integrity_status}


DEFAULT_TEMPLATE_CONTENT = {
    "fullName": "Nguyễn Minh Quân",
    "headline": "Kỹ sư Phần mềm & Phát triển Hệ thống",
    "email": "quan.nguyen@smarthire.vn",
    "phone": "0988.123.456",
    "districtHanoi": "Cầu Giấy, Hà Nội",
    "website": "github.com/minhquan-dev",
    "objective": "Ứng dụng kiến thức chuyên sâu và kinh nghiệm thực chiến để xây dựng sản phẩm công nghệ chất lượng cao, tối ưu hiệu năng và mang lại giá trị cho doanh nghiệp.",
    "education": [
        {
            "school": "Đại học Bách Khoa Hà Nội",
            "degree": "Kỹ sư Công nghệ Thông tin",
            "period": "2019 - 2024",
            "gpa": "3.5 / 4.0",
            "description": "Nghiên cứu khoa học sinh viên và phát triển hệ thống web quy mô lớn.",
        }
    ],
    "experience": [
        {
            "company": "Công ty Công nghệ SmartTech Hà Nội",
            "role": "Fullstack / Backend Developer",
            "period": "2023 - Nay",
            "description": "Thiết kế kiến trúc microservices, tối ưu truy vấn cơ sở dữ liệu và phát triển giao diện người dùng mượt mà.",
        }
    ],
    "activities": [
        {
            "organization": "CLB Công nghệ & Đổi mới Sáng tạo",
            "role": "Thành viên Ban Chuyên môn",
            "period": "2021 - 2023",
            "description": "Hỗ trợ tổ chức các buổi chia sẻ kỹ thuật và định hướng nghề nghiệp cho sinh viên.",
        }
    ],
    "certificates": [
        {"name": "Chứng chỉ Chuyên môn Ngành / Cloud Practitioner", "time": "2025"},
    ],
    "skills": "Python, TypeScript, React, Next.js, PostgreSQL, Docker, Git, Teamwork",
}


async def list_cv_templates_for_admin(db: AsyncSession) -> List[Dict[str, Any]]:
    rows = (await db.execute(select(CVTemplate).order_by(CVTemplate.created_at.desc()))).scalars().all()
    return [
        {
            "id": str(t.id),
            "code": t.code,
            "name": t.name,
            "description": t.description,
            "style": t.style,
            "category": t.category,
            "theme_color_hex": t.theme_color_hex,
            "font_family": t.font_family,
            "badge": t.badge,
            "users_count": t.users_count,
            "tags": t.tags or [],
            "default_sections": t.default_sections or ["personal_info", "objective", "experience", "education", "skills"],
            "default_content": t.default_content or DEFAULT_TEMPLATE_CONTENT,
            "is_active": t.is_active,
        }
        for t in rows
    ]


async def create_cv_template_by_admin(
    db: AsyncSession,
    admin_user: User,
    data: AdminCVTemplateCreateInput,
) -> Dict[str, Any]:
    exists = await db.scalar(select(CVTemplate).where(CVTemplate.code == data.code.strip()))
    if exists:
        raise HTTPException(status_code=400, detail="Mã template CV đã tồn tại.")

    content_payload = data.default_content if data.default_content else DEFAULT_TEMPLATE_CONTENT
    sections_payload = data.default_sections or ["personal_info", "objective", "experience", "education", "skills", "certificates"]

    tpl = CVTemplate(
        code=data.code.strip(),
        name=data.name.strip(),
        description=data.description,
        style=data.style,
        category=data.category,
        theme_color_hex=data.theme_color_hex,
        font_family=data.font_family,
        badge=data.badge,
        tags=data.tags,
        default_sections=sections_payload,
        default_content=content_payload,
        is_active=data.is_active,
    )
    db.add(tpl)
    await db.flush()
    await _write_audit_log(db, admin_user, "CV_TEMPLATE_CREATED", "CV_TEMPLATE", str(tpl.id), {"code": tpl.code, "name": tpl.name})
    await db.commit()
    return {"id": str(tpl.id), "code": tpl.code, "name": tpl.name}


async def update_cv_template_by_admin(
    db: AsyncSession,
    admin_user: User,
    template_id: UUID,
    data: AdminCVTemplateUpdateInput,
) -> Dict[str, Any]:
    tpl = await db.scalar(select(CVTemplate).where(CVTemplate.id == template_id))
    if not tpl:
        raise HTTPException(status_code=404, detail="Không tìm thấy mẫu CV.")
    for field, val in data.model_dump(exclude_unset=True).items():
        setattr(tpl, field, val)
    await _write_audit_log(db, admin_user, "CV_TEMPLATE_UPDATED", "CV_TEMPLATE", str(tpl.id), {"name": tpl.name, "is_active": tpl.is_active})
    await db.commit()
    return {"id": str(tpl.id), "is_active": tpl.is_active, "name": tpl.name}


async def delete_cv_template_by_admin(
    db: AsyncSession,
    admin_user: User,
    template_id: UUID,
) -> Dict[str, Any]:
    tpl = await db.scalar(select(CVTemplate).where(CVTemplate.id == template_id))
    if not tpl:
        raise HTTPException(status_code=404, detail="Không tìm thấy mẫu CV.")
    await _write_audit_log(db, admin_user, "CV_TEMPLATE_DELETED", "CV_TEMPLATE", str(tpl.id), {"code": tpl.code, "name": tpl.name})
    await db.delete(tpl)
    await db.commit()
    return {"deleted": True}


async def list_master_categories(
    db: AsyncSession,
    group_code: Optional[str] = None,
    search: Optional[str] = None,
) -> List[Dict[str, Any]]:
    stmt = select(MasterCategory)
    if group_code and group_code != "ALL":
        stmt = stmt.where(MasterCategory.group_code == group_code.upper())
    if search and search.strip():
        kw = f"%{search.strip()}%"
        stmt = stmt.where(or_(MasterCategory.name.ilike(kw), MasterCategory.code.ilike(kw)))
    rows = (await db.execute(stmt.order_by(MasterCategory.group_code.asc(), MasterCategory.sort_order.asc()))).scalars().all()
    return [
        {
            "id": str(c.id),
            "group_code": c.group_code,
            "code": c.code,
            "name": c.name,
            "value_text": c.value_text,
            "meta_json": c.meta_json or {},
            "sort_order": c.sort_order,
            "is_active": c.is_active,
        }
        for c in rows
    ]


async def create_master_category(
    db: AsyncSession,
    admin_user: User,
    data: AdminCategoryCreateInput,
) -> Dict[str, Any]:
    gc = data.group_code.upper().strip()
    code_clean = data.code.upper().strip()
    exists = await db.scalar(select(MasterCategory).where(MasterCategory.group_code == gc, MasterCategory.code == code_clean))
    if exists:
        raise HTTPException(status_code=400, detail="Mã danh mục đã tồn tại trong nhóm này.")

    cat = MasterCategory(
        group_code=gc,
        code=code_clean,
        name=data.name.strip(),
        value_text=data.value_text,
        meta_json=data.meta_json,
        sort_order=data.sort_order,
        is_active=data.is_active,
    )
    db.add(cat)
    await db.flush()
    await _write_audit_log(db, admin_user, "CATEGORY_CREATED", "CATEGORY", str(cat.id), {"group": gc, "code": code_clean})
    await db.commit()
    return {"id": str(cat.id), "group_code": cat.group_code, "code": cat.code, "name": cat.name}


async def update_master_category(
    db: AsyncSession,
    admin_user: User,
    cat_id: UUID,
    data: AdminCategoryUpdateInput,
) -> Dict[str, Any]:
    cat = await db.scalar(select(MasterCategory).where(MasterCategory.id == cat_id))
    if not cat:
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục.")
    for field, val in data.model_dump(exclude_unset=True).items():
        setattr(cat, field, val)
    await _write_audit_log(db, admin_user, "CATEGORY_UPDATED", "CATEGORY", str(cat.id), data.model_dump(exclude_unset=True))
    await db.commit()
    return {"id": str(cat.id), "name": cat.name, "value_text": cat.value_text, "is_active": cat.is_active}


async def delete_master_category(db: AsyncSession, admin_user: User, cat_id: UUID) -> Dict[str, Any]:
    cat = await db.scalar(select(MasterCategory).where(MasterCategory.id == cat_id))
    if not cat:
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục.")
    await _write_audit_log(db, admin_user, "CATEGORY_DELETED", "CATEGORY", str(cat.id), {"group": cat.group_code, "code": cat.code})
    await db.delete(cat)
    await db.commit()
    return {"deleted": True}


async def list_audit_logs_for_admin(db: AsyncSession, page: int = 1, page_size: int = 30) -> Dict[str, Any]:
    total = (await db.scalar(select(func.count(AdminAuditLog.id)))) or 0
    rows = (
        await db.execute(
            select(AdminAuditLog)
            .order_by(AdminAuditLog.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    ).scalars().all()
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            {
                "id": str(r.id),
                "admin_email": r.admin_email,
                "action": r.action,
                "target_type": r.target_type,
                "target_id": r.target_id,
                "detail": r.detail or {},
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ],
    }


async def broadcast_notification_by_admin(
    db: AsyncSession,
    admin_user: User,
    data: AdminBroadcastNotificationInput,
) -> Dict[str, Any]:
    stmt = select(User.id).where(User.is_active == True)
    role_filter = data.target_role.upper()
    if role_filter in ("CANDIDATE", "RECRUITER"):
        stmt = stmt.where(User.role == role_filter)

    user_ids = (await db.execute(stmt)).scalars().all()
    for uid in user_ids:
        db.add(
            Notification(
                user_id=uid,
                title=data.title.strip(),
                message=data.message.strip(),
                type="SYSTEM_BROADCAST",
                link=data.link or "/",
                is_read=False,
            )
        )

    await _write_audit_log(
        db,
        admin_user,
        "BROADCAST_SENT",
        "NOTIFICATION",
        None,
        {"target_role": role_filter, "title": data.title, "recipients_count": len(user_ids)},
    )
    await db.commit()
    return {"success": True, "recipients_count": len(user_ids)}
