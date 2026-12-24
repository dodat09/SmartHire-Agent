import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set
from uuid import UUID

from fastapi import HTTPException, WebSocket, status
from sqlalchemy import and_, desc, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.application import Application
from backend.app.models.company import Company
from backend.app.models.job import Job
from backend.app.models.messaging import DirectConversation, DirectMessage
from backend.app.models.notification import Notification
from backend.app.models.user import CandidateProfile, User
from backend.app.schemas.messaging import SendDirectMessageInput, StartConversationInput

logger = logging.getLogger("smarthire.messaging")


class MessagingConnectionManager:
    """Quản lý kết nối WebSocket realtime theo user_id (hỗ trợ đa tab trình duyệt)."""

    def __init__(self) -> None:
        self._connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, user_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.setdefault(user_id, set()).add(websocket)

    def disconnect(self, user_id: str, websocket: WebSocket) -> None:
        sockets = self._connections.get(user_id)
        if not sockets:
            return
        sockets.discard(websocket)
        if not sockets:
            self._connections.pop(user_id, None)

    async def push_to_user(self, user_id: str, payload: Dict[str, Any]) -> None:
        sockets = list(self._connections.get(user_id, set()))
        dead: List[WebSocket] = []
        for ws in sockets:
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(user_id, ws)


ws_manager = MessagingConnectionManager()


def _serialize_message(msg: DirectMessage) -> Dict[str, Any]:
    return {
        "id": str(msg.id),
        "conversation_id": str(msg.conversation_id),
        "sender_id": str(msg.sender_id),
        "sender_role": msg.sender_role,
        "content": msg.content,
        "message_type": msg.message_type,
        "metadata_json": msg.metadata_json or {},
        "is_read": bool(msg.is_read),
        "read_at": msg.read_at.isoformat() if msg.read_at else None,
        "created_at": msg.created_at.isoformat() if msg.created_at else None,
    }


async def _serialize_conversation(
    db: AsyncSession,
    conv: DirectConversation,
    viewer: User,
) -> Dict[str, Any]:
    company = await db.scalar(select(Company).where(Company.id == conv.company_id))
    recruiter = await db.scalar(select(User).where(User.id == conv.recruiter_id))
    candidate = await db.scalar(select(User).where(User.id == conv.candidate_id))
    cand_profile = await db.scalar(select(CandidateProfile).where(CandidateProfile.user_id == conv.candidate_id))
    job = await db.scalar(select(Job).where(Job.id == conv.job_id)) if conv.job_id else None

    is_recruiter_view = str(viewer.id) == str(conv.recruiter_id)
    unread_count = conv.recruiter_unread_count if is_recruiter_view else conv.candidate_unread_count

    if is_recruiter_view:
        partner_name = candidate.full_name if candidate else "Ứng viên"
        partner_subtitle = (
            (cand_profile.headline_title if cand_profile and cand_profile.headline_title else None)
            or (candidate.email if candidate else "")
        )
        partner_avatar_url = None
        partner_role = "CANDIDATE"
    else:
        partner_name = company.name if company else (recruiter.full_name if recruiter else "Nhà tuyển dụng")
        partner_subtitle = (
            f"HR: {recruiter.full_name}" if recruiter else (company.district_hanoi if company else "Hà Nội")
        )
        partner_avatar_url = company.logo_url if company else None
        partner_role = "RECRUITER"

    return {
        "id": str(conv.id),
        "company_id": str(conv.company_id),
        "company_name": company.name if company else "",
        "company_logo": company.logo_url if company else None,
        "recruiter_id": str(conv.recruiter_id),
        "recruiter_name": recruiter.full_name if recruiter else "",
        "candidate_id": str(conv.candidate_id),
        "candidate_name": candidate.full_name if candidate else "",
        "candidate_email": candidate.email if candidate else "",
        "candidate_headline": cand_profile.headline_title if cand_profile else None,
        "job_id": str(conv.job_id) if conv.job_id else None,
        "job_title": job.title if job else None,
        "application_id": str(conv.application_id) if conv.application_id else None,
        "partner_name": partner_name,
        "partner_subtitle": partner_subtitle,
        "partner_avatar_url": partner_avatar_url,
        "partner_role": partner_role,
        "last_message_preview": conv.last_message_preview or "",
        "last_message_at": conv.last_message_at.isoformat() if conv.last_message_at else None,
        "unread_count": int(unread_count or 0),
        "created_at": conv.created_at.isoformat() if conv.created_at else None,
    }


async def _ensure_participant(
    db: AsyncSession,
    conversation_id: UUID,
    current_user: User,
) -> DirectConversation:
    conv = await db.scalar(select(DirectConversation).where(DirectConversation.id == conversation_id))
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy cuộc hội thoại.",
        )
    if str(current_user.id) not in (str(conv.recruiter_id), str(conv.candidate_id)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không có quyền truy cập cuộc hội thoại này.",
        )
    return conv


