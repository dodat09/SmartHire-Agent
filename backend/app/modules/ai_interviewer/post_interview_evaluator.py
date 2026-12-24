import json
import logging
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

try:
    from google import genai as google_genai
    from google.genai import types as google_genai_types
except ImportError:
    google_genai = None
    google_genai_types = None

from backend.app.core.config import settings
from backend.app.schemas.interview import PostInterviewReportSchema

logger = logging.getLogger(__name__)

POST_INTERVIEW_SYSTEM_PROMPT = """
Bạn là Giám đốc Tuyển dụng Kỹ thuật (Head of Engineering / Principal Tech Lead).
Nhiệm vụ của bạn là đọc toàn bộ biên bản phỏng vấn AI vừa kết thúc của ứng viên để viết Báo cáo Tóm tắt & Đánh giá Tổng hợp cho Nhà tuyển dụng (HR) ra quyết định nhanh và chính xác.

QUY TẮC ĐÁNH GIÁ:
1. Chỉ dựa trên bằng chứng thực tế trong câu trả lời của ứng viên (`question_breakdown`), tuyệt đối không suy diễn thông tin không có trong biên bản.
2. Phân tích rõ: điểm mạnh thực chất, lỗ hổng kỹ thuật phát hiện được khi AI hỏi xoáy (follow-up), và đối chiếu mức độ khớp giữa điểm CV (XAI Score) với thực lực trả lời phỏng vấn.
3. Quy chuẩn khuyến nghị (`recommendation`) bám sát điểm tổng hợp thang 10 (`overall_score_10`):
   - >= 8.2: `STRONG_HIRE` (Xuất sắc, nên ưu tiên mời phỏng vấn chốt/offer ngay)
   - 6.5 - 8.1: `PROCEED_HR_INTERVIEW` (Đạt yêu cầu chuyên môn, nên mời HR/Tech Lead phỏng vấn trực tiếp)
   - 4.5 - 6.4: `CONSIDER` (Có tiềm năng hoặc còn thiếu ý thực chiến, cân nhắc nếu thiếu nguồn)
   - < 4.5: `REJECT` (Chưa đáp ứng yêu cầu kỹ thuật tối thiểu của vị trí)
4. Văn phong chuyên nghiệp, súc tích, tiếng Việt rõ ràng để HR đọc trong 15 giây.
"""


def _get_attr(obj: Any, name: str, default: Any = None) -> Any:
    if isinstance(obj, dict):
        return obj.get(name, default)
    return getattr(obj, name, default)


