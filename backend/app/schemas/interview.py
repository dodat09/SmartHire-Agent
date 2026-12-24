import uuid
from datetime import datetime
from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

# --- Enums cho FSM & Socratic Evaluator ---

class FSMState(str, Enum):
    INIT_SESSION = "INIT_SESSION"
    GREETING_WARMUP = "GREETING_WARMUP"
    ASK_CORE_QUESTION = "ASK_CORE_QUESTION"
    WAITING_USER_SPEECH = "WAITING_USER_SPEECH"
    STT_TRANSCRIBING = "STT_TRANSCRIBING"
    EVALUATE_TURN = "EVALUATE_TURN"
    SOCRATIC_DRILL_DOWN = "SOCRATIC_DRILL_DOWN"
    CLARIFICATION_REPEAT = "CLARIFICATION_REPEAT"
    WRAP_UP_CLOSING = "WRAP_UP_CLOSING"

class AnswerQuality(str, Enum):
    EXCELLENT = "EXCELLENT"
    SHALLOW = "SHALLOW"
    PARTIAL = "PARTIAL"
    INCORRECT_OR_IDK = "INCORRECT_OR_IDK"
    CLARIFICATION_REQUEST = "CLARIFICATION_REQUEST"
    OFF_TOPIC = "OFF_TOPIC"

class ProbeStrategy(str, Enum):
    NONE = "NONE"
    DRILL_DOWN_PROBE = "DRILL_DOWN_PROBE"
    HINT_SCAFFOLDING = "HINT_SCAFFOLDING"
    SYSTEM_DESIGN_CHALLENGE = "SYSTEM_DESIGN_CHALLENGE"
    MOVE_NEXT_CORE = "MOVE_NEXT_CORE"
    REPEAT_CLARIFY = "REPEAT_CLARIFY"
    WRAP_UP = "WRAP_UP"

# --- Schemas cũ để tương thích ngược 100% ---

class STAREvaluation(BaseModel):
    situation_score: float = Field(..., ge=0, le=10, description="Điểm đánh giá bối cảnh tình huống")
    task_score: float = Field(..., ge=0, le=10, description="Điểm đánh giá mục tiêu và nhiệm vụ")
    action_score: float = Field(..., ge=0, le=10, description="Điểm đánh giá hành động kỹ thuật thực tế")
    result_score: float = Field(..., ge=0, le=10, description="Điểm đánh giá kết quả và đo lường")

class InterviewQuestion(BaseModel):
    question_id: str = Field(description="Mã định danh câu hỏi")
    category: str = Field(default="Technical", description="Phân loại: Technical, Architecture, ProblemSolving, STAR_Scenario")
    question_text: str = Field(description="Nội dung câu hỏi phỏng vấn")
    intent: Optional[str] = Field(default=None, description="Mục tiêu đánh giá của câu hỏi")
    expected_key_points: List[str] = Field(default_factory=list, description="Các từ khóa hoặc điểm kỹ thuật mong đợi")

class AnswerEvaluation(BaseModel):
    question_id: str
    candidate_answer: str
    star_evaluation: Optional[STAREvaluation] = None
    technical_depth_score: float = Field(..., ge=0, le=10, description="Độ sâu kỹ thuật (0 - 10)")
    feedback: str = Field(description="Nhận xét chi tiết ưu/nhược điểm trong câu trả lời")
    recommended_follow_up: Optional[str] = Field(None, description="Gợi ý câu hỏi đào sâu tiếp theo")

# --- Schemas mới chuẩn LLD Module 3 ---

class SocraticTurnEvaluationSchema(BaseModel):
    """Schema Structured Output của LLM khi đánh giá lượt trả lời của ứng viên."""
    answer_quality: str = Field(
        description="EXCELLENT | SHALLOW | PARTIAL | INCORRECT_OR_IDK | CLARIFICATION_REQUEST | OFF_TOPIC"
    )
    probe_strategy: str = Field(
        description="DRILL_DOWN_PROBE | HINT_SCAFFOLDING | SYSTEM_DESIGN_CHALLENGE | MOVE_NEXT_CORE | REPEAT_CLARIFY | WRAP_UP"
    )
    rubric_score_10: float = Field(ge=0.0, le=10.0, description="Điểm đánh giá ngầm cho lượt trả lời này (thang 10)")
    matched_key_points: List[str] = Field(default_factory=list, description="Các ý chính trong expected_key_points mà ứng viên đã nêu được")
    missing_key_points: List[str] = Field(default_factory=list, description="Các ý chính ứng viên chưa nêu được")
    internal_evaluator_note: str = Field(description="Ghi chú chuyên môn ngắn gọn của AI về câu trả lời")
    spoken_response_to_candidate: str = Field(
        description="Câu nói phản hồi trực tiếp cho ứng viên (35-65 từ, không dùng markdown, kết thúc bằng câu hỏi tiếp theo hoặc câu chuyển ý)"
    )

