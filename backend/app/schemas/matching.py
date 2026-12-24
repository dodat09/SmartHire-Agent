from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class MatchResultSchema(BaseModel):
    overall_score: float = Field(description="Điểm tổng thể phù hợp trên thang 100")
    skill_match_score: float = Field(description="Điểm đối sánh kỹ năng chuyên môn (0 - 100)")
    experience_match_score: float = Field(description="Điểm thâm niên và cấp bậc (0 - 100)")
    semantic_similarity_score: float = Field(description="Điểm tương đồng ngữ nghĩa vector (0 - 100)")
    matched_skills: List[str] = Field(default_factory=list, description="Danh sách kỹ năng đáp ứng yêu cầu")
    missing_skills: List[str] = Field(default_factory=list, description="Danh sách kỹ năng quan trọng còn thiếu (Gap)")
    location_compatible: bool = Field(True, description="Tính tương thích về địa điểm làm việc tại Hà Nội")
    recommendation_status: str = Field(description="Đánh giá: STRONG_FIT, POTENTIAL, NOT_FIT")
    summary_reason: str = Field(description="Nhận định tóm tắt từ AI về mức độ phù hợp")

class CheckpointItem(BaseModel):
    step: str
    label: str
    status: str = "COMPLETED"

class GapIssueItem(BaseModel):
    type: str  # CRITICAL_GAP, MODERATE_GAP, MINOR_GAP
    title: str
    description: str
    skills: List[str] = Field(default_factory=list)

class CVCompletenessIssueItem(BaseModel):
    field: str
    level: str  # WARNING, INFO
    title: str
    message: str
    guide_url: Optional[str] = None

class CommuteVerdict(BaseModel):
    candidate_district: str
    job_district: str
    distance_km: float
    peak_hour_mins: int
    summary: str

class SimilarJobItem(BaseModel):
    job_id: str
    title: str
    company_name: str
    company_logo: Optional[str] = None
    salary_display: str
    district: str
    fit_score: float

class ApplicationFitReportResponse(BaseModel):
    application_id: str
    job_id: str
    job_title: str
    company_name: str
    company_logo: Optional[str] = None
    applied_at: str
    snapshot_resume_url: Optional[str] = None
    cv_builder_document_id: Optional[str] = None
    
    overall_fit_percentage: float
    fit_level: str  # RẤT CAO, CAO, TRUNG BÌNH, TIỀM NĂNG
    status_badge: str
    
    progress_checklist: List[CheckpointItem]
    pillars_breakdown: Dict[str, float]
    
    jd_gap_issues: List[GapIssueItem]
    cv_completeness_issues: List[CVCompletenessIssueItem]
    
    hanoi_commute_verdict: CommuteVerdict
    xai_explanation_vi: str
    is_tampered: bool = False
    risk_score: float = 0.0
    tamper_audit: Optional[Dict[str, Any]] = None
    targeted_questions: List[Dict[str, Any]] = Field(default_factory=list)
    similar_jobs: List[SimilarJobItem] = Field(default_factory=list)
