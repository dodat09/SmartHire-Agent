import json
import asyncio
import logging
from typing import Optional
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import get_db, AsyncSessionLocal
from backend.app.core.config import settings
from backend.app.schemas.interview import (
    CreateInterviewSessionRequest,
    InterviewSessionDetailResponse,
    FSMState,
)
from backend.app.modules.ai_interviewer.fsm_socratic_engine import SocraticFSMManager
from backend.app.modules.ai_interviewer.speech_pipeline import LowLatencySpeechPipeline
from backend.app.modules.ai_interviewer.service import InterviewService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/interviews", tags=["AI Interviewer & Voice Pipeline"])

# Singleton instances cho FSM và Speech Pipeline
_fsm_manager: Optional[SocraticFSMManager] = None
_speech_pipeline: Optional[LowLatencySpeechPipeline] = None

def get_fsm_manager() -> SocraticFSMManager:
    global _fsm_manager
    if _fsm_manager is None:
        _fsm_manager = SocraticFSMManager()
    return _fsm_manager

def get_speech_pipeline() -> LowLatencySpeechPipeline:
    global _speech_pipeline
    if _speech_pipeline is None:
        _speech_pipeline = LowLatencySpeechPipeline()
    return _speech_pipeline

# -------------------------------------------------------------
# RESTful APIs Khởi tạo & Xem chi tiết Phiên
# -------------------------------------------------------------

@router.post("/sessions", summary="Khởi tạo hoặc tải phiên phỏng vấn")
async def create_or_get_interview_session(
    payload: CreateInterviewSessionRequest,
    db: AsyncSession = Depends(get_db),
):
    fsm_mgr = get_fsm_manager()
    try:
        state = await InterviewService.get_or_create_session(
            db=db,
            fsm_manager=fsm_mgr,
            application_id=payload.application_id,
        )
        return {
            "success": True,
            "session_id": state.session_id,
            "candidate_name": state.candidate_name,
            "job_title": state.job_title,
            "total_questions": len(state.targeted_questions),
            "current_fsm_state": state.fsm_state.value,
        }
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(ve))
    except Exception as e:
        logger.error(f"[InterviewRouter] Lỗi khởi tạo phiên: {e}")
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))

@router.get("/sessions/{session_id}", response_model=InterviewSessionDetailResponse, summary="Xem chi tiết phiên phỏng vấn")
async def get_interview_session_detail(
    session_id: str,
    db: AsyncSession = Depends(get_db),
):
    detail = await InterviewService.get_session_detail(db, session_id)
    if not detail:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy phiên phỏng vấn")
    return detail


@router.post("/sessions/{session_id}/complete", summary="Chốt hoàn tất phiên phỏng vấn và sinh báo cáo (khi hết giờ hoặc nộp bài sớm)")
async def complete_interview_session_endpoint(
    session_id: str,
    db: AsyncSession = Depends(get_db),
):
    detail = await InterviewService.get_session_detail(db, session_id)
    if not detail:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy phiên phỏng vấn")
    if detail.status != "COMPLETED" or detail.report_status != "READY":
        await InterviewService.complete_session(db, session_id, generate_sync=True)
    updated = await InterviewService.get_session_detail(db, session_id)
    return {
        "success": True,
        "session_id": session_id,
        "status": updated.status if updated else "COMPLETED",
        "overall_score_10": updated.overall_score_10 if updated else None,
        "recommendation": updated.recommendation if updated else None,
    }

# -------------------------------------------------------------
# WebSocket Song công Toàn phần (Full-Duplex Voice WebSocket)
# -------------------------------------------------------------

