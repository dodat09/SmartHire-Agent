from uuid import UUID
from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.api.v1.deps import get_current_user
from backend.app.core.database import AsyncSessionLocal, get_db
from backend.app.models.user import User
from backend.app.schemas.messaging import SendDirectMessageInput, StartConversationInput
from backend.app.services.auth_service import decode_token
from backend.app.services.messaging_service import (
    get_conversation_detail_and_messages,
    get_total_unread_count,
    list_user_conversations,
    mark_conversation_read,
    send_direct_message,
    start_or_get_conversation,
    ws_manager,
)

router = APIRouter()


@router.post("/conversations/start", summary="Khởi tạo hoặc mở lại cuộc hội thoại 1-1 HR <-> Ứng viên")
async def start_conversation_endpoint(
    body: StartConversationInput,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = await start_or_get_conversation(db, current_user, body)
    return {"success": True, "data": data}


@router.get("/conversations", summary="Danh sách cuộc hội thoại của người dùng hiện tại")
async def list_conversations_endpoint(
    search: str = Query("", description="Tìm theo tên đối tác, vị trí công việc hoặc tin nhắn"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = await list_user_conversations(db, current_user, search=search)
    return {"success": True, "data": data}


@router.get("/unread-count", summary="Tổng số tin nhắn chưa đọc của người dùng hiện tại")
async def get_unread_count_endpoint(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    total_unread = await get_total_unread_count(db, current_user)
    return {"success": True, "data": {"total_unread": total_unread}}


@router.get("/conversations/{conversation_id}", summary="Lấy chi tiết cuộc hội thoại và lịch sử tin nhắn")
async def get_conversation_messages_endpoint(
    conversation_id: UUID,
    limit: int = Query(100, ge=1, le=300),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = await get_conversation_detail_and_messages(db, current_user, conversation_id, limit=limit)
    return {"success": True, "data": data}


@router.post("/conversations/{conversation_id}/messages", summary="Gửi tin nhắn mới trong cuộc hội thoại")
async def send_message_endpoint(
    conversation_id: UUID,
    body: SendDirectMessageInput,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    msg = await send_direct_message(db, current_user, conversation_id, body)
    return {"success": True, "data": msg}


@router.post("/conversations/{conversation_id}/read", summary="Đánh dấu đã đọc toàn bộ tin nhắn trong cuộc hội thoại")
async def mark_read_endpoint(
    conversation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    res = await mark_conversation_read(db, current_user, conversation_id)
    return {"success": True, "data": res}


@router.websocket("/ws")
async def direct_messages_websocket(
    websocket: WebSocket,
    token: str = Query(..., description="JWT Access Token"),
):
    """Kênh WebSocket realtime đẩy NEW_MESSAGE, MESSAGES_READ và TYPING cho cả HR và Ứng viên."""
    try:
        payload = decode_token(token)
        user_id_str = payload.get("sub")
        if not user_id_str:
            await websocket.close(code=4001)
            return
        async with AsyncSessionLocal() as db:
            user = await db.scalar(select(User).where(User.id == UUID(user_id_str)))
            if not user or not user.is_active:
                await websocket.close(code=4001)
                return
    except Exception:
        await websocket.close(code=4001)
        return

    await ws_manager.connect(user_id_str, websocket)
    try:
        while True:
            incoming = await websocket.receive_json()
            ev_type = incoming.get("type")
            if ev_type == "PING":
                await websocket.send_json({"type": "PONG"})
            elif ev_type == "TYPING":
                recipient_id = incoming.get("recipient_id")
                conv_id = incoming.get("conversation_id")
                if recipient_id and conv_id:
                    await ws_manager.push_to_user(
                        str(recipient_id),
                        {
                            "type": "TYPING",
                            "conversation_id": str(conv_id),
                            "sender_id": user_id_str,
                        },
                    )
    except WebSocketDisconnect:
        ws_manager.disconnect(user_id_str, websocket)
    except Exception:
        ws_manager.disconnect(user_id_str, websocket)
