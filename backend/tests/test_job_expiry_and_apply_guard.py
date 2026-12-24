import asyncio
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import settings
from backend.app.models.company import Company
from backend.app.models.job import Job
from backend.app.models.resume import Resume
from backend.app.models.user import CandidateProfile, User
from backend.app.schemas.candidate import ApplyJobInput
from backend.app.services.candidate_service import apply_for_job
from backend.app.services.job_search_service import search_it_jobs_faceted
from backend.app.services.recommendation_service import is_job_expired


def test_is_job_expired_logic():
    now_utc = datetime.now(timezone.utc)
    
    # Quá khứ
    past_dt = now_utc - timedelta(days=1)
    assert is_job_expired(past_dt, "01/01/2020", now_utc) is True
    
    # Tương lai
    future_dt = now_utc + timedelta(days=5)
    assert is_job_expired(future_dt, "01/01/2030", now_utc) is False
    
    # None deadline_at, dùng chuỗi deadline
    assert is_job_expired(None, "01/01/2020", now_utc) is True
    assert is_job_expired(None, "31/12/2035", now_utc) is False
    assert is_job_expired(None, None, now_utc) is False


async def _run_test_expired_jobs_filtered_from_search_and_apply_blocked():
    engine = create_async_engine(settings.DATABASE_URL, echo=False)
    SessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    uid_hex = uuid.uuid4().hex[:8]
    created_user_ids = []
    created_company_ids = []

    async with SessionLocal() as db:
        try:
            # 1. Tạo Recruiter & Company
            recruiter = User(
                id=uuid.uuid4(),
                email=f"recruiter_{uid_hex}@company.vn",
                password_hash="hash",
                full_name="Recruiter Test Expiry",
                role="RECRUITER",
                is_active=True,
            )
            db.add(recruiter)
            created_user_ids.append(recruiter.id)

            company = Company(
                id=uuid.uuid4(),
                recruiter_id=recruiter.id,
                name=f"__TEST_EXPIRY_CORP_{uid_hex}__",
                company_type="PRODUCT",
                district_hanoi="Cầu Giấy",
                address_detail="123 Duy Tân",
            )
            db.add(company)
            created_company_ids.append(company.id)

            # 2. Tạo Candidate & Resume
            candidate = User(
                id=uuid.uuid4(),
                email=f"candidate_{uid_hex}@test.vn",
                password_hash="hash",
                full_name="Candidate Expiry Tester",
                role="CANDIDATE",
                is_active=True,
            )
            db.add(candidate)
            created_user_ids.append(candidate.id)

            profile = CandidateProfile(
                user_id=candidate.id,
                current_level="JUNIOR",
                preferred_districts_hanoi=["Cầu Giấy"],
                is_job_searching=True,
            )
            db.add(profile)

            resume = Resume(
                id=uuid.uuid4(),
                candidate_id=candidate.id,
                file_name="resume.pdf",
                file_url="https://test.s3.vn/resume.pdf",
                raw_text="Python FastAPI PostgreSQL",
                parsed_json={"name": "Tester", "skills": ["Python", "FastAPI"]},
                normalized_skills=["Python", "FastAPI"],
                is_primary=True,
                is_tampered=False,
            )
            db.add(resume)

            # 3. Tạo 2 Jobs: 1 ACTIVE và 1 EXPIRED
            now_utc = datetime.now(timezone.utc)
            active_job = Job(
                id=uuid.uuid4(),
                company_id=company.id,
                title=f"__TEST_ACTIVE_{uid_hex}__ Senior Python Engineer",
                level="SENIOR",
                work_mode="HYBRID",
                district_hanoi="Cầu Giấy",
                work_address_detail="Tòa FPT, Phố Duy Tân, Phường Dịch Vọng Hậu, Cầu Giấy",
                salary_min=30,
                salary_max=45,
                description="Mô tả công việc Python",
                requirements="Yêu cầu công việc Python",
                status="PUBLISHED",
                deadline="31/12/2030",
                deadline_at=now_utc + timedelta(days=30),
                must_have_skills=["Python", "FastAPI"],
            )
            db.add(active_job)

            expired_job = Job(
                id=uuid.uuid4(),
                company_id=company.id,
                title=f"__TEST_EXPIRED_{uid_hex}__ DevOps Engineer (Closed)",
                level="MIDDLE",
                work_mode="ONSITE",
                district_hanoi="Cầu Giấy",
                salary_min=20,
                salary_max=30,
                description="Mô tả công việc DevOps",
                requirements="Yêu cầu công việc DevOps",
                status="PUBLISHED",
                deadline="01/01/2020",
                deadline_at=now_utc - timedelta(days=10),
                must_have_skills=["Docker", "Linux"],
            )
            db.add(expired_job)

            await db.commit()

            # 4. Kiểm thử search_it_jobs_faceted:
            # - Tin EXPIRED không được xuất hiện trong kết quả tìm kiếm của ứng viên
            search_res = await search_it_jobs_faceted(
                db=db,
                keyword=f"__TEST_EXPIRED_{uid_hex}__",
            )
            assert search_res["total"] == 0, "Job đã hết hạn nhưng vẫn xuất hiện trong kết quả search!"

            search_active = await search_it_jobs_faceted(
                db=db,
                keyword=f"__TEST_ACTIVE_{uid_hex}__",
            )
            assert search_active["total"] == 1, "Job còn hạn lại không xuất hiện trong kết quả search!"
            assert search_active["items"][0]["is_expired"] is False

            # 4.1. Kiểm thử get_job_detail:
            from backend.app.api.v1.jobs import get_job_detail
            detail_expired = await get_job_detail(expired_job.id, db=db)
            assert detail_expired["data"]["is_expired"] is True

            detail_active = await get_job_detail(active_job.id, db=db)
            assert detail_active["data"]["is_expired"] is False
            similar_titles = [sj["title"] for sj in detail_active["data"]["similar_jobs"]]
            assert expired_job.title not in similar_titles

            # 4.2. Kiểm thử tìm kiếm phân cấp Quận - Phường (Hierarchical search):
            search_ward = await search_it_jobs_faceted(
                db=db,
                keyword=f"__TEST_ACTIVE_{uid_hex}__",
                districts_hanoi=["Cầu Giấy - Dịch Vọng Hậu"],
            )
            assert search_ward["total"] == 1, "Tìm kiếm theo Quận - Phường không khớp!"

            search_wrong_ward = await search_it_jobs_faceted(
                db=db,
                keyword=f"__TEST_ACTIVE_{uid_hex}__",
                districts_hanoi=["Cầu Giấy - Mễ Trì"],
            )
            assert search_wrong_ward["total"] == 0, "Tìm kiếm sai phường lại ra kết quả!"

            search_ward_direct = await search_it_jobs_faceted(
                db=db,
                keyword=f"__TEST_ACTIVE_{uid_hex}__",
                ward="Dịch Vọng Hậu",
            )
            assert search_ward_direct["total"] == 1, "Tìm kiếm trực tiếp theo ward không khớp!"

            # 5. Kiểm thử apply_for_job:
            # - Nộp đơn vào job đã hết hạn -> phải bắn HTTPException 400 Bad Request
            apply_input = ApplyJobInput(
                resume_id=resume.id,
                cover_letter="Mong muốn ứng tuyển",
            )

            with pytest.raises(HTTPException) as exc_info:
                await apply_for_job(
                    db=db,
                    candidate_id=candidate.id,
                    job_id=expired_job.id,
                    data=apply_input,
                )
            assert exc_info.value.status_code == 400
            assert "hết hạn nộp hồ sơ" in exc_info.value.detail

            # - Nộp đơn vào job còn hạn -> thành công
            apply_res = await apply_for_job(
                db=db,
                candidate_id=candidate.id,
                job_id=active_job.id,
                data=apply_input,
            )
            assert apply_res["application_id"] is not None
            assert apply_res["status"] in ("PENDING", "AUTO_SHORTLISTED")
            assert "thành công" in apply_res["message"]

        finally:
            # Dọn dẹp dữ liệu test
            if created_company_ids:
                await db.execute(delete(Company).where(Company.id.in_(created_company_ids)))
            if created_user_ids:
                await db.execute(delete(User).where(User.id.in_(created_user_ids)))
            await db.commit()
            await engine.dispose()


def test_expired_jobs_filtered_from_search_and_apply_blocked():
    asyncio.run(_run_test_expired_jobs_filtered_from_search_and_apply_blocked())

