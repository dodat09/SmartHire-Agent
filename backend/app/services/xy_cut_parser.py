import math
import logging
from typing import Dict, Any, List, Tuple, Optional

logger = logging.getLogger("smarthire.xy_cut")

# ==============================================================================
# HẰNG SỐ CẤU HÌNH THUẬT TOÁN XY-CUT THEO ĐẶC TẢ FEATTURE.MD MỤC 2.2.2
# ==============================================================================

# Ngưỡng tối thiểu chiều rộng khoảng trống phân cách cột (Gutter Width)
MIN_GUTTER_WIDTH_PT = 10.0  # 10 - 12 pt (khoảng 3 ký tự khoảng trắng)

# Tỷ lệ chiều rộng Header Banner toàn trang
HEADER_WIDTH_RATIO = 0.65  # w > 65% width trang

# Tỷ lệ chiều cao tối đa của vùng Header
HEADER_MAX_Y_RATIO = 0.30  # y < 30% height trang

# Dải tọa độ X tiềm năng chứa đường rãnh chia cột (20% - 80% chiều rộng trang)
SEARCH_GUTTER_X_START_RATIO = 0.20
SEARCH_GUTTER_X_END_RATIO = 0.80


class TextBlockInfo:
    def __init__(self, text: str, bbox: Tuple[float, float, float, float], spans: List[Dict[str, Any]]):
        self.text = text
        self.bbox = bbox  # (x0, y0, x1, y1)
        self.spans = spans
        self.x0, self.y0, self.x1, self.y1 = bbox
        self.width = self.x1 - self.x0
        self.height = self.y1 - self.y0
        self.x_center = (self.x0 + self.x1) / 2.0
        self.y_center = (self.y0 + self.y1) / 2.0


