from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field

class CVBuilderSaveInput(BaseModel):
    title: Optional[str] = Field("CV CNTT Tiêu chuẩn", description="Tiêu đề mẫu CV")
    template_code: Optional[str] = Field("MODERN_TWO_COL_IT", description="Mã giao diện: MODERN_TWO_COL_IT, MINIMALIST_SINGLE_COL, HARVARD_CLASSIC")
    theme_color_hex: Optional[str] = Field("#1E293B", description="Mã màu chủ đạo dạng HEX")
    font_family: Optional[str] = Field("Inter", description="Font chữ: Inter, Roboto")
    section_order: Optional[List[str]] = Field(
        default=[
            "personal_info",
            "career_objective",
            "technical_skills",
            "work_experience",
            "technical_projects",
            "education",
            "certifications_awards"
        ],
        description="Thứ tự hiển thị các khối mục"
    )
    content_json: Dict[str, Any] = Field(default_factory=dict, description="Cấu trúc dữ liệu chi tiết của CV")

class CVBuilderDocumentResponse(BaseModel):
    id: UUID
    candidate_id: UUID
    title: str
    template_code: str
    theme_color_hex: str
    font_family: str
    section_order: List[str]
    content_json: Dict[str, Any]
    linked_resume_id: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime

class PublishPrimaryResponse(BaseModel):
    message: str
    document_id: UUID
    resume_id: UUID
    is_primary: bool
    is_job_searching: bool
