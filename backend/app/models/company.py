import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, Integer, Text, SmallInteger
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class Company(Base):
    __tablename__ = "companies"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    recruiter_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    company_type = Column(String(50), default="PRODUCT", nullable=True)  # PRODUCT, OUTSOURCING, HYBRID, STARTUP
    size_range = Column(String(50), nullable=True)  # 1-50, 50-100, 100-500, 500+
    district_hanoi = Column(String(100), nullable=False)  # Cầu Giấy, Nam Từ Liêm...
    address_detail = Column(Text, nullable=True)
    tech_stack = Column(JSONB, default=[], nullable=False)  # ["Python", "React", "PostgreSQL"]
    description = Column(Text, nullable=True)
    logo_url = Column(Text, nullable=True)

    # Các trường mở rộng chuẩn TopCV & SmartHire Studio ATS
    tax_code = Column(String(20), nullable=True)  # Mã số thuế 10 hoặc 13 chữ số
    is_verified = Column(Boolean, default=False, nullable=False)  # Đã duyệt E-KYC
    cv_unlock_credits = Column(Integer, default=20, nullable=False)  # Tín dụng mở khóa CV
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Quan hệ
    recruiter = relationship("User", back_populates="companies")
    jobs = relationship("Job", back_populates="company", cascade="all, delete-orphan")
    campaigns = relationship("RecruitmentCampaign", back_populates="company", cascade="all, delete-orphan")
    unlocked_resumes = relationship("ResumeViewAndUnlock", back_populates="company", cascade="all, delete-orphan")

class RecruitmentCampaign(Base):
    __tablename__ = "recruitment_campaigns"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id = Column(UUID(as_uuid=True), ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    recruiter_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)  # Ví dụ: "Chiến dịch Tuyển dụng Python Q4/2026"
    target_hires = Column(SmallInteger, default=1, nullable=False)
    status = Column(String(20), default="ACTIVE", nullable=False)  # ACTIVE, PAUSED, CLOSED
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Quan hệ
    company = relationship("Company", back_populates="campaigns")
    jobs = relationship("Job", back_populates="campaign")