class RecursiveXYCutEngine:
    """
    Thuật toán Chiếu xạ đệ quy 2D khôi phục thứ tự đọc cho CV (Recursive XY-Cut & Topological Sorting)
    Hiện thực hóa Mục 2.2.2 trong đặc tả featture.md và LLD dd_module1.md.
    """

    @classmethod
    def group_spans_into_blocks(cls, spans: List[Dict[str, Any]]) -> List[TextBlockInfo]:
        """Gom các spans đã làm sạch thành các khối text dựa trên block_id hoặc khoảng cách vật lý."""
        blocks_dict: Dict[int, List[Dict[str, Any]]] = {}
        for s in spans:
            b_id = s.get("block_id", 0)
            if b_id not in blocks_dict:
                blocks_dict[b_id] = []
            blocks_dict[b_id].append(s)

        result_blocks: List[TextBlockInfo] = []
        for b_id, b_spans in blocks_dict.items():
            if not b_spans:
                continue

            # Tính toán bao lồi bbox của khối
            min_x = min(s["bbox"][0] for s in b_spans)
            min_y = min(s["bbox"][1] for s in b_spans)
            max_x = max(s["bbox"][2] for s in b_spans)
            max_y = max(s["bbox"][3] for s in b_spans)

            # Sắp xếp các span trong khối theo line và x
            b_spans.sort(key=lambda s: (s.get("line_id", 0), s["bbox"][0]))
            block_text = ""
            curr_line = None
            for s in b_spans:
                l_id = s.get("line_id", 0)
                if curr_line is None:
                    block_text += s["clean_text"]
                elif l_id != curr_line:
                    block_text += "\n" + s["clean_text"]
                else:
                    block_text += " " + s["clean_text"]
                curr_line = l_id

            if block_text.strip():
                result_blocks.append(TextBlockInfo(
                    text=block_text.strip(),
                    bbox=(min_x, min_y, max_x, max_y),
                    spans=b_spans
                ))

        return result_blocks

    @classmethod
    def detect_vertical_gutter(
        cls,
        blocks: List[TextBlockInfo],
        page_width: float,
        page_height: float
    ) -> Optional[float]:
        """
        Chiếu xạ dọc (Vertical Projection Profile) tìm khe rãnh trắng phân tách 2 cột (Gutter).
        Hàm mật độ chiếu xạ:
        O(x) = sum( I(x_i0 <= x <= x_i1) * (y_i1 - y_i0) )
        """
        if len(blocks) < 4:
            return None  # Quá ít khối, không cần chia cột

        x_start = int(page_width * SEARCH_GUTTER_X_START_RATIO)
        x_end = int(page_width * SEARCH_GUTTER_X_END_RATIO)

        # Mảng mật độ chiều cao văn bản đè lên trục hoành (histogram per 1pt bin)
        profile = [0.0] * int(page_width + 1)
        total_body_height = 0.0

        for b in blocks:
            b_h = b.height
            total_body_height += b_h
            b_x0 = max(0, int(math.floor(b.x0)))
            b_x1 = min(int(page_width), int(math.ceil(b.x1)))
            for x in range(b_x0, b_x1 + 1):
                profile[x] += b_h

        # Ngưỡng coi là rãnh trắng rỗng (mật độ < 3% tổng chiều cao)
        empty_threshold = total_body_height * 0.03

        # Dò tìm dải [x_a, x_b] liên tục thỏa mãn profile[x] <= empty_threshold
        best_gutter = None
        best_width = 0.0

        curr_start = None
        for x in range(x_start, x_end + 1):
            if profile[x] <= empty_threshold:
                if curr_start is None:
                    curr_start = x
            else:
                if curr_start is not None:
                    g_width = x - curr_start
                    if g_width >= MIN_GUTTER_WIDTH_PT and g_width > best_width:
                        best_width = g_width
                        best_gutter = (curr_start, x)
                    curr_start = None

        if curr_start is not None:
            g_width = (x_end + 1) - curr_start
            if g_width >= MIN_GUTTER_WIDTH_PT and g_width > best_width:
                best_width = g_width
                best_gutter = (curr_start, x_end + 1)

        if best_gutter:
            x_split = (best_gutter[0] + best_gutter[1]) / 2.0
            return float(x_split)

        return None

    @classmethod
    def layout_and_sort_blocks(
        cls,
        blocks: List[TextBlockInfo],
        page_width: float,
        page_height: float,
        page_index: int = 0
    ) -> Tuple[str, str, Dict[str, Any]]:
        """
        Thực thi quy trình 3 bước của XY-Cut:
        1. Tách Header Banner toàn trang.
        2. Tìm Gutter phân tách 2 cột cho phần thân trang.
        3. Sắp xếp tô-pô đọc Cột Trái -> Cột Phải.
        
        Trả về:
        (ordered_text, layout_type, layout_metadata)
        """
        if not blocks:
            return "", "EMPTY", {}

        header_blocks: List[TextBlockInfo] = []
        body_blocks: List[TextBlockInfo] = []

        # 1. BƯỚC 1: Phân tách Header Banner toàn trang
        # Thuật toán: Tìm tọa độ Y xuất hiện phân tách 2 cột đầu tiên (First multi-column onset Y)
        # Nếu có 2 khối văn bản chồng lấp nhau theo chiều dọc ở nửa trên trang,
        # với một khối nằm bên trái (x_center < 45% W) và một khối nằm bên phải (x_center > 45% W),
        # thì ranh giới Header BẮT BUỘC phải kết thúc trước vị trí đó.
        first_multicol_y = page_height * 0.40  # Mặc định tối đa 40% trang
        has_multicol = False

        for i in range(len(blocks)):
            for j in range(i + 1, len(blocks)):
                b1, b2 = blocks[i], blocks[j]
                v_overlap = min(b1.y1, b2.y1) - max(b1.y0, b2.y0)
                if v_overlap > 3.0:
                    left_b = b1 if b1.x_center < b2.x_center else b2
                    right_b = b2 if b1.x_center < b2.x_center else b1
                    if left_b.x_center < (page_width * 0.45) and right_b.x_center > (page_width * 0.45):
                        onset = min(b1.y0, b2.y0)
                        if onset < first_multicol_y:
                            first_multicol_y = onset
                            has_multicol = True

        if has_multicol:
            for b in blocks:
                if b.y1 <= (first_multicol_y + 3.0):
                    header_blocks.append(b)
                else:
                    body_blocks.append(b)
        else:
            # Nếu chưa phát hiện 2 cột đồng thời, kiểm tra khối đơn ngang rộng
            header_cutoff_y = page_height * HEADER_MAX_Y_RATIO
            for b in blocks:
                if b.y0 < header_cutoff_y and (b.width >= (page_width * HEADER_WIDTH_RATIO) or (b.x0 < page_width * 0.40 and b.x1 > page_width * 0.60)):
                    header_blocks.append(b)
                else:
                    body_blocks.append(b)

        # Sắp xếp Header top-down
        header_blocks.sort(key=lambda b: (b.y0, b.x0))
        header_text = "\n".join(b.text for b in header_blocks).strip()

        # 2. BƯỚC 2: Tìm Khe trắng Dọc phân cách cột (Vertical Gutter)
        x_split = cls.detect_vertical_gutter(body_blocks, page_width, page_height)

        layout_type = "SINGLE_COLUMN"
        left_blocks: List[TextBlockInfo] = []
        right_blocks: List[TextBlockInfo] = []

        if x_split is not None:
            for b in body_blocks:
                if b.x_center < x_split:
                    left_blocks.append(b)
                else:
                    right_blocks.append(b)

        # Chỉ xác nhận là TWO_COLUMN khi THỰC SỰ có khối văn bản ở cả 2 bên của khe rãnh
        if x_split is not None and left_blocks and right_blocks:
            # 3. BƯỚC 3: Sắp xếp Tô-pô Đa Cột (Topological Sorting)
            layout_type = "TWO_COLUMN"
            # Sắp xếp Cột Trái top-down
            left_blocks.sort(key=lambda b: (b.y0, b.x0))
            # Sắp xếp Cột Phải top-down
            right_blocks.sort(key=lambda b: (b.y0, b.x0))

            left_text = "\n".join(b.text for b in left_blocks).strip()
            right_text = "\n".join(b.text for b in right_blocks).strip()

            sections = []
            if header_text:
                sections.append(f"=== [THÔNG TIN ĐẦU TRANG & LIÊN HỆ] ===\n{header_text}")
            if left_text:
                sections.append(f"=== [CỘT TRÁI: KỸ NĂNG & THÔNG TIN BỔ TRỢ] ===\n{left_text}")
            if right_text:
                sections.append(f"=== [CỘT PHẢI: KINH NGHIỆM LÀM VIỆC & DỰ ÁN] ===\n{right_text}")

            final_text = "\n\n".join(sections)
            logger.info(
                f"[XY_CUT][TRANG {page_index+1}] 📐 PHÁT HIỆN BỐ CỤC 2 CỘT (TWO_COLUMN): "
                f"Đường rãnh chia cột X_split = {x_split:.1f}pt | "
                f"Header: {len(header_blocks)} khối, Cột Trái: {len(left_blocks)} khối, Cột Phải: {len(right_blocks)} khối"
            )
        else:
            # Bố cục 1 cột truyền thống (hoặc một bên không có nội dung)
            layout_type = "SINGLE_COLUMN"
            x_split = None
            body_blocks.sort(key=lambda b: (b.y0, b.x0))
            body_text = "\n".join(b.text for b in body_blocks).strip()

            sections = []
            if header_text:
                sections.append(header_text)
            if body_text:
                sections.append(body_text)

            final_text = "\n\n".join(sections)
            logger.info(
                f"[XY_CUT][TRANG {page_index+1}] 📄 PHÁT HIỆN BỐ CỤC 1 CỘT (SINGLE_COLUMN): "
                f"Tổng cộng {len(blocks)} khối văn bản được sắp xếp theo thứ tự từ trên xuống dưới."
            )

        metadata = {
            "page_index": page_index,
            "layout_type": layout_type,
            "x_split": round(x_split, 1) if x_split else None,
            "header_block_count": len(header_blocks),
            "left_block_count": len(left_blocks),
            "right_block_count": len(right_blocks),
            "body_block_count": len(body_blocks),
            "text_length": len(final_text),
        }

        return final_text, layout_type, metadata
