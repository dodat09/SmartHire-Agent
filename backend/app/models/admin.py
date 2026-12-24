import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, Integer, Text, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from backend.app.core.database import Base


class MasterCategory(Base):
    """Bảng quản lý danh mục chuẩn hóa & cấu hình tham số hệ thống bởi Admin."""
    __tablename__ = "master_categories"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    group_code = Column(String(50), nullable=False, index=True)  # INDUSTRY, SKILL, DISTRICT, SYSTEM_SETTING
    code = Column(String(100), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    value_text = Column(Text, nullable=True)
    meta_json = Column(JSONB, default={}, nullable=False)
    sort_order = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint("group_code", "code", name="uq_master_category_group_code"),
    )


class AdminAuditLog(Base):
    """Nhật ký truy vết toàn bộ thao tác nhạy cảm của Quản trị viên."""
    __tablename__ = "admin_audit_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    admin_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    admin_email = Column(String(255), nullable=False)
    action = Column(String(100), nullable=False, index=True)
    target_type = Column(String(50), nullable=False, index=True)
    target_id = Column(String(100), nullable=True)
    detail = Column(JSONB, default={}, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