def build_question_breakdown_and_score(
    turns: List[Any],
    questions: List[Dict[str, Any]],
) -> Tuple[List[Dict[str, Any]], float]:
    """
    Nhóm toàn bộ các lượt hỏi-đáp theo `question_idx` (gộp câu hỏi chính + follow-up),
    loại trừ lượt xin nhắc lại câu hỏi (`CLARIFICATION_REQUEST`) khỏi phép tính điểm.
    """
    grouped: Dict[int, List[Any]] = {}
    for t in turns:
        q_idx = int(_get_attr(t, "question_idx", 0) or 0)
        grouped.setdefault(q_idx, []).append(t)

    breakdown: List[Dict[str, Any]] = []
    scored_values: List[float] = []

    max_q_count = max(len(questions), (max(grouped.keys()) + 1) if grouped else 0)
    for idx in range(max_q_count):
        q_meta = questions[idx] if idx < len(questions) else {}
        q_turns = sorted(grouped.get(idx, []), key=lambda x: int(_get_attr(x, "turn_number", 0) or 0))
        if not q_turns and idx >= len(questions):
            continue

        dialogue: List[Dict[str, Any]] = []
        matched_set: List[str] = []
        last_missing: List[str] = []
        notes: List[str] = []
        valid_scores: List[float] = []
        final_quality: Optional[str] = None

        for t in q_turns:
            speaker = _get_attr(t, "speaker", "AI")
            msg = _get_attr(t, "message_text", "")
            quality = _get_attr(t, "answer_quality", None)
            score = _get_attr(t, "rubric_score_10", None)
            is_follow_up = bool(_get_attr(t, "is_follow_up", False))

            dialogue.append({
                "speaker": speaker,
                "text": msg,
                "is_follow_up": is_follow_up,
                "answer_quality": quality,
                "rubric_score_10": score,
            })

            if speaker == "CANDIDATE":
                # Không tính điểm 0 của lượt xin nhắc lại câu hỏi làm tụt điểm thực tế
                if quality != "CLARIFICATION_REQUEST" and score is not None:
                    valid_scores.append(float(score))
                    final_quality = quality

                for pt in (_get_attr(t, "matched_key_points", []) or []):
                    if pt and pt not in matched_set:
                        matched_set.append(pt)
                last_missing = list(_get_attr(t, "missing_key_points", []) or [])

                note = _get_attr(t, "internal_evaluator_note", None)
                if note:
                    notes.append(str(note))

        # Loại các ý đã trả lời được ở lượt trước khỏi missing_key_points cuối cùng
        final_missing = [pt for pt in last_missing if pt not in matched_set]

        # Điểm câu hỏi: ưu tiên lượt bổ sung cuối cùng (đã cộng dồn), hoặc max nếu lượt sau ngắn
        q_score: Optional[float] = None
        if valid_scores:
            q_score = round(max(valid_scores[-1], sum(valid_scores) / len(valid_scores)), 1)
            scored_values.append(q_score)

        breakdown.append({
            "question_index": idx,
            "question_id": q_meta.get("question_id", f"Q{idx + 1}"),
            "category": q_meta.get("category", "Technical"),
            "question_text": q_meta.get("question_text", f"Câu hỏi kỹ thuật #{idx + 1}"),
            "expected_key_points": q_meta.get("expected_key_points", []),
            "score_10": q_score,
            "final_quality": final_quality,
            "matched_key_points": matched_set,
            "missing_key_points": final_missing,
            "evaluator_notes": notes,
            "dialogue": dialogue,
        })

    overall_score = round(sum(scored_values) / len(scored_values), 1) if scored_values else 0.0
    return breakdown, overall_score


