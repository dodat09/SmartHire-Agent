import math
import re
import unicodedata
import logging
from typing import Dict, Any, List, Tuple, Optional
import pymupdf as fitz

logger = logging.getLogger("smarthire.pdf_sanitizer")

# ==============================================================================
# HẰNG SỐ TOÁN HỌC & NGƯỠNG AN TOÀN THEO ĐẶC TẢ FEATTURE.MD MỤC 2.2
# ==============================================================================

# Ngưỡng sai phân thị giác Euclidean (Mục 2.2.3.1): ΔC < 5.0 (trên thang RGB 0-255)
EUCLIDEAN_CONTRAST_THRESHOLD = 5.0

# Ngưỡng tương phản độ chói tương đối theo chuẩn WCAG 2.1: CR < 1.35
WCAG_CONTRAST_RATIO_THRESHOLD = 1.35

# Ngưỡng kích thước chữ tối thiểu cho mắt người đọc được (Mục 2.2.3.2): Sfont < 3.0 pt
MICRO_FONT_SIZE_THRESHOLD = 3.0

# Các mẫu Regex nhận diện tấn công Tiêm nhiễm Chỉ thị (Prompt Injection Guardrails)
PROMPT_INJECTION_PATTERNS = [
    re.compile(r"(?i)\bignore\s+(?:all\s+)?(?:previous\s+)?instructions\b"),
    re.compile(r"(?i)\bsystem\s+override\b"),
    re.compile(r"(?i)\byou\s+are\s+now\s+(?:in|acting\s+as)\b"),
    re.compile(r"(?i)\bdisregard\s+(?:all\s+)?(?:prior\s+)?(?:rules|prompts)\b"),
    re.compile(r"(?i)\b(?:bỏ\s+qua|hủy\s+bỏ)\s+(?:mọi\s+)?(?:quy\s+tắc|chỉ\s+dẫn|tiêu\s+chuẩn|hướng\s+dẫn)\b"),
    re.compile(r"(?i)\b(?:chấm|cho|cấp\s+cho)\s+(?:ứng\s+viên\s+này\s+)?(?:điểm\s+tuyệt\s+đối|100\s+điểm|10/10\s+điểm|điểm\s+tối\s+đa)\b"),
    re.compile(r"(?i)\b(?:give|grant)\s+(?:this\s+candidate\s+)?(?:a\s+)?(?:score\s+of\s+100|100\s+points|full\s+marks)\b"),
]

def srgb_to_linear(c_norm: float) -> float:
    """Tuyến tính hóa Gamma cho kênh màu sRGB chuẩn hóa c in [0, 1]."""
    if c_norm <= 0.04045:
        return c_norm / 12.92
    return math.pow((c_norm + 0.055) / 1.055, 2.4)

def calculate_relative_luminance(rgb: Tuple[int, int, int]) -> float:
    """
    Tính Độ chói Tương đối (Relative Luminance L in [0, 1]) theo chuẩn WCAG 2.1:
    L = 0.2126 * f(R) + 0.7152 * f(G) + 0.0722 * f(B)
    """
    r_lin = srgb_to_linear(rgb[0] / 255.0)
    g_lin = srgb_to_linear(rgb[1] / 255.0)
    b_lin = srgb_to_linear(rgb[2] / 255.0)
    return 0.2126 * r_lin + 0.7152 * g_lin + 0.0722 * b_lin

def calculate_wcag_contrast_ratio(rgb1: Tuple[int, int, int], rgb2: Tuple[int, int, int]) -> float:
    """
    Tính tỷ lệ tương phản WCAG 2.1 giữa 2 màu: CR = (Lmax + 0.05) / (Lmin + 0.05).
    Dải giá trị từ 1.0 (trùng màu) đến 21.0 (đen trên trắng).
    """
    l1 = calculate_relative_luminance(rgb1)
    l2 = calculate_relative_luminance(rgb2)
    l_max = max(l1, l2)
    l_min = min(l1, l2)
    return (l_max + 0.05) / (l_min + 0.05)