async def get_total_unread_count(db: AsyncSession, current_user: User) -> int:
    if current_user.role == "RECRUITER":
        val = await db.scalar(
            select(func.coalesce(func.sum(DirectConversation.recruiter_unread_count), 0)).where(
                DirectConversation.recruiter_id == current_user.id
            )
        )
    else:
        val = await db.scalar(
            select(func.coalesce(func.sum(DirectConversation.candidate_unread_count), 0)).where(
                DirectConversation.candidate_id == current_user.id
            )
        )
    return int(val or 0)


async def start_or_get_conversation(
    db: AsyncSession,
    current_user: User,
    data: StartConversationInput,
) -> Dict[str, Any]:
    """
    Khởi tạo hoặc mở lại cuộc hội thoại 1-1 giữa Nhà tuyển dụng và Ứng viên.
    Idempotent theo (recruiter_id, candidate_id, job_id).
    """
    if current_user.role not in ("RECRUITER", "CANDIDATE", "ADMIN"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Vai trò không hỗ trợ nhắn tin trực tiếp.")

    job: Optional[Job] = None
    company: Optional[Company] = None
    application: Optional[Application] = None

    if data.application_id:
        application = await db.scalar(select(Application).where(Application.id == data.application_id))
        if application and not data.job_id:
            data.job_id = application.job_id

    if data.job_id:
        job = await db.scalar(select(Job).where(Job.id == data.job_id))
        if not job:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy tin tuyển dụng.")
        company = await db.scalar(select(Company).where(Company.id == job.company_id))

    if current_user.role in ("RECRUITER", "ADMIN"):
        target_cand_id = data.candidate_id or (application.candidate_id if application else None)
        if not target_cand_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Vui lòng chỉ định candidate_id của ứng viên cần nhắn tin.",
            )
        cand_user = await db.scalar(select(User).where(User.id == target_cand_id))
        if not cand_user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy tài khoản ứng viên.")

        if not company:
            if data.company_id:
                company = await db.scalar(select(Company).where(Company.id == data.company_id))
            if not company:
                company = await db.scalar(
                    select(Company).where(Company.recruiter_id == current_user.id).order_by(Company.created_at.asc())
                )
        if not company:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tài khoản nhà tuyển dụng chưa liên kết hồ sơ công ty.",
            )

        recruiter_id = current_user.id
        candidate_id = cand_user.id
    else:
        # Ứng viên chủ động nhắn cho Nhà tuyển dụng từ Job hoặc Trang công ty
        if not company and data.company_id:
            company = await db.scalar(select(Company).where(Company.id == data.company_id))
        if not company:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Vui lòng cung cấp job_id hoặc company_id để bắt đầu nhắn tin với nhà tuyển dụng.",
            )
        recruiter_id = company.recruiter_id
        candidate_id = current_user.id

    if str(recruiter_id) == str(candidate_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Không thể tự tạo cuộc hội thoại với chính tài khoản của bạn.",
        )

    # Tìm cuộc hội thoại đã có theo (recruiter_id, candidate_id, job_id)
    conds = [
        DirectConversation.recruiter_id == recruiter_id,
        DirectConversation.candidate_id == candidate_id,
    ]
    if job:
        conds.append(DirectConversation.job_id == job.id)
    else:
        conds.append(DirectConversation.job_id.is_(None))

    conv = await db.scalar(select(DirectConversation).where(and_(*conds)).limit(1))
    created_new = False

    if not conv:
        now = datetime.now(timezone.utc)
        conv = DirectConversation(
            company_id=company.id,
            recruiter_id=recruiter_id,
            candidate_id=candidate_id,
            job_id=job.id if job else None,
            application_id=application.id if application else None,
            last_message_preview="",
            last_message_at=now,
            recruiter_unread_count=0,
            candidate_unread_count=0,
        )
        db.add(conv)
        await db.flush()
        created_new = True
    elif application and not conv.application_id:
        conv.application_id = application.id

    await db.commit()
    await db.refresh(conv)

    sent_msg = None
    if data.initial_message and data.initial_message.strip():
        sent_msg = await send_direct_message(
            db=db,
            current_user=current_user,
            conversation_id=conv.id,
            data=SendDirectMessageInput(
                content=data.initial_message.strip(),
                message_type=data.message_type or "TEXT",
            ),
        )
        await db.refresh(conv)

    conv_payload = await _serialize_conversation(db, conv, current_user)
    return {
        "conversation": conv_payload,
        "created_new": created_new,
        "initial_message": sent_msg,
    }