def _build_deterministic_report_fallback(
    candidate_name: str,
    job_title: str,
    overall_score_10: float,
    xai_total_score: Optional[float],
    breakdown: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Sinh báo cáo tất định khi LLM không khả dụng, đảm bảo HR luôn có kết quả xem ngay."""
    answered = [b for b in breakdown if b["score_10"] is not None]
    all_matched: List[str] = []
    all_missing: List[str] = []
    for b in answered:
        all_matched.extend(b.get("matched_key_points", []))
        all_missing.extend(b.get("missing_key_points", []))

    if overall_score_10 >= 8.2:
        rec = "STRONG_HIRE"
        rec_reason = f"Ứng viên đạt {overall_score_10}/10 điểm phỏng vấn AI, nắm chắc bản chất kỹ thuật và xử lý tốt câu hỏi xoáy."
    elif overall_score_10 >= 6.5:
        rec = "PROCEED_HR_INTERVIEW"
        rec_reason = f"Ứng viên đạt {overall_score_10}/10, đáp ứng phần lớn yêu cầu cốt lõi; phù hợp mời vào vòng phỏng vấn trực tiếp."
    elif overall_score_10 >= 4.5:
        rec = "CONSIDER"
        rec_reason = f"Ứng viên đạt {overall_score_10}/10, có nền tảng cơ bản nhưng còn thiếu chiều sâu thực chiến ở một số ý trọng tâm."
    else:
        rec = "REJECT"
        rec_reason = f"Ứng viên đạt {overall_score_10}/10, chưa đáp ứng được các tiêu chí kỹ thuật kỳ vọng cho vị trí {job_title}."

    cv_note = "Chưa có dữ liệu điểm sàng lọc CV để đối chiếu."
    if xai_total_score is not None:
        if xai_total_score >= 75 and overall_score_10 < 5.0:
            cv_note = f"Cảnh báo lệch hồ sơ: Điểm CV XAI cao ({xai_total_score:.0f}%) nhưng điểm trả lời thực tế thấp ({overall_score_10}/10). Cần kiểm tra kỹ khi trao đổi."
        else:
            cv_note = f"Tương đối tương đồng: Điểm sàng lọc CV đạt {xai_total_score:.0f}% và điểm phỏng vấn AI đạt {overall_score_10}/10."

    strengths = (
        [f"Trình bày đúng các điểm trọng tâm: {', '.join(all_matched[:5])}"]
        if all_matched
        else ["Ứng viên đã hoàn thành trao đổi với hệ thống phỏng vấn AI."]
    )
    weaknesses = (
        [f"Chưa đề cập hoặc còn thiếu chiều sâu ở: {', '.join(all_missing[:5])}"]
        if all_missing
        else ["Không ghi nhận lỗ hổng lớn trong phạm vi các câu hỏi đã trao đổi."]
    )

    base = max(1.0, min(10.0, overall_score_10))
    return {
        "executive_summary": (
            f"Ứng viên {candidate_name} đã hoàn thành {len(answered)}/{len(breakdown)} câu hỏi chuyên môn "
            f"cho vị trí {job_title} với điểm trung bình {overall_score_10}/10."
        ),
        "strengths": strengths,
        "weaknesses_and_risks": weaknesses,
        "star_scores": {
            "situation": round(min(10.0, base), 1),
            "task": round(min(10.0, base), 1),
            "action": round(max(1.0, base - 0.3), 1),
            "result": round(max(1.0, base - 0.5), 1),
            "technical_depth": round(base, 1),
            "communication": round(min(10.0, base + 0.4), 1),
        },
        "cv_interview_consistency": cv_note,
        "recommendation": rec,
        "recommendation_reason": rec_reason,
    }


async def synthesize_post_interview_report(
    candidate_name: str,
    job_title: str,
    turns: List[Any],
    questions: List[Dict[str, Any]],
    xai_total_score: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Tổng hợp điểm số, biên bản theo từng câu hỏi và gọi Gemini sinh báo cáo tóm tắt cho HR.
    """
    breakdown, overall_score_10 = build_question_breakdown_and_score(turns, questions)

    report_body: Optional[Dict[str, Any]] = None
    if settings.GEMINI_API_KEY and google_genai and any(b["score_10"] is not None for b in breakdown):
        try:
            client = google_genai.Client(api_key=settings.GEMINI_API_KEY)
            compact_qa = [
                {
                    "question": b["question_text"],
                    "score_10": b["score_10"],
                    "matched_key_points": b["matched_key_points"],
                    "missing_key_points": b["missing_key_points"],
                    "candidate_answers": [
                        d["text"] for d in b["dialogue"] if d["speaker"] == "CANDIDATE"
                    ],
                    "ai_notes": b["evaluator_notes"],
                }
                for b in breakdown
            ]
            prompt = (
                f"THÔNG TIN ỨNG VIÊN:\n"
                f"- Họ tên: {candidate_name}\n"
                f"- Vị trí ứng tuyển: {job_title}\n"
                f"- Điểm sàng lọc CV (XAI): {xai_total_score if xai_total_score is not None else 'Không có'}\n"
                f"- Điểm phỏng vấn AI tổng hợp (thang 10): {overall_score_10}\n\n"
                f"CHI TIẾT TỪNG CÂU HỎI & CÂU TRẢ LỜI:\n"
                f"{json.dumps(compact_qa, ensure_ascii=False)}"
            )
            response = await client.aio.models.generate_content(
                model=settings.GEMINI_MODEL or "gemini-2.5-flash",
                contents=prompt,
                config=google_genai_types.GenerateContentConfig(
                    system_instruction=POST_INTERVIEW_SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    response_schema=PostInterviewReportSchema,
                    temperature=0.15,
                    thinking_config=google_genai_types.ThinkingConfig(thinking_budget=0),
                ),
            )
            parsed = PostInterviewReportSchema.model_validate_json(response.text)
            report_body = parsed.model_dump()
        except Exception as exc:
            logger.warning(f"[PostInterviewEvaluator] Gemini tổng hợp báo cáo lỗi ({exc}), dùng fallback tất định.")

    if not report_body:
        report_body = _build_deterministic_report_fallback(
            candidate_name=candidate_name,
            job_title=job_title,
            overall_score_10=overall_score_10,
            xai_total_score=xai_total_score,
            breakdown=breakdown,
        )

    return {
        **report_body,
        "overall_score_10": overall_score_10,
        "question_breakdown": breakdown,
        "generated_at": datetime.utcnow().isoformat() + "Z",
    }
