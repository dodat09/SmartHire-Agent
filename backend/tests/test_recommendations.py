import asyncio
import time
import uuid
from datetime import datetime, timedelta, timezone

import httpx
from sqlalchemy import delete, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from backend.app.api.v1.deps import get_current_user
from backend.app.core.config import settings
from backend.app.main import app
from backend.app.models.company import Company
from backend.app.models.job import Job, RecommendationFeedback
from backend.app.models.resume import Resume
from backend.app.models.user import CandidateProfile, User
from backend.app.services.auth_service import create_access_token
from backend.app.services.cv_parser_service import mask_pii_for_llm
from backend.app.services.job_search_service import search_it_jobs_faceted
from backend.app.services.recommendation_service import (
    BASE_CRITERIA_WEIGHTS,
    CandidateActionState,
    CandidateProfileResolver,
    RecommendationOrchestrator,
    ResolvedCandidateProfile,
    ScoringContext,
    SeniorityCriterion,
    SkillCriterion,
    compute_cosine_similarity,
    get_recommended_jobs,
    invalidate_recommendation_cache,
    is_job_expired,
    parse_deadline_to_utc,
)


# ==============================================================================
# 1. UNIT TESTS THUẦN TÚY (KHÔNG PHỤ THUỘC DB/NETWORK)
# ==============================================================================

def test_deadline_parsing_and_expiry():
    past = parse_deadline_to_utc("01/01/2020")
    assert past is not None and past.year == 2020
    assert is_job_expired(past, "01/01/2020") is True

    future_dt = datetime.now(timezone.utc) + timedelta(days=30)
    future_str = future_dt.strftime("%d/%m/%Y")
    parsed_future = parse_deadline_to_utc(future_str)
    assert parsed_future is not None
    assert is_job_expired(parsed_future, future_str) is False

    assert parse_deadline_to_utc("Không giới hạn") is None
    assert is_job_expired(None, "Không giới hạn") is False


def test_mask_pii_before_llm():
    raw_cv = (
        "Họ tên: Đỗ Tiến Đạt\n"
        "Email: dotiendat.dev@gmail.com | SĐT: 0987 654 321\n"
        "CCCD: 001201012345 | Link: https://github.com/datdev\n"
        "Kinh nghiệm: 2 năm Python, FastAPI, PostgreSQL"
    )
    masked = mask_pii_for_llm(raw_cv)
    assert "dotiendat.dev@gmail.com" not in masked
    assert "0987 654 321" not in masked
    assert "001201012345" not in masked
    assert "Python" in masked and "FastAPI" in masked


def test_cosine_similarity_and_criteria_gates():
    assert abs(compute_cosine_similarity([1.0, 0.0], [1.0, 0.0]) - 1.0) < 1e-6
    assert compute_cosine_similarity([1.0, 0.0], [0.0, 1.0]) == 0.0
    assert compute_cosine_similarity(None, [1.0, 0.0]) == 0.0

    # Zero core skill overlap -> SkillCriterion returns 0.0 & has_any_skill_signal=False
    profile = ResolvedCandidateProfile(
        candidate_id=uuid.uuid4(),
        cv_skills=["Photoshop", "Illustrator"],
        cv_level="INTERN",
        total_exp_years=0.0,
    )
    job = {
        "job_id": str(uuid.uuid4()),
        "title": "Senior Rust Blockchain Lead",
        "level": "SENIOR",
        "must_have_skills": ["Rust", "Solidity", "Kubernetes"],
        "nice_to_have_skills": [],
    }
    ctx = ScoringContext(profile=profile, job=job, action_state=CandidateActionState())
    sk_score = SkillCriterion().score(ctx)
    sen_score = SeniorityCriterion().score(ctx)
    assert sk_score == 0.0
    assert ctx.has_any_skill_signal is False
    assert ctx.underqualified_gap >= 3
    assert sen_score < 0.3


