import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class CVBuilderDocument(Base):
    __tablename__ = "cv_builder_documents"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(255), default="CV CNTT Tiêu chuẩn", nullable=False)
    template_code = Column(String(50), default="MODERN_TWO_COL_IT", nullable=False)  # MODERN_TWO_COL_IT, MINIMALIST_SINGLE_COL, HARVARD_CLASSIC
    theme_color_hex = Column(String(7), default="#1E293B", nullable=False)  # #1E293B, #00B14F, #2563EB
    font_family = Column(String(50), default="Inter", nullable=False)  # Inter, Roboto
    section_order = Column(
        JSONB,
        default=[
            "personal_info",
            "career_objective",
            "technical_skills",
            "work_experience",
            "technical_projects",
            "education",
            "certifications_awards"
        ],
        nullable=False
    )
    content_json = Column(JSONB, default={}, nullable=False)
    linked_resume_id = Column(UUID(as_uuid=True), ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Quan hệ
    candidate = relationship("User", back_populates="cv_builder_documents")
    linked_resume = relationship("Resume", back_populates="cv_builder_document")
