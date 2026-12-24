import asyncio
import contextlib
import json
import logging
import uuid
from typing import Optional, List, Dict, Any, Union
from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db
from backend.app.models.user import User
from backend.app.api.v1.deps import get_optional_current_user
from backend.app.services.chatbot_service import process_chat_message, get_session_history
from backend.app.services.chat_llm import stream_sink

router = APIRouter(prefix="/chat", tags=["AI Chatbot"])
logger = logging.getLogger(__name__)

# Giữ tham chiếu để task vẫn chạy xong (và lưu lịch sử) nếu client ngắt kết nối.
_running_tasks: set = set()

# ==============================================================================
# SCHEMAS
# ==============================================================================

class ChatMessageRequest(BaseModel):
    message: str = Field(..., min_length=1, description="Nội dung câu hỏi của người dùng")
    session_id: Optional[Union[uuid.UUID, str]] = Field(None, description="ID phiên hội thoại (UUID hoặc chuỗi định danh)")
    company_id: Optional[str] = Field(None, description="ID công ty nếu đang trong trang doanh nghiệp cụ thể")

class CitationItem(BaseModel):
    title: str
    document_name: str
    source_type: str

class ChatMessageResponse(BaseModel):
    session_id: str
    reply_text: str
    citations: List[CitationItem] = []
    tools_executed: List[str] = []
    ui_payload: Dict[str, Any] = {}

class ChatHistoryMessage(BaseModel):
    id: str
    sender: str
    message_text: str
    citations: List[Dict[str, Any]] = []
    ui_payload: Dict[str, Any] = {}
    created_at: Optional[str] = None


def resolve_uuid(val: Optional[Union[uuid.UUID, str]]) -> Optional[uuid.UUID]:
    """Chuyển đổi chuỗi định danh hoặc UUID sang đối tượng uuid.UUID hợp lệ."""
    if not val:
        return None
    if isinstance(val, uuid.UUID):
        return val
    try:
        return uuid.UUID(str(val))
    except ValueError:
        # Tự động chuyển đổi deterministic thành UUID v5 để phiên cũ không bị đứt đoạn
        return uuid.uuid5(uuid.NAMESPACE_DNS, str(val))

# ==============================================================================
# ENDPOINTS
# ==============================================================================

@router.post(
    "/message",
    response_model=ChatMessageResponse,
    summary="Gửi tin nhắn tới Chatbot AI (Tự động Hybrid RAG & Tool Calling)",
    description="Hỗ trợ cả người dùng vãng lai (Guest) và người dùng đã đăng nhập (Zero-Trust JWT Binding)."
)
async def send_chat_message(
    body: ChatMessageRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db)
):
    current_user_id = current_user.id if current_user else None
    parsed_session_id = resolve_uuid(body.session_id)

    result = await process_chat_message(
        db=db,
        session_id=parsed_session_id,
        user_message=body.message,
        current_user_id=current_user_id,
        company_id=body.company_id
    )

    return ChatMessageResponse(**result)


@router.post("/message/stream", summary="Gửi tin nhắn và nhận phản hồi dạng Server-Sent Events")
async def stream_chat_message(
    body: ChatMessageRequest,
    request: Request,
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """Sự kiện: `delta` (đoạn chữ), `reset` (bỏ phần đã hiện), `done` (kết quả đầy đủ), `error`."""
    current_user_id = current_user.id if current_user else None
    parsed_session_id = resolve_uuid(body.session_id)
    # Session DB phải sống cùng task, không theo vòng đời dependency của request.
    session_provider = request.app.dependency_overrides.get(get_db, get_db)
    queue: asyncio.Queue = asyncio.Queue()

    def emit(event_type: str, text_value: str) -> None:
        queue.put_nowait({"type": event_type, "text": text_value})

    async def run() -> None:
        stream_sink.set(emit)
        try:
            async with contextlib.asynccontextmanager(session_provider)() as db:
                result = await process_chat_message(
                    db=db,
                    session_id=parsed_session_id,
                    user_message=body.message,
                    current_user_id=current_user_id,
                    company_id=body.company_id,
                )
            queue.put_nowait({"type": "done", **ChatMessageResponse(**result).model_dump()})
        except Exception:
            logger.exception("Lỗi khi xử lý tin nhắn chatbot (stream).")
            queue.put_nowait({"type": "error"})

    task = asyncio.create_task(run())
    _running_tasks.add(task)
    task.add_done_callback(_running_tasks.discard)

    async def events():
        while True:
            event = await queue.get()
            yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
            if event["type"] in {"done", "error"}:
                break

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get(
    "/history/{session_id}",
    response_model=List[ChatHistoryMessage],
    summary="Lấy lịch sử hội thoại của một phiên chat"
)
async def get_history(
    session_id: str,
    db: AsyncSession = Depends(get_db)
):
    parsed_session_id = resolve_uuid(session_id)
    if not parsed_session_id:
        return []
    history = await get_session_history(db=db, session_id=parsed_session_id)
    return history

