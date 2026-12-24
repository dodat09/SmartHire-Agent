import uuid
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.services.cv_builder_service import _extract_skills_from_content
from backend.app.services.studio_service import _mask_email, _mask_phone
from backend.app.services.auth_service import create_access_token

client = TestClient(app)

def test_cv_builder_skill_extraction():
    content_json = {
        "technical_skills": {
            "languages": ["Python", "JavaScript", "TypeScript"],
            "frameworks": "FastAPI, React, Next.js",
            "databases": ["PostgreSQL", "Redis"]
        }
    }
    skills = _extract_skills_from_content(content_json)
    assert "Python" in skills
    assert "FastAPI" in skills
    assert "React" in skills
    assert "PostgreSQL" in skills
    assert "Redis" in skills
    assert "Next.js" in skills

def test_studio_privacy_masking():
    # Email masking
    assert _mask_email("nguyenvana@gmail.com") == "ng***@gmail.com"
    assert _mask_email("it@company.vn") == "i***@company.vn"
    
    # Phone masking
    assert _mask_phone("0987654321") == "0987***321"
    assert _mask_phone(None) == "0987***321"

def test_protected_routes_require_auth():
    # CV Builder requires auth
    res_builder = client.get("/api/v1/cv-builder")
    assert res_builder.status_code == 401

    # Candidate profile requires auth
    res_cand = client.get("/api/v1/candidate/profile")
    assert res_cand.status_code == 401

    # Studio campaigns requires auth
    res_studio = client.get("/api/v1/studio/campaigns")
    assert res_studio.status_code == 401

from backend.app.api.v1.deps import get_current_user
from backend.app.models.user import User

def test_role_based_access_control():
    # 1. Giả lập người dùng vai trò CANDIDATE truy cập Recruiter Studio
    mock_candidate = User(
        id=uuid.uuid4(),
        email="cand@test.com",
        full_name="Candidate Test",
        role="CANDIDATE",
        is_active=True
    )
    app.dependency_overrides[get_current_user] = lambda: mock_candidate
    try:
        res_studio = client.get("/api/v1/studio/campaigns")
        assert res_studio.status_code == 403
        assert "Quyền truy cập bị từ chối" in res_studio.json()["detail"]
    finally:
        app.dependency_overrides.clear()

    # 2. Giả lập người dùng vai trò RECRUITER truy cập Candidate CV Builder
    mock_recruiter = User(
        id=uuid.uuid4(),
        email="hr@fpt.com",
        full_name="HR Test",
        role="RECRUITER",
        is_active=True
    )
    app.dependency_overrides[get_current_user] = lambda: mock_recruiter
    try:
        res_cv_builder = client.get("/api/v1/cv-builder")
        assert res_cv_builder.status_code == 403
        assert "Quyền truy cập bị từ chối" in res_cv_builder.json()["detail"]
    finally:
        app.dependency_overrides.clear()

    # 3. Kiểm tra các endpoints mới: jobs và profile yêu cầu role RECRUITER
    app.dependency_overrides[get_current_user] = lambda: mock_candidate
    try:
        assert client.get("/api/v1/studio/jobs").status_code == 403
        assert client.get("/api/v1/studio/profile").status_code == 403
    finally:
        app.dependency_overrides.clear()

from unittest.mock import AsyncMock, MagicMock
from backend.app.core.database import get_db

def test_notifications_endpoints():
    # 1. Unauthenticated should return 401
    res = client.get("/api/v1/notifications")
    assert res.status_code == 401

    # 2. Authenticated user can access notifications (using mock db session)
    mock_user = User(
        id=uuid.uuid4(),
        email="notif_test@example.com",
        full_name="Notif Candidate",
        role="CANDIDATE",
        is_active=True
    )
    async def override_get_db():
        mock_db = MagicMock()
        mock_res = MagicMock()
        mock_res.all.return_value = []
        mock_db.scalars = AsyncMock(return_value=mock_res)
        mock_db.scalar = AsyncMock(return_value=0)
        yield mock_db

    app.dependency_overrides[get_current_user] = lambda: mock_user
    app.dependency_overrides[get_db] = override_get_db
    try:
        res = client.get("/api/v1/notifications")
        assert res.status_code == 200
        data = res.json()
        assert "items" in data
        assert "unread_count" in data
        assert data["unread_count"] == 0
        assert data["items"] == []
    finally:
        app.dependency_overrides.clear()

from backend.app.services.email_service import _build_stage_update_html, is_email_configured

def test_email_service_html_generation():
    html = _build_stage_update_html(
        candidate_name="Nguyễn Văn A",
        job_title="Senior Python Engineer",
        company_name="NTQ Solution",
        stage_name="Mời phỏng vấn",
        stage_code="INTERVIEW_INVITED",
        detail_message="Nhà tuyển dụng muốn mời bạn phỏng vấn.",
        job_link="http://localhost:3000/jobs/123"
    )
    assert "Nguyễn Văn A" in html
    assert "Senior Python Engineer" in html
    assert "NTQ Solution" in html
    assert "Mời phỏng vấn" in html
    assert "http://localhost:3000/jobs/123" in html

def test_email_test_endpoint():
    mock_user = User(
        id=uuid.uuid4(),
        email="test_user@gmail.com",
        full_name="Tester",
        role="CANDIDATE",
        is_active=True
    )
    app.dependency_overrides[get_current_user] = lambda: mock_user
    try:
        res = client.post("/api/v1/notifications/test-email", json={"to_email": "test@gmail.com"})
        assert res.status_code == 200
        data = res.json()
        assert "configured" in data
        assert "message" in data
    finally:
        app.dependency_overrides.clear()

def test_application_status_endpoint_auth():
    # 1. Unauthenticated -> 401
    random_job_id = uuid.uuid4()
    res = client.get(f"/api/v1/candidate/jobs/{random_job_id}/application-status")
    assert res.status_code == 401

