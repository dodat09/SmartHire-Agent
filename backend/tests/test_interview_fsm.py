import pytest
from backend.app.schemas.interview import (
    FSMState,
    InterviewSessionState,
    SocraticTurnEvaluationSchema,
)
from backend.app.modules.ai_interviewer.fsm_socratic_engine import SocraticFSMManager

def create_mock_session() -> InterviewSessionState:
    return InterviewSessionState(
        session_id="sess-001",
        application_id="app-001",
        candidate_id="user-001",
        candidate_name="Nguyễn Văn A",
        job_id="job-001",
        job_title="Backend Developer (FastAPI)",
        targeted_questions=[
            {
                "question_id": "Q1",
                "question_text": "Bạn đã triển khai Async trong FastAPI như thế nào?",
                "expected_key_points": ["Async IO", "Pydantic"]
            },
            {
                "question_id": "Q2",
                "question_text": "Cách bạn tối ưu hóa truy vấn PostgreSQL với Index là gì?",
                "expected_key_points": ["B-Tree", "EXPLAIN ANALYZE"]
            },
        ],
        current_q_idx=0,
        follow_up_count=0,
        fsm_state=FSMState.ASK_CORE_QUESTION,
    )

def test_ut01_shallow_answer_triggers_socratic_drill_down():
    """AC-02: Trả lời nông (SHALLOW) kích hoạt hỏi xoáy Socratic."""
    mgr = SocraticFSMManager(redis_client=None)
    session = create_mock_session()

    eval_res = SocraticTurnEvaluationSchema(
        answer_quality="SHALLOW",
        probe_strategy="DRILL_DOWN_PROBE",
        rubric_score_10=5.0,
        matched_key_points=["Async IO"],
        missing_key_points=["Pydantic"],
        internal_evaluator_note="Trả lời còn chung chung",
        spoken_response_to_candidate="Bạn có thể nói rõ hơn cách bạn tích hợp Pydantic v2 trong dự án không?"
    )

    updated = mgr.apply_state_transition(session, eval_res)
    assert updated.fsm_state == FSMState.SOCRATIC_DRILL_DOWN
    assert updated.current_q_idx == 0
    assert updated.follow_up_count == 1

def test_ut02_max_one_follow_up_prevents_infinite_loop():
    """Đã hỏi phụ đủ 1 lần (follow_up_count == 1) thì bắt buộc chuyển sang câu tiếp theo."""
    mgr = SocraticFSMManager(redis_client=None)
    session = create_mock_session()
    session.fsm_state = FSMState.SOCRATIC_DRILL_DOWN
    session.current_q_idx = 0
    session.follow_up_count = 1  # Đã hỏi phụ 1 lần

    eval_res = SocraticTurnEvaluationSchema(
        answer_quality="SHALLOW",
        probe_strategy="MOVE_NEXT_CORE",
        rubric_score_10=5.5,
        matched_key_points=[],
        missing_key_points=["Pydantic"],
        internal_evaluator_note="Vẫn ngắn nhưng đã hết quota hỏi phụ",
        spoken_response_to_candidate="Cảm ơn bạn. Chúng ta chuyển sang câu hỏi thứ hai về PostgreSQL nhé."
    )

    updated = mgr.apply_state_transition(session, eval_res)
    assert updated.fsm_state == FSMState.ASK_CORE_QUESTION
    assert updated.current_q_idx == 1
    assert updated.follow_up_count == 0

def test_ut03_clarification_request_does_not_consume_follow_up_quota():
    """Ứng viên xin làm rõ câu hỏi không bị trừ lượt hỏi phụ."""
    mgr = SocraticFSMManager(redis_client=None)
    session = create_mock_session()
    session.current_q_idx = 0
    session.follow_up_count = 0

    eval_res = SocraticTurnEvaluationSchema(
        answer_quality="CLARIFICATION_REQUEST",
        probe_strategy="REPEAT_CLARIFY",
        rubric_score_10=0.0,
        matched_key_points=[],
        missing_key_points=[],
        internal_evaluator_note="Ứng viên xin nhắc lại câu hỏi",
        spoken_response_to_candidate="Ý mình là trong dự án gần nhất, bạn đã sử dụng async def ra sao?"
    )

    updated = mgr.apply_state_transition(session, eval_res)
    assert updated.fsm_state == FSMState.CLARIFICATION_REPEAT
    assert updated.current_q_idx == 0
    assert updated.follow_up_count == 0

def test_ut04_incorrect_or_idk_moves_to_next_core_immediately():
    """Ứng viên không biết thì chuyển thẳng câu tiếp theo, không dồn ép ứng viên."""
    mgr = SocraticFSMManager(redis_client=None)
    session = create_mock_session()
    session.current_q_idx = 0
    session.follow_up_count = 0

    eval_res = SocraticTurnEvaluationSchema(
        answer_quality="INCORRECT_OR_IDK",
        probe_strategy="MOVE_NEXT_CORE",
        rubric_score_10=2.0,
        matched_key_points=[],
        missing_key_points=["Async IO", "Pydantic"],
        internal_evaluator_note="Ứng viên chưa từng làm phần này",
        spoken_response_to_candidate="Không sao cả, chúng ta tiếp tục với câu hỏi tiếp theo nhé."
    )

    updated = mgr.apply_state_transition(session, eval_res)
    assert updated.fsm_state == FSMState.ASK_CORE_QUESTION
    assert updated.current_q_idx == 1
    assert updated.follow_up_count == 0