# ==============================================================================
# 2. BẢO MẬT & PHÂN QUYỀN API ENDPOINTS (FASTAPI ROUTING + RBAC)
# ==============================================================================

def test_recommendation_endpoints_auth_and_routing():
    from unittest.mock import MagicMock
    from backend.app.core.database import get_db

    async def _run():
        async def _dummy_db():
            yield MagicMock()

        app.dependency_overrides[get_db] = _dummy_db
        try:
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as ac:
                res_rec = await ac.get("/api/v1/jobs/recommended")
                assert res_rec.status_code == 401

                res_fb_post = await ac.post(
                    "/api/v1/recommendations/feedback",
                    json={"job_id": str(uuid.uuid4()), "feedback_type": "THUMBS_UP"},
                )
                assert res_fb_post.status_code == 401

                res_fb_del = await ac.delete(f"/api/v1/recommendations/feedback/{uuid.uuid4()}")
                assert res_fb_del.status_code == 401

                mock_recruiter = User(
                    id=uuid.uuid4(),
                    email="recruiter_block@example.com",
                    full_name="HR Block",
                    role="RECRUITER",
                    is_active=True,
                )
                app.dependency_overrides[get_current_user] = lambda: mock_recruiter
                res_forbidden = await ac.get("/api/v1/jobs/recommended")
                assert res_forbidden.status_code == 403
                res_fb_forbidden = await ac.post(
                    "/api/v1/recommendations/feedback",
                    json={"job_id": str(uuid.uuid4()), "feedback_type": "THUMBS_UP"},
                )
                assert res_fb_forbidden.status_code == 403
        finally:
            app.dependency_overrides.clear()

    asyncio.run(_run())


# ==============================================================================
# 3. INTEGRATION TESTS ĐẦY ĐỦ TRÊN POSTGRESQL THẬT (CÓ DỌN DẸP SẠCH DỮ LIỆU TEST)
# ==============================================================================

