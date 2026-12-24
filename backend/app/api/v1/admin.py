from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.models.user import User
from backend.app.api.v1.deps import require_role
from backend.app.schemas.admin import (
    AdminCreateUserInput,
    AdminUpdateUserStatusInput,
    AdminUpdateUserRoleInput,
    AdminVerifyCompanyInput,
    AdminAdjustCreditsInput,
    AdminUpdateJobStatusInput,
    AdminUpdateInterviewStatusInput,
    AdminCVTemplateCreateInput,
    AdminCVTemplateUpdateInput,
    AdminCategoryCreateInput,
    AdminCategoryUpdateInput,
    AdminBroadcastNotificationInput,
)
from backend.app.services.admin_service import (
    get_admin_dashboard_overview,
    list_users_for_admin,
    create_user_by_admin,
    update_user_status_by_admin,
    update_user_role_by_admin,
    list_companies_for_admin,
    verify_company_by_admin,
    adjust_company_credits_by_admin,
    list_jobs_for_admin,
    update_job_status_by_admin,
    list_applications_for_admin,
    list_interviews_for_admin,
    get_interview_report_for_admin,
    update_interview_status_by_admin,
    list_cv_templates_for_admin,
    create_cv_template_by_admin,
    update_cv_template_by_admin,
    delete_cv_template_by_admin,
    list_master_categories,
    create_master_category,
    update_master_category,
    delete_master_category,
    list_audit_logs_for_admin,
    broadcast_notification_by_admin,
)

router = APIRouter(dependencies=[Depends(require_role("ADMIN"))])


@router.get("/dashboard/overview")
async def admin_dashboard_overview(db: AsyncSession = Depends(get_db)):
    return await get_admin_dashboard_overview(db)


@router.get("/users")
async def admin_list_users(
    search: Optional[str] = Query(None),
    role: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await list_users_for_admin(db, search=search, role=role, is_active=is_active, page=page, page_size=page_size)


@router.post("/users")
async def admin_create_user(
    data: AdminCreateUserInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await create_user_by_admin(db, current_user, data)


@router.patch("/users/{user_id}/status")
async def admin_update_user_status(
    user_id: UUID,
    data: AdminUpdateUserStatusInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await update_user_status_by_admin(db, current_user, user_id, data.is_active, data.reason)


@router.patch("/users/{user_id}/role")
async def admin_update_user_role(
    user_id: UUID,
    data: AdminUpdateUserRoleInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await update_user_role_by_admin(db, current_user, user_id, data.role)


@router.get("/companies")
async def admin_list_companies(
    search: Optional[str] = Query(None),
    is_verified: Optional[bool] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await list_companies_for_admin(db, search=search, is_verified=is_verified, page=page, page_size=page_size)


@router.patch("/companies/{company_id}/verify")
async def admin_verify_company(
    company_id: UUID,
    data: AdminVerifyCompanyInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await verify_company_by_admin(db, current_user, company_id, data.is_verified, data.note)


@router.patch("/companies/{company_id}/credits")
async def admin_adjust_credits(
    company_id: UUID,
    data: AdminAdjustCreditsInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await adjust_company_credits_by_admin(db, current_user, company_id, data.delta, data.reason)


@router.get("/jobs")
async def admin_list_jobs(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await list_jobs_for_admin(db, search=search, status_filter=status, page=page, page_size=page_size)


@router.patch("/jobs/{job_id}/status")
async def admin_update_job_status(
    job_id: UUID,
    data: AdminUpdateJobStatusInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await update_job_status_by_admin(db, current_user, job_id, data.status, data.reason)


@router.get("/applications")
async def admin_list_applications(
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    tampered_only: bool = Query(False),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await list_applications_for_admin(
        db, search=search, status_filter=status, tampered_only=tampered_only, page=page, page_size=page_size
    )


@router.get("/interviews")
async def admin_list_interviews(
    search: Optional[str] = Query(None),
    integrity_status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await list_interviews_for_admin(
        db, search=search, integrity_filter=integrity_status, page=page, page_size=page_size
    )


@router.get("/interviews/{session_id}/report")
async def admin_get_interview_report(
    session_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    return await get_interview_report_for_admin(db, session_id)


@router.patch("/interviews/{session_id}/status")
async def admin_update_interview_status(
    session_id: UUID,
    data: AdminUpdateInterviewStatusInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await update_interview_status_by_admin(db, current_user, session_id, data.status, data.note)


@router.get("/cv-templates")
async def admin_list_cv_templates(db: AsyncSession = Depends(get_db)):
    return await list_cv_templates_for_admin(db)


@router.post("/cv-templates")
async def admin_create_cv_template(
    data: AdminCVTemplateCreateInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await create_cv_template_by_admin(db, current_user, data)


@router.patch("/cv-templates/{template_id}")
async def admin_update_cv_template(
    template_id: UUID,
    data: AdminCVTemplateUpdateInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await update_cv_template_by_admin(db, current_user, template_id, data)


@router.delete("/cv-templates/{template_id}")
async def admin_delete_cv_template(
    template_id: UUID,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await delete_cv_template_by_admin(db, current_user, template_id)


@router.get("/categories")
async def admin_list_categories(
    group_code: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    return await list_master_categories(db, group_code=group_code, search=search)


@router.post("/categories")
async def admin_create_category(
    data: AdminCategoryCreateInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await create_master_category(db, current_user, data)


@router.patch("/categories/{cat_id}")
async def admin_update_category(
    cat_id: UUID,
    data: AdminCategoryUpdateInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await update_master_category(db, current_user, cat_id, data)


@router.delete("/categories/{cat_id}")
async def admin_delete_category(
    cat_id: UUID,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await delete_master_category(db, current_user, cat_id)


@router.get("/audit-logs")
async def admin_list_audit_logs(
    page: int = Query(1, ge=1),
    page_size: int = Query(30, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await list_audit_logs_for_admin(db, page=page, page_size=page_size)


@router.post("/notifications/broadcast")
async def admin_broadcast_notification(
    data: AdminBroadcastNotificationInput,
    current_user: User = Depends(require_role("ADMIN")),
    db: AsyncSession = Depends(get_db),
):
    return await broadcast_notification_by_admin(db, current_user, data)
