import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Float, Text, Boolean
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class Application(Base):
    __tablename__ = "applications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    job_id = Column(UUID(as_uuid=True), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    resume_id = Column(UUID(as_uuid=True), ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)

    status = Column(String(30), default="PENDING", nullable=False)  # PENDING, CV_SCREENED, AUTO_SHORTLISTED, INTERVIEW_INVITED, INTERVIEW_COMPLETED, HR_INTERVIEW, OFFER_SENT, REJECTED
    xai_total_score = Column(Float, nullable=True)
    xai_breakdown = Column(JSONB, nullable=True)  # Chi tiết điểm từng phần + missing_skills + giải thích
    targeted_questions = Column(JSONB, default=[], nullable=False)  # 4 câu hỏi phỏng vấn sinh tự động

    # Kiểm định Liêm chính & Chống Gian lận CV tại thời điểm Ứng tuyển (Module 1 Sentinel Gate)
    is_tampered = Column(Boolean, default=False, nullable=False)
    tamper_reasons = Column(JSONB, default=[], nullable=False)
    risk_score = Column(Float, default=0.0, nullable=False)

    # Bản chụp bất biến tại thời điểm nộp đơn (chống trường hợp ứng viên sửa/xóa CV sau khi nộp)
    snapshot_resume_url = Column(Text, nullable=True)
    snapshot_parsed_json = Column(JSONB, nullable=True)
    hr_viewed_at = Column(DateTime(timezone=True), nullable=True)  # Thời điểm HR mở xem lần đầu
    applied_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Quan hệ
    job = relationship("Job", back_populates="applications")
    candidate = relationship("User", back_populates="applications")
    resume = relationship("Resume", back_populates="applications")
