import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Text, Boolean, Integer, DateTime
from sqlalchemy.dialects.postgresql import UUID, JSONB
from backend.app.core.database import Base

class CVTemplate(Base):
    __tablename__ = "cv_templates"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code = Column(String(100), unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    style = Column(String(50), nullable=False, index=True)  # simple, impressive, professional, harvard
    category = Column(String(50), nullable=False, index=True)  # developer, sales, accountant, marketing, hr, design, fresher
    theme_color_hex = Column(String(20), default="#00b14f", nullable=False)
    font_family = Column(String(50), default="Roboto", nullable=False)
    badge = Column(String(50), nullable=True)
    users_count = Column(Integer, default=15000, nullable=False)
    tags = Column(JSONB, default=[], nullable=False)
    default_sections = Column(JSONB, default=[], nullable=False)
    default_content = Column(JSONB, default={}, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)
