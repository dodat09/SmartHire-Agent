import uuid
import asyncio
import logging
from datetime import datetime
from typing import Optional, Dict, Any, List
from sqlalchemy import select, update
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.database import AsyncSessionLocal
from backend.app.models.application import Application
from backend.app.models.interview import InterviewSession, InterviewTurn
from backend.app.schemas.interview import (
    FSMState,
    InterviewSessionState,
    InterviewSessionDetailResponse,
    InterviewTurnDTO,
)
from backend.app.modules.ai_interviewer.fsm_socratic_engine import SocraticFSMManager
from backend.app.modules.ai_interviewer.post_interview_evaluator import synthesize_post_interview_report
from backend.app.modules.ai_interviewer.proctoring_service import (
    normalize_proctoring_event,
    append_and_score_proctoring_events,
)

logger = logging.getLogger(__name__)

DEFAULT_BACKEND_QUESTIONS = [
    {
        "question_id": "Q1",
        "category": "Architecture",
        "question_text": "Trong dự án trước, bạn đã thiết kế kiến trúc xử lý bất đồng bộ (Async/Await hoặc Message Queue) như thế nào để đảm bảo hệ thống phản hồi nhanh?",
        "intent": "Đánh giá hiểu biết về Asynchronous Programming và kiến trúc hướng sự kiện",
        "expected_key_points": ["Async IO / Non-blocking", "Message Queue / Celery / Redis", "Xử lý lỗi & Timeout"],
    },
    {
        "question_id": "Q2",
        "category": "Database",
        "question_text": "Khi truy vấn cơ sở dữ liệu bị chậm dưới tải cao, các bước thực tế bạn thường làm để phân tích và tối ưu hóa hiệu năng (Index, Execution Plan) là gì?",
        "intent": "Đánh giá kỹ năng tối ưu hóa CSDL quan hệ PostgreSQL",
        "expected_key_points": ["EXPLAIN ANALYZE", "B-Tree / Composite Index", "Connection Pool & Query Tuning"],
    },
    {
        "question_id": "Q3",
        "category": "SystemDesign",
        "question_text": "Bạn đã áp dụng chiến lược Caching (ví dụ Redis) ra sao và xử lý bài toán Cache Invalidation để tránh người dùng nhìn thấy dữ liệu cũ?",
        "intent": "Kiểm tra kinh nghiệm thực chiến về Caching và tính nhất quán dữ liệu",
        "expected_key_points": ["Cache-Aside Pattern", "TTL & Invalidation Event", "Cache Stampede / Penetration"],
    },
    {
        "question_id": "Q4",
        "category": "Reliability",
        "question_text": "Hãy chia sẻ một sự cố kỹ thuật nghiêm trọng (Bug / Bottleneck / Deadlock) bạn từng gặp trong quá trình làm việc và cách bạn đã khắc phục nó?",
        "intent": "Đánh giá tư duy xử lý sự cố thực chiến và giải quyết vấn đề",
        "expected_key_points": ["Nguyên nhân gốc (Root Cause)", "Giải pháp kỹ thuật", "Bài học rút ra"],
    },
]