def test_ut05_final_question_transitions_to_wrap_up_closing():
    """Hoàn tất câu hỏi cuối cùng thì FSM chuyển sang trạng thái kết thúc (WRAP_UP_CLOSING)."""
    mgr = SocraticFSMManager(redis_client=None)
    session = create_mock_session()
    session.current_q_idx = 1  # Câu cuối cùng (index 1 / 2 câu)
    session.follow_up_count = 1

    eval_res = SocraticTurnEvaluationSchema(
        answer_quality="EXCELLENT",
        probe_strategy="WRAP_UP",
        rubric_score_10=9.0,
        matched_key_points=["B-Tree", "EXPLAIN ANALYZE"],
        missing_key_points=[],
        internal_evaluator_note="Trả lời xuất sắc",
        spoken_response_to_candidate="Cảm ơn bạn. Buổi phỏng vấn hôm nay đến đây là kết thúc."
    )

    updated = mgr.apply_state_transition(session, eval_res)
    assert updated.fsm_state == FSMState.WRAP_UP_CLOSING
    assert updated.current_q_idx == 2


def test_ut06_context_dialogue_and_accumulated_points():
    """Giữ lịch sử trao đổi + cộng dồn key points ở lượt follow-up và reset khi sang câu mới."""
    mgr = SocraticFSMManager(redis_client=None)
    session = create_mock_session()

    eval_turn1 = SocraticTurnEvaluationSchema(
        answer_quality="SHALLOW",
        probe_strategy="DRILL_DOWN_PROBE",
        rubric_score_10=5.5,
        matched_key_points=["Async IO"],
        missing_key_points=["Pydantic"],
        internal_evaluator_note="Đạt ý Async IO",
        spoken_response_to_candidate="Bạn nói thêm về cách dùng Pydantic validate dữ liệu nhé?"
    )
    session = mgr.apply_state_transition(session, eval_turn1, candidate_text="Em dùng async def cho FastAPI.")
    assert session.follow_up_count == 1
    assert session.accumulated_matched_points == ["Async IO"]
    assert len(session.current_q_dialogue) == 2

    prompt_turn2 = mgr.build_turn_evaluation_prompt(session, "Dạ em dùng BaseModel của Pydantic.")
    assert "LỊCH SỬ TRAO ĐỔI TRƯỚC ĐÓ CỦA CÂU HỎI NÀY" in prompt_turn2
    assert "Em dùng async def cho FastAPI." in prompt_turn2
    assert "Async IO" in prompt_turn2

    eval_turn2 = SocraticTurnEvaluationSchema(
        answer_quality="PARTIAL",
        probe_strategy="MOVE_NEXT_CORE",
        rubric_score_10=8.0,
        matched_key_points=["Async IO", "Pydantic"],
        missing_key_points=[],
        internal_evaluator_note="Đã bổ sung đủ ý",
        spoken_response_to_candidate="Cảm ơn bạn, ta qua câu PostgreSQL nhé."
    )
    session = mgr.apply_state_transition(session, eval_turn2, candidate_text="Dạ em dùng BaseModel của Pydantic.")
    assert session.current_q_idx == 1
    assert session.follow_up_count == 0
    assert session.current_q_dialogue == []
    assert session.accumulated_matched_points == []


def test_ut07_stt_wav_detection_and_hallucination_filter():
    """Phát hiện chuẩn RIFF WAV và lọc bỏ câu hallucination kinh điển của Whisper."""
    from backend.app.modules.ai_interviewer.speech_pipeline import (
        detect_audio_mime_ext,
        clean_stt_transcript,
    )

    fake_wav = b"RIFF\x24\x00\x00\x00WAVEfmt "
    fake_webm = b"\x1a\x45\xdf\xa3\x9f\x42"
    assert detect_audio_mime_ext(fake_wav) == "wav"
    assert detect_audio_mime_ext(fake_webm) == "webm"

    assert clean_stt_transcript("Hãy subscribe cho kênh Ghiền Mì Gõ để không bỏ lỡ video hấp dẫn") == ""
    assert clean_stt_transcript("Cảm ơn các bạn đã xem video!") == ""
    assert clean_stt_transcript("Em sử dụng Redis để cache truy vấn") == "Em sử dụng Redis để cache truy vấn"