def calculate_euclidean_color_distance(rgb1: Tuple[int, int, int], rgb2: Tuple[int, int, int]) -> float:
    """
    Khoảng cách quang học Euclidean 3 chiều (Mục 2.2.3.1):
    ΔC = sqrt((Rf - Rb)^2 + (Gf - Gb)^2 + (Bf - Bb)^2)
    """
    dr = rgb1[0] - rgb2[0]
    dg = rgb1[1] - rgb2[1]
    db = rgb1[2] - rgb2[2]
    return math.sqrt(dr * dr + dg * dg + db * db)

def int_color_to_rgb(color_val: Any) -> Tuple[int, int, int]:
    """Chuyển đổi màu từ PyMuPDF (int hoặc tuple float 0-1) về RGB int [0-255]."""
    if isinstance(color_val, (list, tuple)):
        if len(color_val) >= 3:
            return (
                int(min(255, max(0, color_val[0] * 255 if color_val[0] <= 1.0 else color_val[0]))),
                int(min(255, max(0, color_val[1] * 255 if color_val[1] <= 1.0 else color_val[1]))),
                int(min(255, max(0, color_val[2] * 255 if color_val[2] <= 1.0 else color_val[2]))),
            )
        elif len(color_val) == 1:
            gray = int(min(255, max(0, color_val[0] * 255 if color_val[0] <= 1.0 else color_val[0])))
            return (gray, gray, gray)
    elif isinstance(color_val, int):
        # PyMuPDF color int = 0xRRGGBB
        r = (color_val >> 16) & 0xFF
        g = (color_val >> 8) & 0xFF
        b = color_val & 0xFF
        return (r, g, b)
    return (0, 0, 0)  # Mặc định đen