@router.websocket("/ws/{session_id}")
async def interview_websocket_endpoint(
    websocket: WebSocket,
    session_id: str,
    token: Optional[str] = Query(None),
):
    """
    WebSocket song công kết nối phòng phỏng vấn:
    - Nhận Binary Audio WebM Opus từ Client
    - Chạy chuỗi STT -> Socratic FSM -> TTS Streaming
    - Bắn JSON Control Frames và Audio Binary MP3 về Client
    """
    await websocket.accept()
    logger.info(f"[WebSocket] Kết nối mới mở cho session: {session_id}")

    fsm_mgr = get_fsm_manager()
    speech_pipe = get_speech_pipeline()

    # Khóa ghi WebSocket chống concurrent write crash giữa vòng lặp chính và background TTS task
    send_lock = asyncio.Lock()
    ws_alive = True
    tts_generation = 0
    active_tts_task: Optional[asyncio.Task] = None

    async def send_json_safe(payload: dict) -> bool:
        nonlocal ws_alive
        if not ws_alive:
            return False
        async with send_lock:
            if not ws_alive:
                return False
            try:
                await websocket.send_text(json.dumps(payload, ensure_ascii=False))
                return True
            except (WebSocketDisconnect, RuntimeError, Exception) as exc:
                ws_alive = False
                logger.info(f"[WebSocket] Không thể gửi JSON tới {session_id}: {exc}")
                return False

    async def send_bytes_safe(data: bytes) -> bool:
        nonlocal ws_alive
        if not ws_alive or not data:
            return False
        async with send_lock:
            if not ws_alive:
                return False
            try:
                await websocket.send_bytes(data)
                return True
            except (WebSocketDisconnect, RuntimeError, Exception) as exc:
                ws_alive = False
                logger.info(f"[WebSocket] Không thể gửi audio bytes tới {session_id}: {exc}")
                return False

    def cancel_active_tts() -> None:
        nonlocal tts_generation, active_tts_task
        tts_generation += 1
        if active_tts_task and not active_tts_task.done():
            active_tts_task.cancel()
        active_tts_task = None

    def dispatch_tts_async(text: str, voice: str, turn_number: int) -> None:
        """
        Tổng hợp TTS ở background task để KHÔNG chặn việc hiển thị câu hỏi trên UI
        và KHÔNG chặn vòng lặp nhận PING / PROCTORING / BARGE-IN.
        """
        nonlocal active_tts_task
        cancel_active_tts()
        my_gen = tts_generation

        async def _runner():
            try:
                mp3_bytes, tts_ms, source = await speech_pipe.synthesize_tts_mp3_with_source(text, voice)
                if my_gen != tts_generation or not ws_alive:
                    return
                has_audio = bool(mp3_bytes)
                meta_ok = await send_json_safe({
                    "type": "AI_AUDIO_META",
                    "turn_number": turn_number,
                    "tts_latency_ms": tts_ms,
                    "has_audio": has_audio,
                    "source": source,
                })
                if meta_ok and has_audio and my_gen == tts_generation:
                    await send_bytes_safe(mp3_bytes)
                logger.info(f"[TTS] session={session_id} turn={turn_number} source={source} ms={tts_ms} bytes={len(mp3_bytes)}")
            except asyncio.CancelledError:
                return
            except Exception as exc:
                logger.warning(f"[TTS] Lỗi task TTS cho session={session_id} turn={turn_number}: {exc}")
                if my_gen == tts_generation and ws_alive:
                    await send_json_safe({
                        "type": "AI_AUDIO_META",
                        "turn_number": turn_number,
                        "tts_latency_ms": 0,
                        "has_audio": False,
                        "source": "FAILED",
                    })

        active_tts_task = asyncio.create_task(_runner())

    # Tải trạng thái phiên từ Redis / In-Memory (hoặc khôi phục chính xác từ CSDL)
    state = await fsm_mgr.load_session(session_id)
    if not state:
        async with AsyncSessionLocal() as db:
            detail = await InterviewService.get_session_detail(db, session_id)
            if detail:
                state = await InterviewService.get_or_create_session(
                    db=db,
                    fsm_manager=fsm_mgr,
                    application_id=detail.application_id,
                )

    if not state:
        await send_json_safe({
            "type": "ERROR",
            "message": "Không tìm thấy phiên phỏng vấn. Vui lòng khởi tạo trước khi kết nối WebSocket."
        })
        try:
            await websocket.close(code=4004, reason="Session not found")
        except Exception:
            pass
        return

    # Khóa nhẹ theo session khi kiểm tra/phát lời chào mở đầu (tránh React StrictMode hoặc 2 tab tạo trùng T1)
    is_new_session = state.fsm_state in (FSMState.INIT_SESSION, FSMState.GREETING_WARMUP) or state.turn_counter == 0
    if is_new_session and state.targeted_questions:
        locked_init = await fsm_mgr.acquire_lock(session_id)
        try:
            # Đọc lại sau khi lấy khóa phòng trường hợp socket khác vừa tạo T1 xong
            refreshed = await fsm_mgr.load_session(session_id)
            if refreshed:
                state = refreshed

            if state.fsm_state in (FSMState.INIT_SESSION, FSMState.GREETING_WARMUP) or state.turn_counter == 0:
                first_q = state.targeted_questions[0]["question_text"]
                greeting_text = (
                    f"Chào {state.candidate_name}! Mình là Trợ lý AI phỏng vấn kỹ thuật của SmartHire cho vị trí {state.job_title}. "
                    f"Hôm nay chúng ta sẽ trao đổi về kinh nghiệm thực tế của bạn. Hãy giữ tâm lý thoải mái nhé. "
                    f"Câu hỏi đầu tiên dành cho bạn: {first_q}"
                )
                state.last_ai_spoken_text = greeting_text
                state.fsm_state = FSMState.ASK_CORE_QUESTION
                state.turn_counter = 1
                await fsm_mgr.save_session(state)

                # Lưu AI Turn vào CSDL trước (không chờ TTS) để đảm bảo reconnect thấy ngay T1
                async with AsyncSessionLocal() as db:
                    await InterviewService.persist_turn(
                        db=db,
                        session_id=session_id,
                        turn_number=state.turn_counter,
                        question_idx=0,
                        is_follow_up=False,
                        fsm_state=state.fsm_state.value,
                        speaker="AI",
                        message_text=greeting_text,
                        tts_latency_ms=0,
                    )

                # 1) Bắn text câu hỏi NGAY LẬP TỨC (0ms chờ TTS)
                sent_ok = await send_json_safe({
                    "type": "AI_INTERVIEWER_TURN",
                    "turn_number": state.turn_counter,
                    "fsm_state": state.fsm_state.value,
                    "question_index": 0,
                    "total_questions": len(state.targeted_questions),
                    "is_follow_up": False,
                    "ai_text": greeting_text,
                    "latencies_ms": {"stt": 0, "llm": 0, "tts": 0, "total": 0},
                    "has_audio_pending": True,
                    "is_interview_finished": False,
                })
                # 2) Tạo & phát audio bất đồng bộ
                if sent_ok:
                    dispatch_tts_async(greeting_text, state.tts_voice, state.turn_counter)
            else:
                # Socket khác đã khởi tạo T1 ngay trước đó -> đồng bộ & đọc ngay nếu chưa có lượt ứng viên
                has_candidate_turn = False
                async with AsyncSessionLocal() as db:
                    detail = await InterviewService.get_session_detail(db, session_id)
                    if detail and detail.turns:
                        has_candidate_turn = any(t.speaker == "CANDIDATE" for t in detail.turns)
                await send_json_safe({
                    "type": "SESSION_SYNC",
                    "turn_number": state.turn_counter,
                    "fsm_state": state.fsm_state.value,
                    "question_index": min(state.current_q_idx, max(0, len(state.targeted_questions) - 1)),
                    "total_questions": len(state.targeted_questions),
                    "is_follow_up": state.follow_up_count > 0,
                    "ai_text": state.last_ai_spoken_text,
                    "is_interview_finished": state.fsm_state == FSMState.WRAP_UP_CLOSING,
                    "has_audio_pending": bool(state.last_ai_spoken_text and not has_candidate_turn),
                })
                if state.last_ai_spoken_text and not has_candidate_turn:
                    dispatch_tts_async(state.last_ai_spoken_text, state.tts_voice, state.turn_counter)
        finally:
            if locked_init:
                await fsm_mgr.release_lock(session_id)
    elif state.last_ai_spoken_text:
        # Phiên đang diễn ra / kết nối lại: gửi ngay SESSION_SYNC để UI không bị treo ở "Đang khởi tạo..."
        has_candidate_turn = False
        async with AsyncSessionLocal() as db:
            detail = await InterviewService.get_session_detail(db, session_id)
            if detail and detail.turns:
                has_candidate_turn = any(t.speaker == "CANDIDATE" for t in detail.turns)
        should_replay_opening = (
            not has_candidate_turn
            and state.fsm_state != FSMState.WRAP_UP_CLOSING
            and state.current_q_idx == 0
        )
        sent_sync = await send_json_safe({
            "type": "SESSION_SYNC",
            "turn_number": state.turn_counter,
            "fsm_state": state.fsm_state.value,
            "question_index": min(state.current_q_idx, max(0, len(state.targeted_questions) - 1)),
            "total_questions": len(state.targeted_questions),
            "is_follow_up": state.follow_up_count > 0,
            "ai_text": state.last_ai_spoken_text,
            "is_interview_finished": state.fsm_state == FSMState.WRAP_UP_CLOSING,
            "has_audio_pending": should_replay_opening,
        })
        if sent_sync and should_replay_opening:
            dispatch_tts_async(state.last_ai_spoken_text, state.tts_voice, state.turn_counter)

    try:
        while ws_alive:
            # Nhận tin nhắn (JSON Text hoặc Binary Audio Bytes)
            message = await websocket.receive()
            if message.get("type") == "websocket.disconnect":
                logger.info(f"[WebSocket] Client ngắt kết nối bình thường session: {session_id}")
                break

            if "bytes" in message and message["bytes"]:
                audio_bytes = message["bytes"]
                # Nếu user bắt đầu gửi câu trả lời mới -> hủy TTS cũ nếu còn chạy
                cancel_active_tts()

                # 1. Khóa phiên chống Race Condition
                locked = await fsm_mgr.acquire_lock(session_id)
                if not locked:
                    await send_json_safe({
                        "type": "PIPELINE_STATUS",
                        "stage": "BUSY_SKIPPED",
                        "message": "Hệ thống đang xử lý câu trả lời trước đó của bạn."
                    })
                    continue

                try:
                    # 2. Stage: TRANSCRIBING
                    await send_json_safe({
                        "type": "PIPELINE_STATUS",
                        "stage": "TRANSCRIBING"
                    })

                    context_hint = ""
                    if 0 <= state.current_q_idx < len(state.targeted_questions):
                        q_obj = state.targeted_questions[state.current_q_idx]
                        kps_list = q_obj.get("expected_key_points") or []
                        if not kps_list and q_obj.get("expected_criteria"):
                            kps_list = [str(q_obj["expected_criteria"])]
                        kps = ", ".join(kps_list)
                        context_hint = f"{q_obj.get('question_text', '')}. Thuật ngữ: {kps}"

                    transcript, stt_ms = await speech_pipe.transcribe_audio_bytes(
                        audio_bytes,
                        mime_ext="wav",
                        context_hint=context_hint,
                    )
                    logger.info(f"[STT] Transcript ({stt_ms}ms): {transcript}")

                    # Lọc âm thanh rỗng / nhiễu, nhưng vẫn cho qua các câu ngắn có nghĩa rõ ràng ("không biết", "nhắc lại"...)
                    clean_words = transcript.strip().lower().split()
                    valid_short_phrases = ("không", "chưa", "bỏ qua", "nhắc", "lại", "xin lỗi")
                    has_valid_intent = any(p in transcript.lower() for p in valid_short_phrases)

                    if not clean_words or (len(clean_words) < 2 and not has_valid_intent):
                        reminder_text = "Tín hiệu âm thanh hơi nhỏ hoặc chưa rõ ý. Bạn vui lòng trả lời lại câu hỏi vừa rồi nhé."
                        sent_ok = await send_json_safe({
                            "type": "AI_INTERVIEWER_TURN",
                            "turn_number": state.turn_counter,
                            "fsm_state": state.fsm_state.value,
                            "question_index": state.current_q_idx,
                            "total_questions": len(state.targeted_questions),
                            "is_follow_up": state.follow_up_count > 0,
                            "ai_text": reminder_text,
                            "latencies_ms": {"stt": stt_ms, "llm": 0, "tts": 0, "total": stt_ms},
                            "has_audio_pending": True,
                            "is_interview_finished": False,
                        })
                        if sent_ok:
                            dispatch_tts_async(reminder_text, state.tts_voice, state.turn_counter)
                        continue

                    # Bắn kết quả Transcript hợp lệ về UI
                    await send_json_safe({
                        "type": "USER_TRANSCRIPT_FINAL",
                        "text": transcript,
                        "stt_latency_ms": stt_ms,
                    })

                    # 3. Stage: EVALUATING_SOCRATIC_FSM
                    await send_json_safe({
                        "type": "PIPELINE_STATUS",
                        "stage": "EVALUATING_SOCRATIC_FSM"
                    })

                    eval_res, llm_ms = await fsm_mgr.evaluate_turn(state, transcript)
                    logger.info(f"[FSM] Eval ({llm_ms}ms): quality={eval_res.answer_quality}, strategy={eval_res.probe_strategy}")

                    # Tăng biến đếm lượt
                    state.turn_counter += 1
                    user_turn_num = state.turn_counter

                    # Lưu Candidate Turn vào CSDL
                    async with AsyncSessionLocal() as db:
                        await InterviewService.persist_turn(
                            db=db,
                            session_id=session_id,
                            turn_number=user_turn_num,
                            question_idx=state.current_q_idx,
                            is_follow_up=state.follow_up_count > 0,
                            fsm_state=state.fsm_state.value,
                            speaker="CANDIDATE",
                            message_text=transcript,
                            answer_quality=eval_res.answer_quality,
                            probe_strategy_used=eval_res.probe_strategy,
                            rubric_score_10=eval_res.rubric_score_10,
                            matched_key_points=eval_res.matched_key_points,
                            missing_key_points=eval_res.missing_key_points,
                            internal_evaluator_note=eval_res.internal_evaluator_note,
                            stt_latency_ms=stt_ms,
                            llm_latency_ms=llm_ms,
                        )

                    # 4. Thực thi Chuyển trạng thái FSM Tất định
                    state = fsm_mgr.apply_state_transition(state, eval_res, candidate_text=transcript)
                    spoken_reply = eval_res.spoken_response_to_candidate
                    state.turn_counter += 1
                    ai_turn_num = state.turn_counter
                    is_finished = state.fsm_state == FSMState.WRAP_UP_CLOSING
                    await fsm_mgr.save_session(state)

                    total_turn_ms = stt_ms + llm_ms

                    # Lưu AI Turn vào CSDL trước khi gửi
                    async with AsyncSessionLocal() as db:
                        await InterviewService.persist_turn(
                            db=db,
                            session_id=session_id,
                            turn_number=ai_turn_num,
                            question_idx=min(state.current_q_idx, max(0, len(state.targeted_questions) - 1)),
                            is_follow_up=state.follow_up_count > 0,
                            fsm_state=state.fsm_state.value,
                            speaker="AI",
                            message_text=spoken_reply,
                            tts_latency_ms=0,
                        )
                        if is_finished:
                            await InterviewService.complete_session(db, session_id)

                    # 5. Bắn Frame AI Response NGAY LẬP TỨC (không chờ TTS) rồi phát audio bất đồng bộ
                    sent_ok = await send_json_safe({
                        "type": "AI_INTERVIEWER_TURN",
                        "turn_number": ai_turn_num,
                        "fsm_state": state.fsm_state.value,
                        "question_index": min(state.current_q_idx, max(0, len(state.targeted_questions) - 1)),
                        "total_questions": len(state.targeted_questions),
                        "is_follow_up": state.follow_up_count > 0,
                        "evaluation_badge": {
                            "answer_quality": eval_res.answer_quality,
                            "probe_strategy": eval_res.probe_strategy,
                            "rubric_score_10": eval_res.rubric_score_10,
                        },
                        "ai_text": spoken_reply,
                        "latencies_ms": {
                            "stt": stt_ms,
                            "llm": llm_ms,
                            "tts": 0,
                            "total": total_turn_ms,
                        },
                        "has_audio_pending": True,
                        "is_interview_finished": is_finished,
                    })
                    if sent_ok:
                        dispatch_tts_async(spoken_reply, state.tts_voice, ai_turn_num)

                finally:
                    await fsm_mgr.release_lock(session_id)

            elif "text" in message and message["text"]:
                raw_text = message["text"]
                try:
                    payload = json.loads(raw_text)
                    msg_type = payload.get("type")

                    if msg_type == "PING":
                        await send_json_safe({"type": "PONG", "timestamp": payload.get("timestamp")})

                    elif msg_type == "USER_BARGE_IN":
                        logger.info(f"[WebSocket] Nhận sự kiện Barge-in từ ứng viên trong session {session_id}")
                        cancel_active_tts()

                    elif msg_type == "REPLAY_LAST_AI":
                        if state.last_ai_spoken_text:
                            dispatch_tts_async(state.last_ai_spoken_text, state.tts_voice, state.turn_counter)

                    elif msg_type == "PROCTORING_VIOLATION":
                        logger.warning(
                            f"[WebSocket] Giám sát phát hiện vi phạm ({payload.get('event_code')}) trong session {session_id}"
                        )
                        async with AsyncSessionLocal() as db:
                            ack = await InterviewService.record_proctoring_violation(
                                db=db,
                                session_id=session_id,
                                payload=payload,
                                default_q_idx=state.current_q_idx,
                            )
                        if ack.get("event"):
                            state.proctoring_events.append({
                                k: v for k, v in ack["event"].items() if k != "evidence_image"
                            })
                            await fsm_mgr.save_session(state)
                            await send_json_safe({
                                "type": "PROCTORING_ACK",
                                "event_code": ack["event"]["event_code"],
                                "label": ack["event"]["label"],
                                "severity": ack["event"]["severity"],
                                "risk_score": ack["risk_score"],
                                "integrity_status": ack["integrity_status"],
                                "total_violations": ack["total_violations"],
                            })
                except Exception as e:
                    logger.warning(f"[WebSocket] Không thể phân tích JSON text: {e}")

    except WebSocketDisconnect:
        logger.info(f"[WebSocket] Ngắt kết nối phòng phỏng vấn: {session_id}")
    except Exception as e:
        logger.error(f"[WebSocket] Lỗi bất ngờ: {e}", exc_info=True)
    finally:
        ws_alive = False
        cancel_active_tts()
