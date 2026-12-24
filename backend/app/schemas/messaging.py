from typing import Any, Dict, Optional
from uuid import UUID
from pydantic import BaseModel, Field


class StartConversationInput(BaseModel):
    candidate_id: Optional[UUID] = Field(None, description="ID ứng viên (bắt buộc khi Nhà tuyển dụng khởi tạo)")
    job_id: Optional[UUID] = Field(None, description="ID tin tuyển dụng làm ngữ cảnh hội thoại")
    company_id: Optional[UUID] = Field(None, description="ID công ty (dùng khi ứng viên nhắn từ trang công ty)")
    application_id: Optional[UUID] = Field(None, description="ID đơn ứng tuyển liên quan (nếu có)")
    initial_message: Optional[str] = Field(None, max_length=4000, description="Tin nhắn mở đầu tùy chọn")
    message_type: str = Field("TEXT", description="TEXT | INTERVIEW_INVITE | SYSTEM")


class SendDirectMessageInput(BaseModel):
    content: str = Field(..., min_length=1, max_length=4000, description="Nội dung tin nhắn")
    message_type: str = Field("TEXT", description="TEXT | INTERVIEW_INVITE | SYSTEM")
    metadata_json: Optional[Dict[str, Any]] = Field(default=None)