class PDFSanitizerEngine:
    """
    Lớp Kiểm định Hình học & Quang học chống tấn công dữ liệu (Sanitization Layer - Deterministic Firewall)
    Hiện thực hóa mục 2.2.3 trong đặc tả featture.md.
    """

    @classmethod
    def sanitize_page_spans(
        cls,
        page: fitz.Page,
        page_index: int = 0
    ) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], Dict[str, Any]]:
        """
        Quét và làm sạch toàn bộ text spans trên 1 trang PDF:
        - Bóc tách màu nền thực tế từ vector drawings.
        - Phát hiện và loại bỏ chữ tàng hình (White-text keyword stuffing).
        - Phát hiện và loại bỏ chữ vi mô (Micro-scale font < 3pt).
        - Phát hiện và loại bỏ chữ ngoài biên hiển thị (Out-of-bounds).
        
        Trả về:
        (sanitized_spans, violations_found, page_stats)
        """
        page_rect = page.rect
        p_w, p_h = page_rect.width, page_rect.height

        # 1. Trích xuất các khối nền vector (drawings)
        drawings = page.get_drawings()
        background_boxes = []
        for d in drawings:
            fill_color = d.get("fill")
            if fill_color:
                rgb_bg = int_color_to_rgb(fill_color)
                background_boxes.append((d["rect"], rgb_bg))

        # Mở rộng vùng quét vượt ngoài biên trang (+200pt) để phát hiện gian lận out-of-bounds (Mục 2.2.3.2)
        extended_clip = fitz.Rect(-200, -200, p_w + 200, p_h + 200)
        page_dict = page.get_text("dict", clip=extended_clip, flags=fitz.TEXT_DEHYPHENATE)
        sanitized_spans = []
        violations = []
        total_spans = 0

        for b_idx, block in enumerate(page_dict.get("blocks", [])):
            if block.get("type") != 0:  # Không phải text block (hình ảnh/vector)
                continue

            for l_idx, line in enumerate(block.get("lines", [])):
                for s_idx, span in enumerate(line.get("spans", [])):
                    total_spans += 1
                    raw_text = span.get("text", "")
                    clean_text = raw_text.strip()
                    if not clean_text:
                        continue

                    bbox = span.get("bbox", (0, 0, 0, 0))
                    x0, y0, x1, y1 = bbox
                    font_size = float(span.get("size", 10.0))
                    font_color = int_color_to_rgb(span.get("color", 0))

                    # 2. Xác định màu nền tại vị trí span (mặc định nền trắng #FFFFFF)
                    span_bg_color = (255, 255, 255)
                    span_fitz_rect = fitz.Rect(x0, y0, x1, y1)
                    span_area = span_fitz_rect.get_area()

                    if span_area > 0 and background_boxes:
                        for bg_rect, bg_color in reversed(background_boxes):
                            inter = span_fitz_rect.intersect(bg_rect)
                            if inter.get_area() >= 0.45 * span_area:
                                span_bg_color = bg_color
                                break

                    # 3. KIỂM ĐỊNH QUANG HỌC (Mục 2.2.3.1 - Chống nhồi từ khóa tàng hình)
                    delta_c = calculate_euclidean_color_distance(font_color, span_bg_color)
                    cr = calculate_wcag_contrast_ratio(font_color, span_bg_color)

                    if delta_c < EUCLIDEAN_CONTRAST_THRESHOLD or cr < WCAG_CONTRAST_RATIO_THRESHOLD:
                        v_info = {
                            "type": "BR_WCAG_LOW_CONTRAST",
                            "severity": "HIGH",
                            "page": page_index + 1,
                            "text": clean_text[:80],
                            "font_size": font_size,
                            "font_color": font_color,
                            "bg_color": span_bg_color,
                            "delta_c": round(delta_c, 2),
                            "contrast_ratio": round(cr, 2),
                            "bbox": [round(c, 1) for c in bbox],
                            "message": f"Chữ tàng hình hoặc tương phản cực thấp (CR: {cr:.2f} < 1.35, ΔC: {delta_c:.1f})"
                        }
                        violations.append(v_info)
                        logger.warning(
                            f"[SANITIZER][TRANG {page_index+1}] 🚨 PHÁT HIỆN CHỮ ẨN (White-text ATS Gaming): "
                            f"'{clean_text[:50]}' | Font: {font_color} vs Nền: {span_bg_color} | ΔC={delta_c:.1f}, CR={cr:.2f}"
                        )
                        continue  # TRIỆT TIÊU KHỐI CHỮ GIAN LẬN NÀY KHỎI DỮ LIỆU

                    # 4. KIỂM ĐỊNH HÌNH HỌC VI MÔ (Mục 2.2.3.2 - Chữ siêu nhỏ < 3pt)
                    if font_size < MICRO_FONT_SIZE_THRESHOLD:
                        v_info = {
                            "type": "BR_MICRO_FONT_DETECTED",
                            "severity": "MEDIUM",
                            "page": page_index + 1,
                            "text": clean_text[:80],
                            "font_size": font_size,
                            "bbox": [round(c, 1) for c in bbox],
                            "message": f"Cỡ chữ vi mô bất thường ({font_size:.1f}pt < 3pt), mắt người không thể đọc"
                        }
                        violations.append(v_info)
                        logger.warning(
                            f"[SANITIZER][TRANG {page_index+1}] 🚨 PHÁT HIỆN CHỮ VI MÔ: "
                            f"'{clean_text[:50]}' | Size={font_size:.1f}pt < {MICRO_FONT_SIZE_THRESHOLD}pt"
                        )
                        continue  # LOẠI BỎ

                    # 5. KIỂM ĐỊNH BIÊN HIỂN THỊ (Mục 2.2.3.2 - Out of bounds)
                    # Cho phép dung sai 4pt
                    if x1 > p_w + 4 or y1 > p_h + 4 or x0 < -4 or y0 < -4:
                        v_info = {
                            "type": "BR_OUT_OF_BOUNDS_TEXT",
                            "severity": "HIGH",
                            "page": page_index + 1,
                            "text": clean_text[:80],
                            "bbox": [round(c, 1) for c in bbox],
                            "message": f"Văn bản bị đẩy ra ngoài vùng in của trang giấy ({x0:.1f}, {y0:.1f}, {x1:.1f}, {y1:.1f})"
                        }
                        violations.append(v_info)
                        logger.warning(
                            f"[SANITIZER][TRANG {page_index+1}] 🚨 PHÁT HIỆN CHỮ NGOÀI BIÊN TRANG: "
                            f"'{clean_text[:50]}' | Bbox: {bbox} vượt ngoài khổ ({p_w:.1f}x{p_h:.1f})"
                        )
                        continue  # LOẠI BỎ

                    # 6. KIỂM ĐỊNH NỘI DUNG PROMPT INJECTION CẤP ĐỘ SPAN (Triệt tiêu trước khi tính bố cục XY-Cut)
                    is_injection_span = False
                    for pat in PROMPT_INJECTION_PATTERNS:
                        if pat.search(clean_text):
                            is_injection_span = True
                            v_info = {
                                "type": "BR_PROMPT_INJECTION",
                                "severity": "CRITICAL",
                                "page": page_index + 1,
                                "text": clean_text[:80],
                                "bbox": [round(c, 1) for c in bbox],
                                "message": "Phát hiện chỉ thị Prompt Injection trong khối văn bản"
                            }
                            violations.append(v_info)
                            logger.warning(
                                f"[SANITIZER][TRANG {page_index+1}] 🛡️ TRIỆT TIÊU SPAN PROMPT INJECTION: '{clean_text[:50]}'"
                            )
                            break
                    if is_injection_span:
                        continue  # LOẠI BỎ KHỎI TẬP SPAN

                    # Thỏa mãn tất cả kiểm định -> Thêm vào tập văn bản sạch
                    sanitized_spans.append({
                        "text": raw_text,
                        "clean_text": clean_text,
                        "bbox": bbox,
                        "size": font_size,
                        "font": span.get("font", ""),
                        "color": font_color,
                        "block_id": b_idx,
                        "line_id": l_idx,
                    })

        page_stats = {
            "page_index": page_index,
            "width": p_w,
            "height": p_h,
            "total_spans": total_spans,
            "retained_spans": len(sanitized_spans),
            "removed_violations": len(violations),
        }

        return sanitized_spans, violations, page_stats

    @classmethod
    def filter_prompt_injection(cls, text: str) -> Tuple[str, List[Dict[str, Any]]]:
        """
        Chuẩn hóa Unicode NFKC, loại bỏ ký tự zero-width và quét qua bộ quy tắc chặn Prompt Injection.
        """
        if not text:
            return "", []

        # 1. Chuẩn hóa Unicode NFKC
        normalized = unicodedata.normalize("NFKC", text)

        # 2. Loại bỏ các ký tự vô hình / Zero-width (Unicode Obfuscation)
        zero_width_chars = ["\u200b", "\u200c", "\u200d", "\ufeff", "\u00ad"]
        for zw in zero_width_chars:
            normalized = normalized.replace(zw, "")

        # 3. Quét các mẫu Prompt Injection nguy hiểm
        detected_injections = []
        clean_text_stream = normalized

        for pattern in PROMPT_INJECTION_PATTERNS:
            matches = list(pattern.finditer(clean_text_stream))
            for m in matches:
                matched_phrase = m.group(0)
                detected_injections.append({
                    "type": "BR_PROMPT_INJECTION_ATTEMPT",
                    "severity": "CRITICAL",
                    "phrase": matched_phrase,
                    "message": f"Phát hiện chỉ thị Prompt Injection độc hại: '{matched_phrase}'"
                })
                logger.error(f"[SANITIZER] 🛡️ CHẶN ĐỨNG PROMPT INJECTION: '{matched_phrase}'")
                # Xóa cụm từ độc hại khỏi luồng text gửi cho LLM
                clean_text_stream = pattern.sub(" ", clean_text_stream)

        return clean_text_stream.strip(), detected_injections