def test_ut08_post_interview_breakdown_ignores_clarification_and_aggregates():
    """Tính điểm theo từng câu hỏi, bỏ qua CLARIFICATION_REQUEST=0.0 và tổng hợp báo cáo fallback."""
    from backend.app.modules.ai_interviewer.post_interview_evaluator import (
        build_question_breakdown_and_score,
        _build_deterministic_report_fallback,
    )

    questions = [
        {
            "question_id": "Q1",
            "category": "Technical",
            "question_text": "Bạn tối ưu FastAPI Async như thế nào?",
            "expected_key_points": ["Async IO", "Connection Pool"],
        },
        {
            "question_id": "Q2",
            "category": "Database",
            "question_text": "Cách dùng Index trong PostgreSQL?",
            "expected_key_points": ["B-Tree", "EXPLAIN ANALYZE"],
        },
    ]

    turns = [
        {"turn_number": 1, "question_idx": 0, "is_follow_up": False, "speaker": "AI", "message_text": "Câu 1..."},
        {
            "turn_number": 2,
            "question_idx": 0,
            "is_follow_up": False,
            "speaker": "CANDIDATE",
            "message_text": "Chị nhắc lại giúp em câu 1 ạ?",
            "answer_quality": "CLARIFICATION_REQUEST",
            "rubric_score_10": 0.0,
            "matched_key_points": [],
            "missing_key_points": [],
        },
        {
            "turn_number": 3,
            "question_idx": 0,
            "is_follow_up": False,
            "speaker": "CANDIDATE",
            "message_text": "Em dùng async def với asyncio.",
            "answer_quality": "SHALLOW",
            "rubric_score_10": 6.0,
            "matched_key_points": ["Async IO"],
            "missing_key_points": ["Connection Pool"],
            "internal_evaluator_note": "Nắm được Async IO",
        },
        {
            "turn_number": 4,
            "question_idx": 0,
            "is_follow_up": True,
            "speaker": "CANDIDATE",
            "message_text": "Ngoài ra em cấu hình SQLAlchemy AsyncSession pool size.",
            "answer_quality": "EXCELLENT",
            "rubric_score_10": 9.0,
            "matched_key_points": ["Async IO", "Connection Pool"],
            "missing_key_points": [],
            "internal_evaluator_note": "Bổ sung Connection Pool rất tốt",
        },
        {
            "turn_number": 5,
            "question_idx": 1,
            "is_follow_up": False,
            "speaker": "CANDIDATE",
            "message_text": "Em dùng B-Tree index và đọc EXPLAIN ANALYZE.",
            "answer_quality": "EXCELLENT",
            "rubric_score_10": 9.0,
            "matched_key_points": ["B-Tree", "EXPLAIN ANALYZE"],
            "missing_key_points": [],
            "internal_evaluator_note": "Trả lời chuẩn",
        },
    ]

    breakdown, overall = build_question_breakdown_and_score(turns, questions)
    assert len(breakdown) == 2
    assert breakdown[0]["score_10"] == 9.0
    assert breakdown[0]["matched_key_points"] == ["Async IO", "Connection Pool"]
    assert breakdown[0]["missing_key_points"] == []
    assert breakdown[1]["score_10"] == 9.0
    assert overall == 9.0

    report = _build_deterministic_report_fallback("Nguyễn Văn A", "Backend Dev", overall, 88.0, breakdown)
    assert report["recommendation"] == "STRONG_HIRE"
    assert len(report["strengths"]) >= 1


def test_ut09_proctoring_scoring_and_evidence_cap():
    """Chuẩn hóa sự kiện Proctoring, tính tổng Risk Score và chuyển trạng thái integrity_status."""
    from backend.app.modules.ai_interviewer.proctoring_service import (
        normalize_proctoring_event,
        append_and_score_proctoring_events,
    )

    events = []
    # Vi phạm nhẹ (GAZE_AVERTED = 10 điểm -> CLEAN)
    ev1 = normalize_proctoring_event(
        {"event_code": "GAZE_AVERTED", "duration_ms": 4000, "question_idx": 1, "evidence_image": "invalid_scheme"},
        default_q_idx=1,
    )
    assert ev1["evidence_image"] is None
    events, score, status = append_and_score_proctoring_events(events, ev1)
    assert score == 10
    assert status == "CLEAN"

    # Chuyển tab >= 10s (TAB_SWITCH long = 25 điểm -> tổng 35 -> WARNING)
    ev2 = normalize_proctoring_event({"event_code": "TAB_SWITCH", "duration_ms": 11500, "question_idx": 1})
    events, score, status = append_and_score_proctoring_events(events, ev2)
    assert score == 35
    assert status == "WARNING"

    # Nghi vấn nói hộ (LIP_VOICE_MISMATCH = 30 điểm kèm ảnh JPEG hợp lệ -> tổng 65 -> HIGH_RISK)
    ev3 = normalize_proctoring_event({
        "event_code": "LIP_VOICE_MISMATCH",
        "duration_ms": 2500,
        "question_idx": 2,
        "evidence_image": "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    })
    assert ev3["evidence_image"] is not None
    events, score, status = append_and_score_proctoring_events(events, ev3)
    assert score == 65
    assert status == "HIGH_RISK"



