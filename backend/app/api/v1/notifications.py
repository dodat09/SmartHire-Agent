from typing import List, Optional, Dict, Any
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select, update, desc, func
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.api.v1.deps import get_current_user
from backend.app.models.user import User
from backend.app.models.notification import Notification
from backend.app.services.email_service import is_email_configured, send_email_async

router = APIRouter(prefix="/notifications", tags=["Notifications - Thông báo người dùng"])

@router.get("", summary="Lấy danh sách thông báo của người dùng hiện tại")
async def get_user_notifications(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = (
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(desc(Notification.created_at))
        .limit(30)
    )
    rows = (await db.scalars(stmt)).all()

    unread_stmt = (
        select(func.count(Notification.id))
        .where(
            Notification.user_id == current_user.id,
            Notification.is_read == False
        )
    )
    unread_count = await db.scalar(unread_stmt) or 0

    items = []
    for n in rows:
        items.append({
            "id": str(n.id),
            "title": n.title,
            "message": n.message,
            "type": n.type,
            "link": n.link,
            "is_read": n.is_read,
            "created_at": n.created_at.strftime("%d/%m/%Y %H:%M") if n.created_at else ""
        })

    return {
        "unread_count": unread_count,
        "items": items
    }

@router.patch("/{notification_id}/read", summary="Đánh dấu thông báo là đã đọc")
async def mark_notification_read(
    notification_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    notif = await db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == current_user.id
        )
    )
    if not notif:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy thông báo."
        )

    notif.is_read = True
    await db.commit()
    return {"message": "Đã đánh dấu thông báo là đã đọc."}

@router.post("/mark-all-read", summary="Đánh dấu tất cả thông báo là đã đọc")
async def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    await db.execute(
        update(Notification)
        .where(
            Notification.user_id == current_user.id,
            Notification.is_read == False
        )
        .values(is_read=True)
    )
    await db.commit()
    return {"message": "Đã đánh dấu tất cả thông báo là đã đọc."}

class TestEmailInput(BaseModel):
    to_email: Optional[str] = None

@router.post("/test-email", summary="Kiểm tra gửi email qua Gmail SMTP")
async def test_email_endpoint(
    data: Optional[TestEmailInput] = None,
    current_user: User = Depends(get_current_user),
):
    target_email = (data.to_email if data and data.to_email else current_user.email)
    if not is_email_configured():
        return {
            "configured": False,
            "success": False,
            "message": "Chưa điền cấu hình GMAIL_USER và GMAIL_APP_PASSWORD trong file .env. Hãy điền mã 16 ký tự để kích hoạt gửi email."
        }
    
    success = await send_email_async(
        to_email=target_email,
        subject="[SmartHire] Thử nghiệm kết nối Gmail thành công!",
        html_content="<div style='font-family:sans-serif;padding:20px;'><h2 style='color:#059669;'>Xin chào!</h2><p>Hệ thống SmartHire đã kết nối thành công với tài khoản Gmail của bạn.</p><p>Kể từ bây giờ, khi nhà tuyển dụng đổi trạng thái hồ sơ ứng tuyển, email sẽ được tự động gửi tới ứng viên.</p></div>",
    )
    return {
        "configured": True,
        "success": success,
        "recipient": target_email,
        "message": "Đã gửi email thử nghiệm thành công!" if success else "Không thể kết nối hoặc xác thực với Gmail. Vui lòng kiểm tra lại GMAIL_USER và GMAIL_APP_PASSWORD (16 ký tự) trong file .env."
    }
