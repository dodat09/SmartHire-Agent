import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, Float, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB, ARRAY
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class Resume(Base):
    __tablename__ = "resumes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    file_name = Column(String(255), nullable=False)
    file_url = Column(Text, nullable=False)
    raw_text = Column(Text, nullable=True)
    parsed_json = Column(JSONB, nullable=True)  # Cấu trúc trích xuất Pydantic CandidateProfileSchema
    normalized_skills = Column(JSONB, default=[], nullable=False)
    total_exp_years = Column(Float, default=0.0, nullable=False)

    # Chống gian lận CV (Module 1 Sentinel)
    is_tampered = Column(Boolean, default=False, nullable=False)
    tamper_reasons = Column(JSONB, default=[], nullable=False)

    # Multi-Vector Embeddings (lưu dạng float8[] tương thích cả PostgreSQL native và pgvector)
    cv_skills_embedding = Column(ARRAY(Float), nullable=True)
    cv_projects_embedding = Column(ARRAY(Float), nullable=True)
    cv_domain_embedding = Column(ARRAY(Float), nullable=True)

    is_primary = Column(Boolean, default=False, nullable=False, index=True)  # CV mặc định để khớp Job
    is_deleted = Column(Boolean, default=False, nullable=False)  # Soft delete
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Quan hệ
    candidate = relationship("User", back_populates="resumes")
    applications = relationship("Application", back_populates="resume")
    views_and_unlocks = relationship("ResumeViewAndUnlock", back_populates="resume", cascade="all, delete-orphan")
    cv_builder_document = relationship("CVBuilderDocument", back_populates="linked_resume", uselist=False)

class ResumeViewAndUnlock(Base):
    __tablename__ = "resume_views_and_unlocks"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    company_id = Column(UUID(as_uuid=True), ForeignKey("companies.id", ondelete="CASCADE"), nullable=False)
    recruiter_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    resume_id = Column(UUID(as_uuid=True), ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False)

    is_contact_unlocked = Column(Boolean, default=False, nullable=False)
    viewed_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    unlocked_at = Column(DateTime(timezone=True), nullable=True)

    # Quan hệ
    company = relationship("Company", back_populates="unlocked_resumes")
    resume = relationship("Resume", back_populates="views_and_unlocks")

    __table_args__ = (
        UniqueConstraint("company_id", "resume_id", name="uq_company_resume_view"),
    )