async def _run_db_integration_suite():
    engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
    SessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    created_user_ids = []
    created_company_ids = []
    test_candidate_id = uuid.uuid4()
    other_candidate_id = uuid.uuid4()
    recruiter_id = uuid.uuid4()

    try:
        async with SessionLocal() as db:
            # ------------------------------------------------------------------
            # A. Kiểm thử người dùng thực tế 7b4065c2 (CV_Do_Tien_Dat.pdf, is_primary=False)
            # ------------------------------------------------------------------
            real_user_id = uuid.UUID("7b4065c2-92c4-45fe-88de-1e961cd6c287")
            await invalidate_recommendation_cache(real_user_id)

            t0 = time.perf_counter()
            real_res = await get_recommended_jobs(db, real_user_id)
            t_uncached_ms = (time.perf_counter() - t0) * 1000.0

            t1 = time.perf_counter()
            real_cached_res = await get_recommended_jobs(db, real_user_id)
            t_cached_ms = (time.perf_counter() - t1) * 1000.0

            assert real_res["source_cv_id"] is not None
            assert real_res["cv_status"] in ("OK", "SPARSE_CV")
            assert len(real_res["available_cvs"]) >= 1
            assert real_res["total"] >= 1
            assert real_cached_res["total"] == real_res["total"]
            assert t_uncached_ms < 2500.0, f"Uncached too slow: {t_uncached_ms:.1f}ms"
            assert t_cached_ms < 50.0, f"Cache hit too slow: {t_cached_ms:.1f}ms"

            # Kiểm tra hàm /jobs/search cũ với candidate_primary_resume_id hoạt động mượt với ARRAY(Float)
            search_with_cv = await search_it_jobs_faceted(
                db,
                candidate_primary_resume_id=uuid.UUID(real_res["source_cv_id"]),
                page=1,
                page_size=5,
            )
            assert search_with_cv["total"] >= 1
            assert all(it.get("match_percentage") is not None for it in search_with_cv["items"])

            # ------------------------------------------------------------------
            # B. Thiết lập bộ dữ liệu test cô lập: 2 candidates, 1 recruiter, 1 company, 3 jobs
            # ------------------------------------------------------------------
            uid_hex = uuid.uuid4().hex[:6]
            for uid, email, role, name in [
                (test_candidate_id, f"cand_rec_{uid_hex}@test.vn", "CANDIDATE", "Tester Rec"),
                (other_candidate_id, f"other_rec_{uid_hex}@test.vn", "CANDIDATE", "Other Rec"),
                (recruiter_id, f"hr_rec_{uid_hex}@test.vn", "RECRUITER", "HR Rec"),
            ]:
                db.add(User(id=uid, email=email, password_hash="x", full_name=name, role=role, district_hanoi="Cầu Giấy", is_active=True))
                created_user_ids.append(uid)
            await db.flush()

            db.add(CandidateProfile(user_id=test_candidate_id, current_level="JUNIOR", preferred_districts_hanoi=["Cầu Giấy"], is_job_searching=True))
            company = Company(
                id=uuid.uuid4(),
                recruiter_id=recruiter_id,
                name="Test Rec Tech Co",
                company_type="PRODUCT",
                district_hanoi="Cầu Giấy",
                is_verified=True,
            )
            db.add(company)
            await db.flush()
            created_company_ids.append(company.id)

            # Edge Case 1: Candidate chưa có CV -> NO_CV + không trả job nào (chỉ hiển thị > 70%)
            no_cv_res = await get_recommended_jobs(db, test_candidate_id)
            assert no_cv_res["cv_status"] == "NO_CV"
            assert no_cv_res["fallback_mode"] == "NO_CV"
            assert no_cv_res["total"] == 0
            assert no_cv_res["items"] == []

            # Thêm 1 CV giả mạo (is_primary=True, is_tampered=True) + 1 CV hợp lệ (Python/FastAPI)
            tampered_cv = Resume(
                id=uuid.uuid4(),
                candidate_id=test_candidate_id,
                file_name="tampered.pdf",
                file_url="/uploads/tampered.pdf",
                parsed_json={"skills": ["Java"]},
                normalized_skills=["Java"],
                total_exp_years=2.0,
                is_primary=True,
                is_tampered=True,
            )
            valid_cv = Resume(
                id=uuid.uuid4(),
                candidate_id=test_candidate_id,
                file_name="valid_python.pdf",
                file_url="/uploads/valid_python.pdf",
                raw_text="Python Backend Developer FastAPI PostgreSQL Docker 2 years experience",
                parsed_json={
                    "skills": ["Python", "FastAPI", "PostgreSQL", "Docker"],
                    "experience": [{"company": "FPT Software", "role": "Python Developer", "description": "Built FastAPI services with PostgreSQL & Docker"}],
                },
                normalized_skills=["Python", "FastAPI", "PostgreSQL", "Docker"],
                total_exp_years=2.0,
                is_primary=False,
                is_tampered=False,
            )
            other_cv = Resume(
                id=uuid.uuid4(),
                candidate_id=other_candidate_id,
                file_name="other.pdf",
                file_url="/uploads/other.pdf",
                parsed_json={"skills": ["Go"]},
                normalized_skills=["Go"],
                total_exp_years=1.0,
                is_primary=True,
                is_tampered=False,
            )
            db.add_all([tampered_cv, valid_cv, other_cv])

            # Jobs: 1 active matching job, 1 zero-skill Senior mismatch job, 1 expired job
            match_job = Job(
                id=uuid.uuid4(),
                company_id=company.id,
                title="__TEST__ Python FastAPI Engineer",
                level="JUNIOR",
                work_mode="HYBRID",
                district_hanoi="Cầu Giấy",
                salary_min=20,
                salary_max=30,
                min_experience_years=1.5,
                must_have_skills=["Python", "FastAPI", "PostgreSQL"],
                nice_to_have_skills=["Docker"],
                description="Phát triển hệ thống backend bằng Python và FastAPI.",
                requirements="Có kinh nghiệm Python, FastAPI, PostgreSQL.",
                deadline="31/12/2099",
                deadline_at=parse_deadline_to_utc("31/12/2099"),
                category="Backend Developer",
                status="PUBLISHED",
            )
            mismatch_job = Job(
                id=uuid.uuid4(),
                company_id=company.id,
                title="__TEST__ Lead Embedded C++ Architect",
                level="LEAD",
                work_mode="ONSITE",
                district_hanoi="Long Biên",
                salary_min=45,
                salary_max=60,
                min_experience_years=7.0,
                must_have_skills=["Embedded C", "RTOS", "CAN Bus"],
                nice_to_have_skills=[],
                description="Thiết kế firmware ô tô RTOS.",
                requirements="7 năm C++ nhúng.",
                deadline="31/12/2099",
                deadline_at=parse_deadline_to_utc("31/12/2099"),
                category="Embedded System",
                status="PUBLISHED",
            )
            expired_job = Job(
                id=uuid.uuid4(),
                company_id=company.id,
                title="__TEST__ Expired Python Job",
                level="JUNIOR",
                work_mode="ONSITE",
                district_hanoi="Cầu Giấy",
                salary_min=15,
                salary_max=20,
                min_experience_years=1.0,
                must_have_skills=["Python"],
                nice_to_have_skills=[],
                description="Expired posting.",
                requirements="Python",
                deadline="01/01/2020",
                deadline_at=parse_deadline_to_utc("01/01/2020"),
                category="Backend Developer",
                status="PUBLISHED",
            )
            db.add_all([match_job, mismatch_job, expired_job])
            await db.commit()

            # Edge Case 2: CV Chính bị gắn cờ tampered -> KHÔNG fallback sang CV khác, trả về TAMPERED_SKIPPED & danh sách rỗng
            await invalidate_recommendation_cache(test_candidate_id)
            rec_tampered = await get_recommended_jobs(db, test_candidate_id, keyword="__TEST__")
            assert rec_tampered["source_cv_id"] is None
            assert rec_tampered["cv_status"] == "TAMPERED_SKIPPED"
            assert rec_tampered["tampered_warning"] is not None
            assert rec_tampered["total"] == 0
            assert rec_tampered["items"] == []

            # Edge Case 3: Ứng viên có CV nhưng chưa cài đặt CV nào làm CV Chính -> NO_PRIMARY_CV & danh sách rỗng
            tampered_cv.is_primary = False
            valid_cv.is_primary = False
            await db.commit()
            await invalidate_recommendation_cache(test_candidate_id)

            rec_no_primary = await get_recommended_jobs(db, test_candidate_id, keyword="__TEST__")
            assert rec_no_primary["source_cv_id"] is None
            assert rec_no_primary["cv_status"] == "NO_PRIMARY_CV"
            assert rec_no_primary["total"] == 0
            assert rec_no_primary["items"] == []

            # Edge Case 4: Cài đặt valid_cv làm CV Chính -> Hệ thống tự động so khớp duy nhất với CV Chính
            valid_cv.is_primary = True
            await db.commit()
            await invalidate_recommendation_cache(test_candidate_id)

            rec_auto = await get_recommended_jobs(db, test_candidate_id, keyword="__TEST__")
            assert rec_auto["source_cv_id"] == str(valid_cv.id)
            assert rec_auto["cv_status"] == "OK"

            titles_auto = {it["title"]: it for it in rec_auto["items"]}
            assert "__TEST__ Expired Python Job" not in titles_auto
            assert "__TEST__ Lead Embedded C++ Architect" not in titles_auto
            assert "__TEST__ Python FastAPI Engineer" in titles_auto

            py_item = titles_auto["__TEST__ Python FastAPI Engineer"]
            assert py_item["match_percentage"] > 70.0
            assert "Python" in py_item["matched_skills"]
            assert "FastAPI" in py_item["matched_skills"]

            # Bộ lọc UI hướng vào job <= 70% cũng bị ẩn vì quy tắc chỉ hiển thị > 70%
            filtered_cpp = await get_recommended_jobs(db, test_candidate_id, keyword="Embedded C++ Architect")
            assert filtered_cpp["total"] == 0
            assert filtered_cpp["items"] == []

            # Kiểm thử API HTTP thật bằng AsyncClient + token chuẩn của test_candidate_id
            token = create_access_token(
                user_id=test_candidate_id,
                role="CANDIDATE",
                email=f"cand_rec_{uid_hex}@test.vn",
            )
            headers = {"Authorization": f"Bearer {token}"}

            # Override tạm get_db dùng session local để tránh conflict loop
            from backend.app.core.database import get_db

            async def _override_db():
                async with SessionLocal() as s:
                    yield s

            app.dependency_overrides[get_db] = _override_db
            try:
                async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as ac:
                    # IDOR test: chọn resume của người khác -> 404
                    r_idor = await ac.get(f"/api/v1/jobs/recommended?resume_id={other_cv.id}", headers=headers)
                    assert r_idor.status_code == 404

                    # Chọn resume không phải CV chính (tampered_cv đang is_primary=False) -> 400
                    r_non_prim = await ac.get(f"/api/v1/jobs/recommended?resume_id={tampered_cv.id}", headers=headers)
                    assert r_non_prim.status_code == 400
                    assert "chỉ so khớp Việc làm phù hợp với CV Chính" in r_non_prim.json()["detail"]

                    # Chọn đúng CV chính (valid_cv) -> 200
                    r_valid_prim = await ac.get(f"/api/v1/jobs/recommended?resume_id={valid_cv.id}&keyword=__TEST__", headers=headers)
                    assert r_valid_prim.status_code == 200
                    assert r_valid_prim.json()["source_cv_id"] == str(valid_cv.id)

                    # Feedback DISMISS trên job phù hợp (>70%) -> ẩn khỏi kết quả và tự động xóa cache
                    r_dismiss = await ac.post(
                        "/api/v1/recommendations/feedback",
                        json={"job_id": str(match_job.id), "feedback_type": "DISMISS", "reason": "OTHER"},
                        headers=headers,
                    )
                    assert r_dismiss.status_code == 200

                    r_after_dismiss = await ac.get("/api/v1/jobs/recommended?keyword=__TEST__", headers=headers)
                    assert r_after_dismiss.status_code == 200
                    titles_after = [it["title"] for it in r_after_dismiss.json()["items"]]
                    assert "__TEST__ Python FastAPI Engineer" not in titles_after

                    # Undo DISMISS -> khôi phục lại tin > 70% trong danh sách
                    r_undo = await ac.delete(f"/api/v1/recommendations/feedback/{match_job.id}", headers=headers)
                    assert r_undo.status_code == 200
                    r_restored = await ac.get("/api/v1/jobs/recommended?keyword=__TEST__", headers=headers)
                    assert "__TEST__ Python FastAPI Engineer" in [it["title"] for it in r_restored.json()["items"]]
                    assert all(it["match_percentage"] > 70.0 for it in r_restored.json()["items"])
            finally:
                app.dependency_overrides.clear()

    finally:
        # Dọn dẹp sạch toàn bộ dữ liệu test (giữ nguyên DB sạch 100%)
        async with SessionLocal() as cleanup_db:
            if created_company_ids:
                await cleanup_db.execute(delete(Company).where(Company.id.in_(created_company_ids)))
            if created_user_ids:
                await cleanup_db.execute(delete(User).where(User.id.in_(created_user_ids)))
            await cleanup_db.commit()
        for uid in created_user_ids:
            await invalidate_recommendation_cache(uid)
        await engine.dispose()


def test_full_postgresql_recommendation_integration():
    asyncio.run(_run_db_integration_suite())