class InterviewSessionState(BaseModel):
    """Mô hình dữ liệu trạng thái phiên lưu trữ bền vững trong Redis."""
    session_id: str
    application_id: str
    candidate_id: str
    candidate_name: str
    job_id: str
    job_title: str
    tts_voice: str = "vi-VN-NamMinhNeural"
    targeted_questions: List[Dict[str, Any]] = Field(default_factory=list)  # 4 câu hỏi từ Module 2
    current_q_idx: int = 0
    follow_up_count: int = 0
    turn_counter: int = 0
    fsm_state: FSMState = FSMState.INIT_SESSION
    last_ai_spoken_text: str = ""
    current_q_dialogue: List[Dict[str, str]] = Field(default_factory=list)
    accumulated_matched_points: List[str] = Field(default_factory=list)
    transcript_history: List[Dict[str, Any]] = Field(default_factory=list)
    proctoring_events: List[Dict[str, Any]] = Field(default_factory=list)
    created_at_ts: float = Field(default_factory=lambda: datetime.now().timestamp())

# --- DTOs cho REST APIs & WebSockets ---

class CreateInterviewSessionRequest(BaseModel):
    application_id: str = Field(description="UUID của đơn ứng tuyển đã được mời phỏng vấn")

class InterviewTurnDTO(BaseModel):
    turn_number: int
    question_idx: int
    is_follow_up: bool
    fsm_state: str
    speaker: str
    message_text: str
    answer_quality: Optional[str] = None
    probe_strategy_used: Optional[str] = None
    rubric_score_10: Optional[float] = None
    matched_key_points: List[str] = Field(default_factory=list)
    missing_key_points: List[str] = Field(default_factory=list)
    internal_evaluator_note: Optional[str] = None
    stt_latency_ms: Optional[int] = None
    llm_latency_ms: Optional[int] = None
    tts_latency_ms: Optional[int] = None
    created_at: datetime


class STARDimensionScores(BaseModel):
    situation: float = Field(ge=0.0, le=10.0, description="Khả năng đặt bối cảnh tình huống/dự án")
    task: float = Field(ge=0.0, le=10.0, description="Mức độ hiểu rõ nhiệm vụ, yêu cầu kỹ thuật")
    action: float = Field(ge=0.0, le=10.0, description="Hành động kỹ thuật cụ thể đã triển khai")
    result: float = Field(ge=0.0, le=10.0, description="Kết quả đo lường, tối ưu thực tế")
    technical_depth: float = Field(ge=0.0, le=10.0, description="Độ sâu kiến thức chuyên môn")
    communication: float = Field(ge=0.0, le=10.0, description="Khả năng diễn đạt, logic mạch lạc")


class PostInterviewReportSchema(BaseModel):
    """Schema Structured Output cho LLM tổng hợp báo cáo đánh giá cuối buổi phỏng vấn."""
    executive_summary: str = Field(description="Tóm tắt điều hành ngắn gọn 2-4 câu cho HR nắm nhanh năng lực ứng viên")
    strengths: List[str] = Field(default_factory=list, description="3-4 điểm mạnh nổi bật kèm dẫn chứng thực tế trong câu trả lời")
    weaknesses_and_risks: List[str] = Field(default_factory=list, description="2-4 lỗ hổng kiến thức hoặc rủi ro cần lưu ý khi hỏi tiếp")
    star_scores: STARDimensionScores
    cv_interview_consistency: str = Field(description="Đánh giá mức độ khớp giữa thực tế trả lời phỏng vấn với điểm/nội dung CV")
    recommendation: str = Field(description="STRONG_HIRE | PROCEED_HR_INTERVIEW | CONSIDER | REJECT")
    recommendation_reason: str = Field(description="Lý do khuyến nghị 1-2 câu rõ ràng cho HR")

class InterviewSessionDetailResponse(BaseModel):
    id: str
    application_id: str
    candidate_id: str
    job_id: str
    status: str
    current_fsm_state: str
    current_question_idx: int
    total_core_questions: int
    tts_voice_name: str
    max_duration_seconds: int
    elapsed_seconds: int
    avg_stt_latency_ms: int
    avg_llm_latency_ms: int
    avg_tts_latency_ms: int
    avg_total_turn_latency_ms: int
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    candidate_name: Optional[str] = None
    job_title: Optional[str] = None
    overall_score_10: Optional[float] = None
    recommendation: Optional[str] = None
    report_status: str = "PENDING"
    evaluation_report: Optional[Dict[str, Any]] = None
    turns: List[InterviewTurnDTO] = Field(default_factory=list)

class EvaluationBadgeDTO(BaseModel):
    answer_quality: str
    probe_strategy: str
    rubric_score_10: float

class LatenciesDTO(BaseModel):
    stt: int = 0
    llm: int = 0
    tts: int = 0
    total: int = 0

class AIInterviewerTurnFrame(BaseModel):
    type: str = "AI_INTERVIEWER_TURN"
    turn_number: int
    fsm_state: str
    question_index: int
    total_questions: int = 4
    is_follow_up: bool = False
    evaluation_badge: Optional[EvaluationBadgeDTO] = None
    ai_text: str
    latencies_ms: LatenciesDTO
    is_interview_finished: bool = False
