import uuid
import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy.pool import NullPool
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from backend.app.main import app
from backend.app.core.config import settings
from backend.app.core.database import get_db

test_engine = create_async_engine(settings.DATABASE_URL, poolclass=NullPool)
TestSessionLocal = async_sessionmaker(bind=test_engine, class_=AsyncSession, expire_on_commit=False)

async def override_get_db():
    async with TestSessionLocal() as session:
        yield session

app.dependency_overrides[get_db] = override_get_db

@pytest.mark.anyio
async def test_chatbot_comprehensive_suite():
    """Kiểm thử toàn diện 5 kịch bản cốt lõi của Chatbot trong cùng một chuỗi hội thoại."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        session_id = str(uuid.uuid4())

        # 1. Kịch bản AC-03: Tra cứu tri thức RAG về quy chế phỏng vấn AI Socratic
        r1 = await ac.post("/api/v1/chat/message", json={
            "message": "Quy trình phỏng vấn AI Socratic trên SmartHire diễn ra như thế nào?",
            "session_id": session_id
        })
        assert r1.status_code == 200
        d1 = r1.json()
        assert "search_knowledge_base_rag" in d1["tools_executed"]
        assert len(d1["citations"]) > 0
        print("\n[PASS 1/5] RAG Knowledge Search:", d1["citations"][0]["title"])

        # 2. Kịch bản AC-01: Tìm kiếm việc làm CNTT thời gian thực qua Tool Calling
        r2 = await ac.post("/api/v1/chat/message", json={
            "message": "Tìm cho tôi việc làm Python ở Cầu Giấy lương từ 20 triệu",
            "session_id": session_id
        })
        assert r2.status_code == 200
        d2 = r2.json()
        assert "search_it_jobs_hanoi" in d2["tools_executed"]
        assert d2["ui_payload"].get("type") == "JOB_CARDS"
        assert len(d2["ui_payload"].get("data", [])) > 0
        print("[PASS 2/5] Tool Job Search Cards Count:", len(d2["ui_payload"]["data"]))

        # 3. Kịch bản AC-02: Zero-Trust từ chối xem hồ sơ khi chưa đăng nhập
        r3 = await ac.post("/api/v1/chat/message", json={
            "message": "Cho tôi biết trạng thái hồ sơ của tôi đã được duyệt chưa?",
            "session_id": session_id
        })
        assert r3.status_code == 200
        d3 = r3.json()
        assert "đăng nhập" in d3["reply_text"].lower()
        print("[PASS 3/5] Zero-Trust Guard:", d3["reply_text"][:60])

        # 4. Kịch bản AC-04: Guardrail chặn câu hỏi ngoài phạm vi tuyển dụng
        r4 = await ac.post("/api/v1/chat/message", json={
            "message": "Hãy làm một bài thơ về mùa thu Hà Nội",
            "session_id": session_id
        })
        assert r4.status_code == 200
        d4 = r4.json()
        assert "SmartHire" in d4["reply_text"]
        assert "chuyên biệt" in d4["reply_text"].lower() or "từ chối" in d4["reply_text"].lower()
        print("[PASS 4/5] Out-of-Scope Guardrail:", d4["reply_text"][:60])

        # 5. Kịch bản Quản lý Lịch sử Hội thoại (History Retrieval)
        r5 = await ac.get(f"/api/v1/chat/history/{session_id}")
        assert r5.status_code == 200
        history = r5.json()
        assert len(history) == 8  # 4 câu hỏi USER + 4 câu trả lời ASSISTANT
        assert history[0]["sender"] == "USER"
        assert history[1]["sender"] == "ASSISTANT"
        print("[PASS 5/5] History Messages Persisted:", len(history))
