from datetime import datetime
from typing import Any, Dict, List, Tuple

PROCTORING_EVENT_RULES: Dict[str, Dict[str, Any]] = {
    "TAB_SWITCH": {
        "label": "Chuyển tab trình duyệt",
        "severity": "MEDIUM",
        "base_points": 15,
        "long_duration_ms": 10000,
        "long_points": 25,
    },
    "WINDOW_BLUR": {
        "label": "Rời khỏi cửa sổ phỏng vấn (mở ứng dụng/màn hình khác)",
        "severity": "MEDIUM",
        "base_points": 12,
        "long_duration_ms": 10000,
        "long_points": 20,
    },
    "COPY_ATTEMPT": {
        "label": "Thao tác sao chép nội dung (Copy/Cut)",
        "severity": "LOW",
        "base_points": 10,
    },
    "FACE_MISSING": {
        "label": "Không thấy khuôn mặt trong khung hình / Che camera",
        "severity": "MEDIUM",
        "base_points": 12,
    },
    "GAZE_AVERTED": {
        "label": "Nhìn lệch khỏi màn hình kéo dài",
        "severity": "LOW",
        "base_points": 10,
    },
    "LOOKING_DOWN": {
        "label": "Cúi đầu nhìn xuống (nghi vấn đọc điện thoại/tài liệu)",
        "severity": "MEDIUM",
        "base_points": 12,
    },
    "MULTIPLE_FACES": {
        "label": "Phát hiện từ 2 khuôn mặt trở lên trong khung hình",
        "severity": "HIGH",
        "base_points": 25,
    },
    "LIP_VOICE_MISMATCH": {
        "label": "Micro thu giọng nói nhưng khẩu hình miệng không cử động",
        "severity": "HIGH",
        "base_points": 30,
    },
    "VIRTUAL_CAMERA_DETECTED": {
        "label": "Phát hiện thiết bị Camera ảo (Virtual Camera)",
        "severity": "HIGH",
        "base_points": 35,
    },
    "CAMERA_DISABLED": {
        "label": "Camera bị tắt hoặc bị ngắt giữa buổi phỏng vấn",
        "severity": "HIGH",
        "base_points": 30,
    },
}

MAX_STORED_EVENTS = 50
MAX_EVIDENCE_IMAGES = 12
MAX_EVIDENCE_CHAR_LEN = 120_000  # ~90KB base64


def normalize_proctoring_event(payload: Dict[str, Any], default_q_idx: int = 0) -> Dict[str, Any]:
    """Chuẩn hóa dữ liệu vi phạm từ Client gửi lên qua WebSocket."""
    event_code = str(payload.get("event_code") or "UNKNOWN_ANOMALY").upper().strip()
    rule = PROCTORING_EVENT_RULES.get(
        event_code,
        {"label": event_code, "severity": "LOW", "base_points": 10},
    )

    duration_ms = int(payload.get("duration_ms") or 0)
    points = int(rule["base_points"])
    if "long_duration_ms" in rule and duration_ms >= int(rule["long_duration_ms"]):
        points = int(rule["long_points"])

    raw_evidence = payload.get("evidence_image")
    safe_evidence = None
    if (
        isinstance(raw_evidence, str)
        and len(raw_evidence) <= MAX_EVIDENCE_CHAR_LEN
        and (raw_evidence.startswith("data:image/jpeg;base64,") or raw_evidence.startswith("data:image/png;base64,"))
    ):
        safe_evidence = raw_evidence

    return {
        "event_code": event_code,
        "label": rule["label"],
        "severity": rule["severity"],
        "points": points,
        "duration_ms": duration_ms,
        "question_idx": int(payload.get("question_idx", default_q_idx) or 0),
        "detail": str(payload.get("detail") or rule["label"])[:400],
        "timestamp": str(payload.get("timestamp") or (datetime.utcnow().isoformat() + "Z")),
        "evidence_image": safe_evidence,
    }


def append_and_score_proctoring_events(
    existing_events: List[Dict[str, Any]],
    new_event: Dict[str, Any],
) -> Tuple[List[Dict[str, Any]], int, str]:
    """Thêm sự kiện mới vào lịch sử, giới hạn dung lượng ảnh bằng chứng và tính lại Risk Score."""
    updated = list(existing_events or [])

    # Giới hạn tổng số ảnh bằng chứng để không làm phình kích thước bản ghi JSONB
    if new_event.get("evidence_image"):
        existing_img_count = sum(1 for e in updated if e.get("evidence_image"))
        if existing_img_count >= MAX_EVIDENCE_IMAGES:
            new_event = {**new_event, "evidence_image": None}

    updated.append(new_event)
    if len(updated) > MAX_STORED_EVENTS:
        updated = updated[-MAX_STORED_EVENTS:]

    total_score = min(100, sum(int(e.get("points") or 0) for e in updated))
    if total_score >= 40:
        integrity_status = "HIGH_RISK"
    elif total_score >= 15:
        integrity_status = "WARNING"
    else:
        integrity_status = "CLEAN"

    return updated, total_score, integrity_status
