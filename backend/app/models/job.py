import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, ForeignKey, Integer, Float, Text, Index, Boolean, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB, ARRAY
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class Job(Base):
    __tablename__ = "jobs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id = Column(UUID(as_uuid=True), ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    campaign_id = Column(UUID(as_uuid=True), ForeignKey("recruitment_campaigns.id", ondelete="SET NULL"), nullable=True)

    title = Column(String(500), nullable=False)
    level = Column(String(255), nullable=False, default="MIDDLE")  # INTERN, FRESHER, JUNIOR, MIDDLE, SENIOR, LEAD
    work_mode = Column(String(255), nullable=False, default="ONSITE")  # ONSITE, HYBRID, REMOTE
    district_hanoi = Column(String(255), nullable=False)  # Cầu Giấy, Nam Từ Liêm...
    salary_min = Column(Integer, nullable=True)  # Triệu VNĐ hoặc VNĐ
    salary_max = Column(Integer, nullable=True)
    min_experience_years = Column(Float, default=0.0, nullable=False)

    must_have_skills = Column(JSONB, nullable=False, default=[])  # ["Python", "FastAPI", "PostgreSQL"]
    nice_to_have_skills = Column(JSONB, nullable=False, default=[])

    description = Column(Text, nullable=False)
    requirements = Column(Text, nullable=False)
    benefits = Column(Text, nullable=True)  # Quyền lợi ứng viên chuẩn TopCV
    work_address_detail = Column(Text, nullable=True)  # Địa chỉ làm việc chi tiết
    work_time = Column(String(500), nullable=True, default="Thứ 2 - Thứ 6: 08:30 - 18:00")
    target_hires = Column(Integer, nullable=False, default=1)  # Số lượng cần tuyển
    education_level = Column(String(255), nullable=False, default="Đại học trở lên")
    employment_type = Column(String(255), nullable=False, default="Toàn thời gian")
    age_range = Column(String(255), nullable=False, default="Không yêu cầu")
    deadline = Column(String(255), nullable=True)  # Hạn ứng tuyển dạng text
    deadline_at = Column(DateTime(timezone=True), nullable=True, index=True)  # Hạn ứng tuyển chuẩn TIMESTAMP để lọc SQL chính xác
    category = Column(String(500), nullable=False, default="IT - Phần mềm")
    is_salary_negotiable = Column(Boolean, nullable=False, default=False)  # Lương thỏa thuận

    scoring_weights = Column(
        JSONB,
        nullable=False,
        default={"skill": 0.4, "exp": 0.3, "location": 0.15, "edu": 0.15}
    )

    # Multi-Vector Embeddings (lưu dạng float8[] tương thích cả PostgreSQL native và pgvector)
    jd_skills_embedding = Column(ARRAY(Float), nullable=True)
    jd_projects_embedding = Column(ARRAY(Float), nullable=True)
    jd_domain_embedding = Column(ARRAY(Float), nullable=True)

    status = Column(String(20), default="PUBLISHED", nullable=False)  # DRAFT, PUBLISHED, PAUSED, EXPIRED, CLOSED
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Quan hệ
    company = relationship("Company", back_populates="jobs")
    campaign = relationship("RecruitmentCampaign", back_populates="jobs")
    applications = relationship("Application", back_populates="job", cascade="all, delete-orphan")
    saved_by_candidates = relationship("SavedJob", back_populates="job", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_jobs_search_composite", "status", "district_hanoi", "level", "work_mode"),
        Index("idx_jobs_must_skills_gin", "must_have_skills", postgresql_using="gin", postgresql_ops={"must_have_skills": "jsonb_path_ops"}),
    )

class SavedJob(Base):
    __tablename__ = "saved_jobs"

    candidate_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    job_id = Column(UUID(as_uuid=True), ForeignKey("jobs.id", ondelete="CASCADE"), primary_key=True)
    saved_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    candidate = relationship("User", back_populates="saved_jobs")
    job = relationship("Job", back_populates="saved_by_candidates")


class RecommendationFeedback(Base):

    __tablename__ = "recommendation_feedback"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    job_id = Column(UUID(as_uuid=True), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    resume_id = Column(UUID(as_uuid=True), ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)

    feedback_type = Column(String(20), nullable=False)  # THUMBS_UP | DISMISS
    reason = Column(String(50), nullable=True)          # WRONG_LEVEL | WRONG_SKILL | SALARY_LOW | FAR_LOCATION | OTHER
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint("candidate_id", "job_id", name="uq_candidate_job_rec_feedback"),
    )