async def list_user_conversations(
    db: AsyncSession,
    current_user: User,
    search: str = "",
) -> Dict[str, Any]:
    stmt = (
        select(DirectConversation)
        .where(
            or_(
                DirectConversation.recruiter_id == current_user.id,
                DirectConversation.candidate_id == current_user.id,
            )
        )
        .order_by(desc(DirectConversation.last_message_at))
    )
    convs = (await db.scalars(stmt)).all()

    items: List[Dict[str, Any]] = []
    kw = (search or "").strip().lower()
    for conv in convs:
        serialized = await _serialize_conversation(db, conv, current_user)
        if kw:
            haystack = " ".join([
                serialized.get("partner_name") or "",
                serialized.get("company_name") or "",
                serialized.get("candidate_name") or "",
                serialized.get("job_title") or "",
                serialized.get("last_message_preview") or "",
            ]).lower()
            if kw not in haystack:
                continue
        items.append(serialized)

    total_unread = await get_total_unread_count(db, current_user)
    return {
        "items": items,
        "total": len(items),
        "total_unread": total_unread,
    }


async def get_conversation_detail_and_messages(
    db: AsyncSession,
    current_user: User,
    conversation_id: UUID,
    limit: int = 100,
) -> Dict[str, Any]:
    conv = await _ensure_participant(db, conversation_id, current_user)
    stmt = (
        select(DirectMessage)
        .where(DirectMessage.conversation_id == conv.id)
        .order_by(DirectMessage.created_at.asc())
        .limit(limit)
    )
    msgs = (await db.scalars(stmt)).all()
    conv_payload = await _serialize_conversation(db, conv, current_user)
    return {
        "conversation": conv_payload,
        "messages": [_serialize_message(m) for m in msgs],
    }


async def send_direct_message(
    db: AsyncSession,
    current_user: User,
    conversation_id: UUID,
    data: SendDirectMessageInput,
) -> Dict[str, Any]:
    conv = await _ensure_participant(db, conversation_id, current_user)
    content_clean = data.content.strip()
    if not content_clean:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Nội dung tin nhắn không được để trống.")

    now = datetime.now(timezone.utc)
    is_sender_recruiter = str(current_user.id) == str(conv.recruiter_id)
    sender_role = "RECRUITER" if is_sender_recruiter else "CANDIDATE"
    recipient_id = conv.candidate_id if is_sender_recruiter else conv.recruiter_id

    msg = DirectMessage(
        conversation_id=conv.id,
        sender_id=current_user.id,
        sender_role=sender_role,
        content=content_clean,
        message_type=data.message_type or "TEXT",
        metadata_json=data.metadata_json or {},
        is_read=False,
        created_at=now,
    )
    db.add(msg)

    conv.last_message_preview = content_clean[:160]
    conv.last_message_at = now
    conv.updated_at = now
    if is_sender_recruiter:
        conv.candidate_unread_count = int(conv.candidate_unread_count or 0) + 1
    else:
        conv.recruiter_unread_count = int(conv.recruiter_unread_count or 0) + 1

    # Ghi nhận thông báo hệ thống để chuông Navbar của người nhận cập nhật ngay
    company = await db.scalar(select(Company).where(Company.id == conv.company_id))
    sender_label = company.name if (is_sender_recruiter and company) else (current_user.full_name or "Người dùng")
    notif = Notification(
        user_id=recipient_id,
        title=f"Tin nhắn mới từ {sender_label}",
        message=content_clean[:140],
        type="MESSAGE",
        link=f"/messages?conversation={conv.id}",
        is_read=False,
    )
    db.add(notif)

    await db.commit()
    await db.refresh(msg)
    await db.refresh(conv)

    msg_payload = _serialize_message(msg)

    # Đẩy sự kiện realtime qua WebSocket tới cả người nhận và các tab khác của người gửi
    ws_event = {
        "type": "NEW_MESSAGE",
        "conversation_id": str(conv.id),
        "message": msg_payload,
        "last_message_preview": conv.last_message_preview,
        "last_message_at": conv.last_message_at.isoformat(),
    }
    await ws_manager.push_to_user(str(recipient_id), ws_event)
    await ws_manager.push_to_user(str(current_user.id), ws_event)

    return msg_payload


async def mark_conversation_read(
    db: AsyncSession,
    current_user: User,
    conversation_id: UUID,
) -> Dict[str, Any]:
    conv = await _ensure_participant(db, conversation_id, current_user)
    now = datetime.now(timezone.utc)
    is_viewer_recruiter = str(current_user.id) == str(conv.recruiter_id)
    other_user_id = conv.candidate_id if is_viewer_recruiter else conv.recruiter_id

    await db.execute(
        update(DirectMessage)
        .where(
            DirectMessage.conversation_id == conv.id,
            DirectMessage.sender_id != current_user.id,
            DirectMessage.is_read == False,
        )
        .values(is_read=True, read_at=now)
    )

    if is_viewer_recruiter:
        conv.recruiter_unread_count = 0
    else:
        conv.candidate_unread_count = 0

    await db.commit()

    await ws_manager.push_to_user(
        str(other_user_id),
        {
            "type": "MESSAGES_READ",
            "conversation_id": str(conv.id),
            "reader_id": str(current_user.id),
            "read_at": now.isoformat(),
        },
    )

    total_unread = await get_total_unread_count(db, current_user)
    return {
        "conversation_id": str(conv.id),
        "total_unread": total_unread,
    }