class InterviewService:
    @staticmethod
    async def get_or_create_session(
        db: AsyncSession,
        fsm_manager: SocraticFSMManager,
        application_id: str,
        current_user_id: Optional[str] = None
    ) -> InterviewSessionState:
        """
        Khởi tạo hoặc tải lại phiên phỏng vấn từ CSDL và Redis:
        - Kiểm tra quyền truy cập của ứng viên
        - Nạp 4 câu hỏi targeted_questions từ Module 2
        - Khởi tạo FSM Checkpoint trong Redis / In-Memory
        """
        app_uuid = uuid.UUID(application_id) if isinstance(application_id, str) else application_id

        # 1. Tìm Application
        stmt = (
            select(Application)
            .where(Application.id == app_uuid)
            .options(selectinload(Application.job), selectinload(Application.candidate))
        )
        res = await db.execute(stmt)
        application = res.scalar_one_or_none()

        if not application:
            raise ValueError(f"Không tìm thấy đơn ứng tuyển với ID: {application_id}")

        # Kiểm tra bảo mật nếu có current_user_id
        if current_user_id and str(application.candidate_id) != str(current_user_id):
            raise PermissionError("Bạn không có quyền truy cập vào phiên phỏng vấn của đơn ứng tuyển này.")

        # 2. Tìm InterviewSession đã có (kèm turns để khôi phục đúng trạng thái khi mất Redis / reload)
        stmt_sess = (
            select(InterviewSession)
            .where(InterviewSession.application_id == app_uuid)
            .options(selectinload(InterviewSession.turns))
        )
        res_sess = await db.execute(stmt_sess)
        db_session = res_sess.scalar_one_or_none()

        candidate_name = application.candidate.full_name if application.candidate else "Ứng viên"
        job_title = application.job.title if application.job else "Kỹ sư CNTT"

        # Lấy 4 câu hỏi từ Module 2 (ưu tiên snapshot đã lưu trong DB phiên)
        questions = (
            (db_session.targeted_questions_snapshot if db_session and db_session.targeted_questions_snapshot else None)
            or application.targeted_questions
            or []
        )
        if not questions or len(questions) < 2:
            questions = DEFAULT_BACKEND_QUESTIONS

        if not db_session:
            # Tạo mới InterviewSession
            db_session = InterviewSession(
                application_id=app_uuid,
                candidate_id=application.candidate_id,
                job_id=application.job_id,
                status="IN_PROGRESS",
                current_fsm_state="GREETING_WARMUP",
                total_core_questions=len(questions),
                targeted_questions_snapshot=questions,
                started_at=datetime.utcnow(),
            )
            db.add(db_session)
            await db.commit()
            await db.refresh(db_session)
            existing_turns: List[InterviewTurn] = []

            # Cập nhật Application status sang INTERVIEW_INVITED
            application.status = "INTERVIEW_INVITED"
            await db.commit()
        else:
            existing_turns = list(db_session.turns or [])
            if not db_session.targeted_questions_snapshot:
                db_session.targeted_questions_snapshot = questions
                await db.commit()

        session_id_str = str(db_session.id)

        # 3. Nạp hoặc khôi phục Session State từ DB (tránh reset về GREETING_WARMUP khi Redis tắt / uvicorn reload)
        state = await fsm_manager.load_session(session_id_str)
        if not state:
            max_turn_num = max((t.turn_number for t in existing_turns), default=0)
            last_ai_text = ""
            for t in reversed(existing_turns):
                if t.speaker == "AI" and t.message_text:
                    last_ai_text = t.message_text
                    break

            restored_fsm = FSMState.GREETING_WARMUP
            if db_session.current_fsm_state in FSMState._value2member_map_:
                restored_fsm = FSMState(db_session.current_fsm_state)
            if db_session.status == "COMPLETED":
                restored_fsm = FSMState.WRAP_UP_CLOSING
            elif existing_turns and restored_fsm in (FSMState.INIT_SESSION, FSMState.GREETING_WARMUP):
                restored_fsm = FSMState.ASK_CORE_QUESTION

            safe_q_idx = min(max(0, db_session.current_question_idx), max(0, len(questions) - 1))
            # Nếu phiên đã có câu hỏi hiện tại và chưa sang lượt mới, nạp lịch sử ngắn để đánh giá liền mạch
            current_q_dialogue = [
                {"speaker": t.speaker, "text": t.message_text}
                for t in existing_turns
                if t.question_idx == safe_q_idx
            ][-4:]

            state = InterviewSessionState(
                session_id=session_id_str,
                application_id=str(application.id),
                candidate_id=str(application.candidate_id),
                candidate_name=candidate_name,
                job_id=str(application.job_id),
                job_title=job_title,
                tts_voice=db_session.tts_voice_name,
                targeted_questions=questions,
                current_q_idx=safe_q_idx,
                follow_up_count=db_session.current_follow_up_count,
                turn_counter=max_turn_num,
                fsm_state=restored_fsm,
                last_ai_spoken_text=last_ai_text,
                current_q_dialogue=current_q_dialogue,
            )
            await fsm_manager.save_session(state)

        return state

    @staticmethod
    async def persist_turn(
        db: AsyncSession,
        session_id: str,
        turn_number: int,
        question_idx: int,
        is_follow_up: bool,
        fsm_state: str,
        speaker: str,
        message_text: str,
        audio_duration_sec: Optional[float] = None,
        answer_quality: Optional[str] = None,
        probe_strategy_used: Optional[str] = None,
        rubric_score_10: Optional[float] = None,
        matched_key_points: Optional[List[str]] = None,
        missing_key_points: Optional[List[str]] = None,
        internal_evaluator_note: Optional[str] = None,
        stt_latency_ms: Optional[int] = None,
        llm_latency_ms: Optional[int] = None,
        tts_latency_ms: Optional[int] = None,
    ) -> None:
        """Lưu một lượt tương tác (AI hoặc Candidate) xuống PostgreSQL."""
        sess_uuid = uuid.UUID(session_id)
        turn = InterviewTurn(
            session_id=sess_uuid,
            turn_number=turn_number,
            question_idx=question_idx,
            is_follow_up=is_follow_up,
            fsm_state=fsm_state,
            speaker=speaker,
            message_text=message_text,
            audio_duration_sec=audio_duration_sec,
            answer_quality=answer_quality,
            probe_strategy_used=probe_strategy_used,
            rubric_score_10=rubric_score_10,
            matched_key_points=matched_key_points or [],
            missing_key_points=missing_key_points or [],
            internal_evaluator_note=internal_evaluator_note,
            stt_latency_ms=stt_latency_ms,
            llm_latency_ms=llm_latency_ms,
            tts_latency_ms=tts_latency_ms,
        )
        db.add(turn)

        # Cập nhật trạng thái tổng quan trong interview_sessions
        stmt = (
            update(InterviewSession)
            .where(InterviewSession.id == sess_uuid)
            .values(
                current_fsm_state=fsm_state,
                current_question_idx=question_idx,
                updated_at=datetime.utcnow()
            )
        )
        await db.execute(stmt)
        await db.commit()

    @staticmethod
    async def generate_and_save_report(db: AsyncSession, session_id: str) -> Optional[Dict[str, Any]]:
        """Tổng hợp toàn bộ câu trả lời trong phiên phỏng vấn và lưu Báo cáo đánh giá cho HR."""
        sess_uuid = uuid.UUID(session_id)
        stmt = (
            select(InterviewSession)
            .where(InterviewSession.id == sess_uuid)
            .options(
                selectinload(InterviewSession.candidate),
                selectinload(InterviewSession.job),
                selectinload(InterviewSession.application),
                selectinload(InterviewSession.turns),
            )
        )
        session = (await db.execute(stmt)).scalar_one_or_none()
        if not session:
            return None

        questions = (
            session.targeted_questions_snapshot
            or (session.application.targeted_questions if session.application else None)
            or DEFAULT_BACKEND_QUESTIONS
        )
        candidate_name = session.candidate.full_name if session.candidate else "Ứng viên"
        job_title = session.job.title if session.job else "Kỹ sư CNTT"
        xai_score = session.application.xai_total_score if session.application else None

        report = await synthesize_post_interview_report(
            candidate_name=candidate_name,
            job_title=job_title,
            turns=list(session.turns),
            questions=list(questions),
            xai_total_score=xai_score,
        )

        session.evaluation_report = report
        session.overall_score_10 = report.get("overall_score_10", 0.0)
        session.recommendation = report.get("recommendation", "CONSIDER")
        session.report_status = "READY"
        session.updated_at = datetime.utcnow()
        await db.commit()
        logger.info(
            f"[InterviewService] Đã tổng hợp báo cáo phiên {session_id}: "
            f"score={session.overall_score_10}, rec={session.recommendation}"
        )
        return report

    @staticmethod
    def trigger_report_generation_background(session_id: str) -> None:
        """Chạy tổng hợp báo cáo ở nền để không làm trễ phản hồi kết thúc WebSocket."""
        async def _runner():
            try:
                async with AsyncSessionLocal() as bg_db:
                    await InterviewService.generate_and_save_report(bg_db, session_id)
            except Exception as exc:
                logger.error(f"[InterviewService] Lỗi sinh báo cáo nền cho {session_id}: {exc}", exc_info=True)

        try:
            asyncio.create_task(_runner())
        except RuntimeError:
            logger.warning(f"[InterviewService] Không thể tạo background task cho {session_id}")

    @staticmethod
    async def complete_session(db: AsyncSession, session_id: str, generate_sync: bool = False) -> None:
        """Đóng phiên phỏng vấn, cập nhật trạng thái đơn ứng tuyển và kích hoạt tổng hợp báo cáo."""
        sess_uuid = uuid.UUID(session_id)
        stmt = (
            update(InterviewSession)
            .where(InterviewSession.id == sess_uuid)
            .values(
                status="COMPLETED",
                current_fsm_state=FSMState.WRAP_UP_CLOSING.value,
                report_status="GENERATING",
                completed_at=datetime.utcnow(),
                updated_at=datetime.utcnow(),
            )
            .returning(InterviewSession.application_id)
        )
        res = await db.execute(stmt)
        app_id = res.scalar_one_or_none()

        if app_id:
            # Chuyển trạng thái đơn ứng tuyển sang INTERVIEW_COMPLETED
            stmt_app = (
                update(Application)
                .where(Application.id == app_id)
                .values(status="INTERVIEW_COMPLETED")
            )
            await db.execute(stmt_app)

        await db.commit()
        logger.info(f"[InterviewService] Phiên phỏng vấn {session_id} đã hoàn tất.")

        if generate_sync:
            await InterviewService.generate_and_save_report(db, session_id)
        else:
            InterviewService.trigger_report_generation_background(session_id)

    @staticmethod
    async def get_session_detail(db: AsyncSession, session_id: str) -> Optional[InterviewSessionDetailResponse]:
        """Lấy toàn bộ thông tin chi tiết phiên phỏng vấn và danh sách transcript."""
        sess_uuid = uuid.UUID(session_id)
        stmt = (
            select(InterviewSession)
            .where(InterviewSession.id == sess_uuid)
            .options(
                selectinload(InterviewSession.candidate),
                selectinload(InterviewSession.job),
                selectinload(InterviewSession.turns),
            )
        )
        res = await db.execute(stmt)
        session = res.scalar_one_or_none()
        if not session:
            return None

        turns_dto = [
            InterviewTurnDTO(
                turn_number=t.turn_number,
                question_idx=t.question_idx,
                is_follow_up=t.is_follow_up,
                fsm_state=t.fsm_state,
                speaker=t.speaker,
                message_text=t.message_text,
                answer_quality=t.answer_quality,
                probe_strategy_used=t.probe_strategy_used,
                rubric_score_10=t.rubric_score_10,
                matched_key_points=t.matched_key_points or [],
                missing_key_points=t.missing_key_points or [],
                internal_evaluator_note=t.internal_evaluator_note,
                stt_latency_ms=t.stt_latency_ms,
                llm_latency_ms=t.llm_latency_ms,
                tts_latency_ms=t.tts_latency_ms,
                created_at=t.created_at,
            )
            for t in session.turns
        ]

        return InterviewSessionDetailResponse(
            id=str(session.id),
            application_id=str(session.application_id),
            candidate_id=str(session.candidate_id),
            job_id=str(session.job_id),
            status=session.status,
            current_fsm_state=session.current_fsm_state,
            current_question_idx=session.current_question_idx,
            total_core_questions=session.total_core_questions,
            tts_voice_name=session.tts_voice_name,
            max_duration_seconds=session.max_duration_seconds,
            elapsed_seconds=session.elapsed_seconds,
            avg_stt_latency_ms=session.avg_stt_latency_ms,
            avg_llm_latency_ms=session.avg_llm_latency_ms,
            avg_tts_latency_ms=session.avg_tts_latency_ms,
            avg_total_turn_latency_ms=session.avg_total_turn_latency_ms,
            started_at=session.started_at,
            completed_at=session.completed_at,
            candidate_name=session.candidate.full_name if session.candidate else None,
            job_title=session.job.title if session.job else None,
            overall_score_10=session.overall_score_10,
            recommendation=session.recommendation,
            report_status=session.report_status,
            evaluation_report=session.evaluation_report,
            turns=turns_dto,
        )

    @staticmethod
    async def record_proctoring_violation(
        db: AsyncSession,
        session_id: str,
        payload: Dict[str, Any],
        default_q_idx: int = 0,
    ) -> Dict[str, Any]:
        """Ghi nhận sự kiện giám sát gian lận (kèm ảnh bằng chứng nếu có) và cập nhật Risk Score."""
        sess_uuid = uuid.UUID(session_id)
        sess = await db.scalar(select(InterviewSession).where(InterviewSession.id == sess_uuid))
        if not sess:
            return {"risk_score": 0, "integrity_status": "CLEAN", "total_violations": 0, "event": None}

        new_event = normalize_proctoring_event(payload, default_q_idx=default_q_idx)
        updated_events, risk_score, integrity_status = append_and_score_proctoring_events(
            list(sess.proctoring_events or []),
            new_event,
        )
        sess.proctoring_events = updated_events
        sess.proctoring_risk_score = risk_score
        sess.integrity_status = integrity_status
        sess.updated_at = datetime.utcnow()
        await db.commit()

        return {
            "event": new_event,
            "risk_score": risk_score,
            "integrity_status": integrity_status,
            "total_violations": len(updated_events),
        }
