from typing import Optional, List
import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, Integer, SmallInteger
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship, Mapped, mapped_column
from backend.app.core.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="CANDIDATE")  # GUEST, CANDIDATE, RECRUITER, ADMIN
    phone = Column(String(20), nullable=True)
    district_hanoi = Column(String(100), nullable=True)  # Quận/Huyện tại Hà Nội
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Quan hệ
    candidate_profile = relationship("CandidateProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    companies = relationship("Company", back_populates="recruiter", cascade="all, delete-orphan")
    resumes = relationship("Resume", back_populates="candidate", cascade="all, delete-orphan")
    cv_builder_documents = relationship("CVBuilderDocument", back_populates="candidate", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="candidate", cascade="all, delete-orphan")
    saved_jobs = relationship("SavedJob", back_populates="candidate", cascade="all, delete-orphan")

class CandidateProfile(Base):
    __tablename__ = "candidate_profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    avatar_url: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    headline_title: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)  # Ví dụ: "Junior Python Backend Developer"
    current_level: Mapped[str] = mapped_column(String(30), default="JUNIOR", nullable=False)  # INTERN, FRESHER, JUNIOR, MIDDLE, SENIOR, LEAD
    desired_salary_min: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)  # Triệu VNĐ
    desired_work_modes: Mapped[List[str]] = mapped_column(JSONB, default=["ONSITE", "HYBRID"], nullable=False)
    preferred_districts_hanoi: Mapped[List[str]] = mapped_column(JSONB, default=[], nullable=False)  # ["Cầu Giấy", "Nam Từ Liêm"]
    github_url: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    linkedin_url: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    portfolio_url: Mapped[Optional[str]] = mapped_column(String, nullable=True)

    # Quyền riêng tư chuẩn TopCV
    is_job_searching: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)  # Công tắc "Đang bật tìm việc"
    allow_recruiter_search: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    blocked_company_ids: Mapped[List[str]] = mapped_column(JSONB, default=[], nullable=False)  # Danh sách đen chặn công ty cũ
    profile_completeness: Mapped[int] = mapped_column(SmallInteger, default=30, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Quan hệ
    user = relationship("User", back_populates="candidate_profile")
