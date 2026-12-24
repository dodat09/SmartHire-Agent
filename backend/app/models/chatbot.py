import uuid
from datetime import datetime
from typing import Optional, List
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, Index
from sqlalchemy.dialects.postgresql import UUID, JSONB, TSVECTOR, ARRAY, FLOAT
from sqlalchemy.orm import relationship, Mapped, mapped_column
from backend.app.core.database import Base

class KnowledgeChunk(Base):
    __tablename__ = "knowledge_chunks"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_type = Column(String(50), nullable=False)  # PLATFORM_GUIDE, COMPANY_POLICY, FAQ, CAREER_TIPS, INTERVIEW_RULES
    company_id = Column(UUID(as_uuid=True), nullable=True)  # UUID công ty nếu là tài liệu riêng, NULL nếu là chung
    document_name = Column(String(255), nullable=False)
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)
    metadata_json = Column("metadata", JSONB, default={}, nullable=False)
    content_hash = Column(String(64), nullable=False, index=True)

    # Full-Text Search Vector
    content_tsv = Column(TSVECTOR, nullable=True)

    # Gemini text-embedding-004 (Mảng 768 float - tương thích cả pgvector lẫn PostgreSQL native)
    embedding = Column(ARRAY(FLOAT), nullable=False)

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    __table_args__ = (
        Index("idx_knowledge_tsv_gin", "content_tsv", postgresql_using="gin"),
        Index("idx_knowledge_company_source", "company_id", "source_type"),
    )


class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), nullable=True, index=True)  # NULL nếu là khách (Guest mode)
    session_title = Column(String(255), default="Hội thoại mới", nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    messages = relationship("ChatMessage", back_populates="session", cascade="all, delete-orphan", order_by="ChatMessage.created_at.asc()")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id = Column(UUID(as_uuid=True), ForeignKey("chat_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    sender = Column(String(20), nullable=False)  # USER, ASSISTANT, SYSTEM, TOOL
    message_text = Column(Text, nullable=False)
    tool_calls = Column(JSONB, default=[], nullable=False)
    citations = Column(JSONB, default=[], nullable=False)
    ui_payload = Column(JSONB, default={}, nullable=False)  # Job Cards, Application Cards
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Relationships
    session = relationship("ChatSession", back_populates="messages")

    __table_args__ = (
        Index("idx_chat_messages_session_created", "session_id", "created_at"),
    )
