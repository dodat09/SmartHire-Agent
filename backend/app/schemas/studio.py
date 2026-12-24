from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field

# Chiến dịch tuyển dụng
class CampaignCreateInput(BaseModel):
    name: str = Field(min_length=2, description="Tên chiến dịch tuyển dụng")
    target_hires: int = Field(default=1, ge=1, le=100, description="Mục tiêu số lượng nhân sự cần tuyển")

class CampaignResponse(BaseModel):
    id: UUID
    company_id: UUID
    recruiter_id: UUID
    name: str
    target_hires: int
    status: str
    created_at: datetime
    active_jobs_count: int = 0
    total_applicants_count: int = 0

# Tạo tin tuyển dụng (JD)
class JobCreateInput(BaseModel):
    campaign_id: Optional[UUID] = Field(None, description="Thuộc chiến dịch tuyển dụng nào")
    title: str = Field(min_length=3, description="Tiêu đề công việc")
    level: str = Field(default="MIDDLE", description="Cấp bậc: INTERN, FRESHER, JUNIOR, MIDDLE, SENIOR, LEAD")
    work_mode: str = Field(default="ONSITE", description="Hình thức: ONSITE, HYBRID, REMOTE")
    district_hanoi: str = Field(description="Quận/Huyện làm việc tại Hà Nội (VD: Cầu Giấy)")
    salary_min: Optional[int] = Field(None, description="Mức lương tối thiểu (Triệu VNĐ)")
    salary_max: Optional[int] = Field(None, description="Mức lương tối đa (Triệu VNĐ)")
    min_experience_years: float = Field(default=0.0, ge=0.0, description="Số năm kinh nghiệm tối thiểu")
    must_have_skills: List[str] = Field(default_factory=list, description="Kỹ năng bắt buộc (JSONB)")
    nice_to_have_skills: List[str] = Field(default_factory=list, description="Kỹ năng ưu tiên")
    description: str = Field(min_length=20, description="Mô tả công việc")
    requirements: str = Field(min_length=20, description="Yêu cầu ứng viên")
    benefits: Optional[str] = Field(None, description="Quyền lợi ứng viên chuẩn TopCV")
    work_address_detail: Optional[str] = Field(None, description="Địa chỉ làm việc chi tiết")
    work_time: Optional[str] = Field("Thứ 2 - Thứ 6: 08:30 - 18:00", description="Thời gian làm việc")
    target_hires: int = Field(1, ge=1, le=100, description="Số lượng cần tuyển")
    education_level: str = Field("Đại học trở lên", description="Trình độ học vấn")
    employment_type: str = Field("Toàn thời gian", description="Loại hình làm việc: Toàn thời gian, Bán thời gian, Thực tập")
    age_range: str = Field("Không yêu cầu", description="Độ tuổi yêu cầu")
    deadline: Optional[str] = Field(None, description="Hạn nộp hồ sơ ứng tuyển")
    category: str = Field("IT - Phần mềm", description="Chuyên môn / Ngành nghề")
    is_salary_negotiable: bool = Field(False, description="Lương thỏa thuận")
    scoring_weights: Dict[str, float] = Field(
        default={"skill": 0.4, "exp": 0.3, "location": 0.15, "edu": 0.15},
        description="Trọng số chấm điểm XAI (Tổng = 1.0)"
    )

# Kanban Board ATS
class ApplicationStageUpdateInput(BaseModel):
    status: str = Field(
        description="Trạng thái phễu: APPLIED_SCREENED, AUTO_SHORTLISTED, INTERVIEW_COMPLETED, HR_INTERVIEW, OFFER_SENT, REJECTED"
    )

class ApplicationKanbanCardResponse(BaseModel):
    id: UUID
    job_id: UUID
    candidate_id: UUID
    resume_id: Optional[UUID] = None
    candidate_name: str
    avatar_url: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    district_hanoi: Optional[str] = None
    status: str
    xai_total_score: Optional[float] = None
    xai_breakdown: Optional[Dict[str, Any]] = None
    is_tampered: bool = False
    applied_at: datetime
    is_blind_mode: bool = False
    interview_session_id: Optional[str] = None
    interview_status: Optional[str] = None
    interview_score_10: Optional[float] = None
    interview_recommendation: Optional[str] = None
    hr_score_10: Optional[float] = None
    hr_decision: Optional[str] = None
    proctoring_risk_score: int = 0
    integrity_status: str = "CLEAN"
    proctoring_violations_count: int = 0


