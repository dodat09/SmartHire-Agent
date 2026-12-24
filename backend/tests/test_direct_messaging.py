import asyncio
import uuid
from datetime import timedelta
from httpx import AsyncClient, ASGITransport
from sqlalchemy import delete, select

from backend.app.main import app
from backend.app.core.database import AsyncSessionLocal
from backend.app.models.user import User
from backend.app.models.company import Company
from backend.app.models.messaging import DirectConversation
from backend.app.models.notification import Notification
from backend.app.services.auth_service import create_access_token, hash_password


def test_direct_messaging_full_e2e_flow_and_zero_trust():
    async def _run():
        recruiter_id = uuid.uuid4()
        candidate_id = uuid.uuid4()
        intruder_id = uuid.uuid4()
        company_id = uuid.uuid4()
        conv_id = None

        async with AsyncSessionLocal() as db:
            recruiter = User(
                id=recruiter_id,
                email=f"hr_msg_test_{recruiter_id.hex[:8]}@example.com",
                password_hash=hash_password("Test@123456"),
                full_name="HR Test Recruiter",
                role="RECRUITER",
                district_hanoi="Cầu Giấy",
                is_active=True,
            )
            candidate = User(
                id=candidate_id,
                email=f"cand_msg_test_{candidate_id.hex[:8]}@example.com",
                password_hash=hash_password("Test@123456"),
                full_name="Nguyen Van Candidate",
                role="CANDIDATE",
                district_hanoi="Đống Đa",
                is_active=True,
            )
            intruder = User(
                id=intruder_id,
                email=f"intruder_msg_test_{intruder_id.hex[:8]}@example.com",
                password_hash=hash_password("Test@123456"),
                full_name="Unauthorized User",
                role="CANDIDATE",
                district_hanoi="Ba Đình",
                is_active=True,
            )
            company = Company(
                id=company_id,
                recruiter_id=recruiter_id,
                name=f"SmartHire Test Corp {company_id.hex[:6]}",
                district_hanoi="Cầu Giấy",
                is_verified=True,
            )
            db.add_all([recruiter, candidate, intruder, company])
            await db.commit()

        hr_token = create_access_token(recruiter_id, "RECRUITER", recruiter.email)
        cand_token = create_access_token(candidate_id, "CANDIDATE", candidate.email)
        intruder_token = create_access_token(intruder_id, "CANDIDATE", intruder.email)

        try:
            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                # 1. HR khởi tạo cuộc hội thoại kèm lời mời phỏng vấn
                r_start = await client.post(
                    "/api/v1/messages/conversations/start",
                    headers={"Authorization": f"Bearer {hr_token}"},
                    json={
                        "candidate_id": str(candidate_id),
                        "initial_message": "Chào bạn, mời bạn trao đổi phỏng vấn vị trí AI Engineer!",
                        "message_type": "INTERVIEW_INVITE",
                    },
                )
                assert r_start.status_code == 200, r_start.text
                start_data = r_start.json()["data"]
                conv_id = start_data["conversation"]["id"]
                assert start_data["created_new"] is True
                assert start_data["initial_message"]["message_type"] == "INTERVIEW_INVITE"

                # 2. Idempotent: HR bấm nhắn tin lại với cùng ứng viên -> trả về đúng phòng cũ
                r_start2 = await client.post(
                    "/api/v1/messages/conversations/start",
                    headers={"Authorization": f"Bearer {hr_token}"},
                    json={"candidate_id": str(candidate_id)},
                )
                assert r_start2.status_code == 200
                assert r_start2.json()["data"]["conversation"]["id"] == conv_id
                assert r_start2.json()["data"]["created_new"] is False

                # 3. Ứng viên thấy có 1 tin chưa đọc
                r_unread = await client.get(
                    "/api/v1/messages/unread-count",
                    headers={"Authorization": f"Bearer {cand_token}"},
                )
                assert r_unread.status_code == 200
                assert r_unread.json()["data"]["total_unread"] == 1

                # 4. Ứng viên mở lịch sử & đánh dấu đã đọc
                r_msgs = await client.get(
                    f"/api/v1/messages/conversations/{conv_id}",
                    headers={"Authorization": f"Bearer {cand_token}"},
                )
                assert r_msgs.status_code == 200
                assert len(r_msgs.json()["data"]["messages"]) == 1

                r_read = await client.post(
                    f"/api/v1/messages/conversations/{conv_id}/read",
                    headers={"Authorization": f"Bearer {cand_token}"},
                )
                assert r_read.status_code == 200
                assert r_read.json()["data"]["total_unread"] == 0

                # 5. Ứng viên nhắn trả lời lại HR
                r_reply = await client.post(
                    f"/api/v1/messages/conversations/{conv_id}/messages",
                    headers={"Authorization": f"Bearer {cand_token}"},
                    json={"content": "Em cảm ơn anh/chị, em sẵn sàng trao đổi vào chiều thứ 5 ạ!"},
                )
                assert r_reply.status_code == 200, r_reply.text

                # HR kiểm tra thấy có 1 tin chưa đọc & 2 tin trong lịch sử (tin 1 đã is_read=True)
                r_hr_unread = await client.get(
                    "/api/v1/messages/unread-count",
                    headers={"Authorization": f"Bearer {hr_token}"},
                )
                assert r_hr_unread.json()["data"]["total_unread"] == 1

                r_hr_detail = await client.get(
                    f"/api/v1/messages/conversations/{conv_id}",
                    headers={"Authorization": f"Bearer {hr_token}"},
                )
                msgs = r_hr_detail.json()["data"]["messages"]
                assert len(msgs) == 2
                assert msgs[0]["is_read"] is True
                assert msgs[1]["sender_role"] == "CANDIDATE"

                # 6. Zero-Trust Security: người lạ KHÔNG được đọc hay gửi tin vào hội thoại này
                r_forbid_get = await client.get(
                    f"/api/v1/messages/conversations/{conv_id}",
                    headers={"Authorization": f"Bearer {intruder_token}"},
                )
                assert r_forbid_get.status_code == 403

                r_forbid_post = await client.post(
                    f"/api/v1/messages/conversations/{conv_id}/messages",
                    headers={"Authorization": f"Bearer {intruder_token}"},
                    json={"content": "Hacked message"},
                )
                assert r_forbid_post.status_code == 403
        finally:
            # Dọn sạch dữ liệu test khỏi DB
            async with AsyncSessionLocal() as db:
                if conv_id:
                    await db.execute(delete(DirectConversation).where(DirectConversation.id == uuid.UUID(conv_id)))
                await db.execute(delete(Notification).where(Notification.user_id.in_([recruiter_id, candidate_id])))
                await db.execute(delete(Company).where(Company.id == company_id))
                await db.execute(delete(User).where(User.id.in_([recruiter_id, candidate_id, intruder_id])))
                await db.commit()

    asyncio.run(_run())
