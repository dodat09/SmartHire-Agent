import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Float, Text, Integer, Boolean
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from backend.app.core.database import Base

class InterviewSession(Base):
    __tablename__ = "interview_sessions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    application_id = Column(UUID(as_uuid=True), ForeignKey("applications.id", ondelete="CASCADE"), nullable=False, unique=True)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    job_id = Column(UUID(as_uuid=True), ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False)

    status = Column(
        String(30),
        default="SCHEDULED",
        nullable=False
    )  # SCHEDULED, IN_PROGRESS, PAUSED_DISCONNECTED, COMPLETED, ABORTED_CHEATING, EXPIRED

    current_fsm_state = Column(String(40), default="INIT_SESSION", nullable=False)
    current_question_idx = Column(Integer, default=0, nullable=False)
    current_follow_up_count = Column(Integer, default=0, nullable=False)
    total_core_questions = Column(Integer, default=4, nullable=False)

    # Cấu hình giọng đọc & thời lượng
    tts_voice_name = Column(String(60), default="vi-VN-NamMinhNeural", nullable=False)
    max_duration_seconds = Column(Integer, default=1200, nullable=False)  # Tối đa 20 phút
    elapsed_seconds = Column(Integer, default=0, nullable=False)

    # Benchmark độ trễ trung bình của phiên
    avg_stt_latency_ms = Column(Integer, default=0, nullable=False)
    avg_llm_latency_ms = Column(Integer, default=0, nullable=False)
    avg_tts_latency_ms = Column(Integer, default=0, nullable=False)
    avg_total_turn_latency_ms = Column(Integer, default=0, nullable=False)

    # Báo cáo tổng hợp cuối phiên (Post-Interview Evaluator)
    overall_score_10 = Column(Float, nullable=True)
    recommendation = Column(String(40), nullable=True)  # STRONG_HIRE, PROCEED_HR_INTERVIEW, CONSIDER, REJECT
    report_status = Column(String(25), default="PENDING", nullable=False)  # PENDING, GENERATING, READY, FAILED
    evaluation_report = Column(JSONB, nullable=True)
    targeted_questions_snapshot = Column(JSONB, default=[], nullable=False)

    # Đánh giá & Quyết định của HR (Human-in-the-Loop)
    hr_score_10 = Column(Float, nullable=True)
    hr_notes = Column(Text, nullable=True)
    hr_decision = Column(String(30), nullable=True)  # HR_INTERVIEW, OFFER_EXTENDED, REJECTED
    hr_reviewed_at = Column(DateTime(timezone=True), nullable=True)

    # Giám sát Liêm chính Phòng phỏng vấn (Anti-Cheating Proctoring)
    proctoring_events = Column(JSONB, default=[], nullable=False)
    proctoring_risk_score = Column(Integer, default=0, nullable=False)
    integrity_status = Column(String(25), default="CLEAN", nullable=False)  # CLEAN, WARNING, HIGH_RISK

    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    application = relationship("Application", backref="interview_session")
    candidate = relationship("User", foreign_keys=[candidate_id])
    job = relationship("Job", foreign_keys=[job_id])
    turns = relationship("InterviewTurn", back_populates="session", cascade="all, delete-orphan", order_by="InterviewTurn.turn_number.asc()")


class InterviewTurn(Base):
    __tablename__ = "interview_turns"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id = Column(UUID(as_uuid=True), ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    turn_number = Column(Integer, nullable=False)
    question_idx = Column(Integer, nullable=False)
    is_follow_up = Column(Boolean, default=False, nullable=False)
    fsm_state = Column(String(40), nullable=False)

    speaker = Column(String(20), nullable=False)  # AI, CANDIDATE
    message_text = Column(Text, nullable=False)
    audio_duration_sec = Column(Float, nullable=True)

    # Đánh giá ngầm của Socratic Evaluator (khi speaker == 'CANDIDATE')
    answer_quality = Column(String(30), nullable=True)  # EXCELLENT, SHALLOW, PARTIAL, INCORRECT_OR_IDK, CLARIFICATION_REQUEST, OFF_TOPIC
    probe_strategy_used = Column(String(40), nullable=True)  # NONE, DRILL_DOWN_PROBE, HINT_SCAFFOLDING, SYSTEM_DESIGN_CHALLENGE, MOVE_NEXT_CORE, REPEAT_CLARIFY
    rubric_score_10 = Column(Float, nullable=True)
    matched_key_points = Column(JSONB, default=[], nullable=False)
    missing_key_points = Column(JSONB, default=[], nullable=False)
    internal_evaluator_note = Column(Text, nullable=True)

    # Độ trễ kỹ thuật chi tiết (ms)
    stt_latency_ms = Column(Integer, nullable=True)
    llm_latency_ms = Column(Integer, nullable=True)
    tts_latency_ms = Column(Integer, nullable=True)

    created_at = Column(DateTime(timezone=True), default=datetime.utcnow, nullable=False)

    # Relationship
    session = relationship("InterviewSession", back_populates="turns")