class HRInterviewReviewInput(BaseModel):
    hr_score_10: Optional[float] = Field(default=None, ge=0.0, le=10.0, description="Điểm HR đánh giá lại (0-10)")
    hr_notes: Optional[str] = Field(default=None, max_length=3000, description="Nhận xét chi tiết của HR sau khi xem báo cáo phỏng vấn AI")
    hr_decision: Optional[str] = Field(
        default=None,
        description="Quyết định bước tiếp theo: HR_INTERVIEW | OFFER_EXTENDED | REJECTED | CONSIDER"
    )
    update_application_stage: bool = Field(
        default=True,
        description="Tự động cập nhật trạng thái Application.status theo hr_decision nếu hợp lệ"
    )

class KanbanBoardResponse(BaseModel):
    campaign_id: UUID
    campaign_name: str
    columns: Dict[str, List[ApplicationKanbanCardResponse]]

# Talent Pool
class TalentPoolCandidateResponse(BaseModel):
    resume_id: UUID
    candidate_id: UUID
    candidate_name: str
    headline_title: Optional[str] = None
    current_level: str
    district_hanoi: Optional[str] = None
    total_exp_years: float
    normalized_skills: List[str]
    is_contact_unlocked: bool
    email: Optional[str] = None
    phone: Optional[str] = None
    resume_url: Optional[str] = None
    objective: Optional[str] = None
    parsed_json: Optional[Dict[str, Any]] = None

class UnlockCVResponse(BaseModel):
    message: str
    resume_id: UUID
    candidate_name: str
    email: str
    phone: Optional[str] = None
    resume_url: str
    remaining_credits: int

class RecruiterDirectMessageInput(BaseModel):
    candidate_id: UUID
    resume_id: Optional[UUID] = None
    subject: str = Field(..., min_length=2, max_length=255, description="Tiêu đề lời mời hoặc tin nhắn")
    content: str = Field(..., min_length=5, description="Nội dung lời nhắn hoặc lời mời phỏng vấn")

class RecruiterDirectMessageResponse(BaseModel):
    success: bool
    message: str
    candidate_id: UUID
    notification_id: UUID

# Danh sách tin tuyển dụng của Recruiter
class RecruiterJobItemResponse(BaseModel):
    id: UUID
    campaign_id: Optional[UUID] = None
    campaign_name: Optional[str] = None
    title: str
    level: str
    work_mode: str
    district_hanoi: str
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    min_experience_years: float = 0.0
    must_have_skills: List[str] = Field(default_factory=list)
    nice_to_have_skills: List[str] = Field(default_factory=list)
    description: str
    requirements: str
    benefits: Optional[str] = None
    work_address_detail: Optional[str] = None
    work_time: Optional[str] = None
    target_hires: int = 1
    education_level: str = "Đại học trở lên"
    employment_type: str = "Toàn thời gian"
    age_range: str = "Không yêu cầu"
    deadline: Optional[str] = None
    category: str = "IT - Phần mềm"
    is_salary_negotiable: bool = False
    status: str
    created_at: datetime
    applicants_count: int = 0

# Thông tin Nhà tuyển dụng & Công ty
class RecruiterProfileResponse(BaseModel):
    user_id: UUID
    email: str
    full_name: str
    phone: Optional[str] = None
    user_district_hanoi: Optional[str] = None
    company_id: UUID
    company_name: str
    company_type: Optional[str] = "PRODUCT"
    size_range: Optional[str] = "50-100"
    company_district_hanoi: str
    address_detail: Optional[str] = None
    tech_stack: List[str] = Field(default_factory=list)
    description: Optional[str] = None
    logo_url: Optional[str] = None
    tax_code: Optional[str] = None
    is_verified: bool = False
    cv_unlock_credits: int = 20

class RecruiterProfileUpdateInput(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    user_district_hanoi: Optional[str] = None
    company_name: Optional[str] = None
    company_type: Optional[str] = None
    size_range: Optional[str] = None
    company_district_hanoi: Optional[str] = None
    address_detail: Optional[str] = None
    tax_code: Optional[str] = None
    description: Optional[str] = None
    tech_stack: Optional[List[str]] = None

