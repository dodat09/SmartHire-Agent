import asyncio
import uuid
import pytest
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import settings
from backend.app.models.user import User, CandidateProfile
from backend.app.models.resume import Resume
from backend.app.services.knowledge_service import search_hybrid_rag
from backend.app.services.chatbot_service import (
    _is_candidate_cv_query,
    get_candidate_primary_cv_profile,
    process_chat_message
)

def test_candidate_cv_query_detection():
    """Kiểm tra nhận diện câu hỏi liên quan đến CV / Phỏng vấn cá nhân hóa."""
    assert _is_candidate_cv_query("CV của tôi cần sửa gì không?") is True
    assert _is_candidate_cv_query("Hãy phỏng vấn tôi theo các dự án trong CV") is True
    assert _is_candidate_cv_query("Hồ sơ của tôi có điểm yếu gì?") is True
    assert _is_candidate_cv_query("Tôi phù hợp với vị trí nào ở Hà Nội?") is True
    assert _is_candidate_cv_query("Thời tiết Hà Nội hôm nay thế nào?") is False
    assert _is_candidate_cv_query("Cho tôi công thức tính thuế TNCN") is False

def test_hybrid_rag_and_unauthenticated_flow():
    """Kiểm thử tích hợp Hybrid Search và luồng RAG tư vấn CV trên PostgreSQL."""
    async def _run():
        engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
        SessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

        try:
            async with SessionLocal() as db:
                # 1. Tìm kiếm trong Cẩm nang viết CV chuẩn ATS (Tài liệu 07)
                res_cv = await search_hybrid_rag(db, "lỗi định dạng khiến cv bị loại bỏ", top_k=2)
                assert len(res_cv) > 0
                titles_cv = [r["title"] for r in res_cv]
                assert any("CẨM NANG VIẾT CV CNTT CHUẨN ATS" in t or "Resume Parsing" in t for t in titles_cv)

                # 2. Tìm kiếm trong Ngân hàng câu hỏi phỏng vấn C# / .NET (Tài liệu 08)
                res_interview = await search_hybrid_rag(db, "Dependency Injection Transient Scoped Singleton", top_k=2)
                assert len(res_interview) > 0
                titles_interview = [r["title"] for r in res_interview]
                assert any("NGÂN HÀNG CÂU HỎI PHỎNG VẤN" in t for t in titles_interview)

                # 3. Luồng hỏi về CV khi chưa đăng nhập
                res_chat = await process_chat_message(
                    db=db,
                    session_id=uuid.uuid4(),
                    user_message="CV của tôi còn thiếu sót gì so với vị trí Python AI?",
                    current_user_id=None
                )
                assert "đăng nhập vào tài khoản Ứng viên" in res_chat["reply_text"]
        finally:
            await engine.dispose()

    asyncio.run(_run())

def test_candidate_cv_rag_authenticated_with_primary_cv():
    """Kiểm thử luồng RAG CV khi ứng viên đã đăng nhập và có CV Chính trong hệ thống."""
    async def _run():
        engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
        SessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

        cand_id = uuid.uuid4()
        res_id = uuid.uuid4()

        try:
            async with SessionLocal() as db:
                # Tạo test user & profile
                test_user = User(
                    id=cand_id,
                    email=f"tester_cv_rag_{cand_id.hex[:6]}@smarthire.vn",
                    password_hash="hashed_pw",
                    full_name="Nguyễn Văn Test RAG",
                    role="CANDIDATE",
                    district_hanoi="Cầu Giấy",
                    is_active=True
                )
                test_profile = CandidateProfile(
                    user_id=cand_id,
                    headline_title="Junior .NET & React Developer",
                    current_level="JUNIOR",
                    preferred_districts_hanoi=["Cầu Giấy", "Nam Từ Liêm"],
                    is_job_searching=True
                )
                test_resume = Resume(
                    id=res_id,
                    candidate_id=cand_id,
                    file_name="CV_Nguyen_Van_Test.pdf",
                    file_url="/uploads/test.pdf",
                    total_exp_years=1.5,
                    normalized_skills=["C#", ".NET Core", "React", "PostgreSQL", "Docker"],
                    parsed_json={
                        "objective": "Trở thành lập trình viên Backend chuyên sâu với .NET Core và Microservices.",
                        "technical_skills": ["C#", ".NET Core", "React", "PostgreSQL", "Docker"],
                        "experience": [
                            {
                                "company": "FPT Telecom",
                                "position": "Junior .NET Developer",
                                "period": "2024 - Nay",
                                "description": "Xây dựng REST API bằng ASP.NET Core và tối ưu truy vấn PostgreSQL."
                            }
                        ],
                        "projects": [
                            {
                                "name": "Payment Gateway Integration",
                                "role": "Backend Dev",
                                "technologies": ["C#", "ASP.NET Core", "RabbitMQ", "PostgreSQL"]
                            }
                        ]
                    },
                    is_primary=True,
                    is_tampered=False
                )
                db.add_all([test_user, test_profile, test_resume])
                await db.commit()

                # Kiểm tra trích xuất CV Profile
                cv_prof = await get_candidate_primary_cv_profile(db, cand_id)
                assert cv_prof is not None
                assert cv_prof["candidate_name"] == "Nguyễn Văn Test RAG"
                assert "C#" in cv_prof["skills"]
                assert cv_prof["total_exp_years"] == 1.5

                # Xử lý tin nhắn hỏi tư vấn CV
                chat_res = await process_chat_message(
                    db=db,
                    session_id=uuid.uuid4(),
                    user_message="CV của tôi cần bổ sung kỹ năng gì để ứng tuyển các vị trí tại Cầu Giấy?",
                    current_user_id=cand_id
                )
                assert "get_candidate_primary_cv" in chat_res["tools_executed"]
                assert "search_knowledge_base_rag" in chat_res["tools_executed"]
                assert len(chat_res["reply_text"]) > 50
                print("\n[AI Reply Preview]:\n", chat_res["reply_text"][:300], "...\n")
        finally:
            # Dọn dẹp dữ liệu test
            async with SessionLocal() as db:
                await db.execute(delete(Resume).where(Resume.id == res_id))
                await db.execute(delete(CandidateProfile).where(CandidateProfile.user_id == cand_id))
                await db.execute(delete(User).where(User.id == cand_id))
                await db.commit()
            await engine.dispose()

    asyncio.run(_run())
