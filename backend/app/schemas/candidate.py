from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field

class ApplyJobInput(BaseModel):
    resume_id: Optional[UUID] = Field(None, description="ID của bản ghi Resume đã có")
    cv_builder_document_id: Optional[UUID] = Field(None, description="Hoặc ID của CV đã tạo trong CV Builder")
    application_id: Optional[UUID] = Field(None, description="Hoặc ID của đơn ứng tuyển trước đó để nộp lại CV đó")
    update_cv: Optional[bool] = Field(False, description="Xác nhận thay đổi sang CV mới nếu đã ứng tuyển trước đó")

class CandidateCVForApplyItem(BaseModel):
    id: str = Field(..., description="ID định danh bản ghi CV hoặc đơn đã nộp")
    title: str = Field(..., description="Tên CV (VD: CV, CV Java, CV Python, DO_TIEN_DAT.pdf)")
    type: str = Field(..., description="Loại và thời gian (VD: CV online - 30/09/2026 14:19 hoặc CV online)")
    updated_at: Optional[str] = Field(None, description="Thời gian cập nhật / nộp")
    is_recent: bool = Field(False, description="Đánh dấu CV ứng tuyển gần nhất")
    source_type: str = Field("APPLICATION", description="APPLICATION | CV_BUILDER | RESUME")
    application_id: Optional[str] = None
    cv_builder_document_id: Optional[str] = None
    resume_id: Optional[str] = None
    file_url: Optional[str] = None
    theme_color_hex: Optional[str] = None
    candidate_name: Optional[str] = None
    candidate_title: Optional[str] = None
    content: Optional[Dict[str, Any]] = Field(None, description="Chi tiết nội dung CV để xem trước A4")

class CandidateProfileUpdateInput(BaseModel):
    headline_title: Optional[str] = Field(None, description="Chức danh hiển thị (VD: Junior Python Developer)")
    current_level: Optional[str] = Field(None, description="INTERN, FRESHER, JUNIOR, MIDDLE, SENIOR, LEAD")
    desired_salary_min: Optional[int] = Field(None, description="Lương mong muốn tối thiểu (triệu VNĐ)")
    desired_work_modes: Optional[List[str]] = Field(None, description="Hình thức: ONSITE, HYBRID, REMOTE")
    preferred_districts_hanoi: Optional[List[str]] = Field(None, description="Quận/Huyện ưu tiên tại Hà Nội")
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    is_job_searching: Optional[bool] = Field(None, description="Công tắc 'Đang bật tìm việc'")
    allow_recruiter_search: Optional[bool] = Field(None, description="Cho phép nhà tuyển dụng tìm thấy hồ sơ")
    blocked_company_ids: Optional[List[str]] = Field(None, description="Danh sách đen công ty bị chặn tìm thấy CV")

class CandidateProfileFullResponse(BaseModel):
    user_id: UUID
    full_name: str
    email: str
    phone: Optional[str] = None
    district_hanoi: Optional[str] = None
    avatar_url: Optional[str] = None
    headline_title: Optional[str] = None
    current_level: str
    desired_salary_min: Optional[int] = None
    desired_work_modes: List[str]
    preferred_districts_hanoi: List[str]
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    portfolio_url: Optional[str] = None
    is_job_searching: bool
    allow_recruiter_search: bool
    blocked_company_ids: List[str]
    profile_completeness: int

class ApplicationListItemResponse(BaseModel):
    id: UUID
    job_id: UUID
    job_title: str
    company_name: str
    company_logo: Optional[str] = None
    district_hanoi: str
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    status: str
    xai_total_score: Optional[float] = None
    applied_at: datetime

class ResumeViewNotificationResponse(BaseModel):
    company_name: str
    company_type: Optional[str] = None
    district_hanoi: str
    viewed_at: datetime
    is_contact_unlocked: bool
