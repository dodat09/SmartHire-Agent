import asyncio
import os
import sys

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../")))
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")

from backend.app.core.database import AsyncSessionLocal
from backend.app.services.knowledge_service import ingest_document, search_hybrid_rag

DOCS_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../docs/knowledge_base"))

DOCUMENTS = [
    {
        "filename": "01_so_tay_nguoi_dung_smarthire.md",
        "doc_name": "Sổ tay người dùng SmartHire",
        "source_type": "PLATFORM_GUIDE"
    },
    {
        "filename": "02_quy_che_tuyen_dung_va_san_giao_dich.md",
        "doc_name": "Quy chế tuyển dụng & Hoạt động sàn",
        "source_type": "PLATFORM_GUIDE"
    },
    {
        "filename": "03_quy_che_va_huong_dan_phong_van_ai.md",
        "doc_name": "Quy chế & Hướng dẫn phỏng vấn AI Socratic",
        "source_type": "INTERVIEW_RULES"
    },
    {
        "filename": "04_chinh_sach_phuc_loi_va_dai_ngo_doanh_nghiep.md",
        "doc_name": "Chính sách phúc lợi & Đãi ngộ doanh nghiệp",
        "source_type": "COMPANY_POLICY"
    },
    {
        "filename": "05_bo_cau_hoi_thuong_gap_faq.md",
        "doc_name": "Bộ câu hỏi thường gặp FAQ",
        "source_type": "FAQ"
    },
    {
        "filename": "06_luat_lao_dong_luong_thue_va_cong_cu_web.md",
        "doc_name": "Luật Lao động, Công thức Lương Thuế & Công cụ SmartHire",
        "source_type": "LEGAL_AND_TOOLS"
    },
    {
        "filename": "07_cam_nang_viet_cv_chuan_ats_va_toi_uu_ho_so.md",
        "doc_name": "Cẩm nang viết CV CNTT chuẩn ATS & Tối ưu hồ sơ",
        "source_type": "CAREER_TIPS"
    },
    {
        "filename": "08_ngan_hang_cau_hoi_phong_van_it_ha_noi.md",
        "doc_name": "Ngân hàng câu hỏi phỏng vấn kỹ thuật IT Hà Nội",
        "source_type": "INTERVIEW_RULES"
    }
]

async def seed_all_knowledge():
    print("================================================================")
    print("  BẮT ĐẦU NẠP DỮ LIỆU TRI THỨC VÀO POSTGRESQL (HYBRID RAG)")
    print("================================================================")

    async with AsyncSessionLocal() as db:
        total_ingested = 0
        for doc in DOCUMENTS:
            file_path = os.path.join(DOCS_DIR, doc["filename"])
            print(f"\n[SEED] Đang xử lý: {doc['doc_name']} ({doc['filename']})...")
            count = await ingest_document(
                db=db,
                file_path=file_path,
                doc_name=doc["doc_name"],
                source_type=doc["source_type"]
            )
            total_ingested += count

        print("\n================================================================")
        print(f"  HOÀN THÀNH NẠP DỮ LIỆU! TỔNG SỐ CHUNKS MỚI: {total_ingested}")
        print("================================================================")

        # Chạy thử nghiệm truy vấn Hybrid Search
        print("\n[TEST] Thử nghiệm tìm kiếm: 'Quy trình phỏng vấn AI diễn ra như thế nào?'")
        sample_results = await search_hybrid_rag(db, "Quy trình phỏng vấn AI diễn ra như thế nào?", top_k=2)
        for i, res in enumerate(sample_results, 1):
            print(f"  Result #{i}: [{res['source_type']}] {res['title']} (RRF Score: {res['rrf_score']:.4f})")
            print(f"  Snippet: {res['content'][:120]}...\n")

if __name__ == "__main__":
    asyncio.run(seed_all_knowledge())
