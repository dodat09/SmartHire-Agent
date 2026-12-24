from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class AdminCreateUserInput(BaseModel):
    email: str
    password: str = Field(min_length=6)
    full_name: str
    role: str = Field(default="CANDIDATE", description="CANDIDATE | RECRUITER | ADMIN")
    phone: Optional[str] = None
    district_hanoi: Optional[str] = "Cầu Giấy"


class AdminUpdateUserStatusInput(BaseModel):
    is_active: bool
    reason: Optional[str] = None


class AdminUpdateUserRoleInput(BaseModel):
    role: str = Field(description="CANDIDATE | RECRUITER | ADMIN")


class AdminVerifyCompanyInput(BaseModel):
    is_verified: bool
    note: Optional[str] = None


class AdminAdjustCreditsInput(BaseModel):
    delta: int = Field(description="Số lượt cộng (+) hoặc trừ (-)")
    reason: Optional[str] = None


class AdminUpdateJobStatusInput(BaseModel):
    status: str = Field(description="DRAFT | PUBLISHED | PAUSED | EXPIRED | CLOSED")
    reason: Optional[str] = None


class AdminUpdateInterviewStatusInput(BaseModel):
    status: str = Field(description="IN_PROGRESS | COMPLETED | ABORTED_CHEATING")
    note: Optional[str] = None


class AdminCVTemplateCreateInput(BaseModel):
    code: str
    name: str
    description: Optional[str] = None
    style: str = "professional"
    category: str = "developer"
    theme_color_hex: str = "#00b14f"
    font_family: str = "Roboto"
    badge: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    default_sections: List[str] = Field(
        default_factory=lambda: ["personal_info", "objective", "experience", "education", "skills", "certificates"]
    )
    default_content: Dict[str, Any] = Field(default_factory=dict)
    is_active: bool = True


class AdminCVTemplateUpdateInput(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    style: Optional[str] = None
    category: Optional[str] = None
    theme_color_hex: Optional[str] = None
    font_family: Optional[str] = None
    badge: Optional[str] = None
    tags: Optional[List[str]] = None
    default_sections: Optional[List[str]] = None
    default_content: Optional[Dict[str, Any]] = None
    is_active: Optional[bool] = None


class AdminCategoryCreateInput(BaseModel):
    group_code: str = Field(description="INDUSTRY | SKILL | DISTRICT | SYSTEM_SETTING")
    code: str
    name: str
    value_text: Optional[str] = None
    meta_json: Dict[str, Any] = Field(default_factory=dict)
    sort_order: int = 0
    is_active: bool = True


class AdminCategoryUpdateInput(BaseModel):
    name: Optional[str] = None
    value_text: Optional[str] = None
    meta_json: Optional[Dict[str, Any]] = None
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None


class AdminBroadcastNotificationInput(BaseModel):
    target_role: str = Field(default="ALL", description="ALL | CANDIDATE | RECRUITER")
    title: str = Field(min_length=3, max_length=255)
    message: str = Field(min_length=3, max_length=2000)
    link: Optional[str] = None
