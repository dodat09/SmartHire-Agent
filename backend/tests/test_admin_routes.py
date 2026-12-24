import uuid
import pytest
import httpx
from fastapi.testclient import TestClient
from sqlalchemy import select
from backend.app.main import app
from backend.app.core.database import engine, AsyncSessionLocal
from backend.app.models.user import User
from backend.app.api.v1.deps import get_current_user

client = TestClient(app)


def test_admin_endpoints_reject_unauthenticated():
    """Khách chưa đăng nhập gọi API Admin phải bị từ chối 401."""
    res = client.get("/api/v1/admin/dashboard/overview")
    assert res.status_code == 401


def test_admin_endpoints_reject_candidate_and_recruiter():
    """CANDIDATE và RECRUITER gọi API Admin phải bị chặn 403 Forbidden."""
    for role_name in ("CANDIDATE", "RECRUITER"):
        mock_user = User(
            id=uuid.uuid4(),
            email=f"{role_name.lower()}@test.local",
            full_name=f"Test {role_name}",
            role=role_name,
            is_active=True,
        )
        app.dependency_overrides[get_current_user] = lambda u=mock_user: u
        try:
            for path in (
                "/api/v1/admin/dashboard/overview",
                "/api/v1/admin/users",
                "/api/v1/admin/companies",
                "/api/v1/admin/jobs",
                "/api/v1/admin/interviews",
                "/api/v1/admin/categories",
                "/api/v1/admin/audit-logs",
            ):
                res = client.get(path)
                assert res.status_code == 403, f"{role_name} should be 403 on {path}, got {res.status_code}"
        finally:
            app.dependency_overrides.clear()


def test_admin_routes_registered_in_openapi():
    """Xác nhận toàn bộ router Admin đã được mount vào OpenAPI schema."""
    openapi = client.get("/openapi.json").json()
    paths = openapi.get("paths", {})
    expected_paths = [
        "/api/v1/admin/dashboard/overview",
        "/api/v1/admin/users",
        "/api/v1/admin/companies",
        "/api/v1/admin/jobs",
        "/api/v1/admin/applications",
        "/api/v1/admin/interviews",
        "/api/v1/admin/cv-templates",
        "/api/v1/admin/categories",
        "/api/v1/admin/audit-logs",
        "/api/v1/admin/notifications/broadcast",
    ]
    for p in expected_paths:
        assert p in paths, f"Missing admin OpenAPI route: {p}"


@pytest.mark.anyio
async def test_admin_overview_and_categories_seeded():
    """Tài khoản ADMIN gọi được dashboard overview, danh mục Master, và danh sách users/companies/interviews."""
    await engine.dispose()
    async with AsyncSessionLocal() as db:
        real_admin = await db.scalar(select(User).where(User.email == "admin@smarthire.vn"))
    assert real_admin is not None, "Chưa seed tài khoản admin@smarthire.vn"
    app.dependency_overrides[get_current_user] = lambda: real_admin
    try:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
            res_overview = await ac.get("/api/v1/admin/dashboard/overview")
            assert res_overview.status_code == 200
            body = res_overview.json()
            assert "kpis" in body and "ai_benchmarks" in body

            res_cats = await ac.get("/api/v1/admin/categories")
            assert res_cats.status_code == 200
            assert len(res_cats.json()) >= 10

            for ep in (
                "/api/v1/admin/users",
                "/api/v1/admin/companies",
                "/api/v1/admin/jobs",
                "/api/v1/admin/applications",
                "/api/v1/admin/interviews",
                "/api/v1/admin/cv-templates",
                "/api/v1/admin/audit-logs",
            ):
                r = await ac.get(ep)
                assert r.status_code == 200, f"GET {ep} failed: {r.status_code} {r.text}"

            # Kiểm tra CV template trả đầy đủ default_sections & default_content
            r_tpls = await ac.get("/api/v1/admin/cv-templates")
            tpls = r_tpls.json()
            if tpls:
                assert "default_sections" in tpls[0]
                assert "default_content" in tpls[0]

            # Kiểm tra tạo mới và xóa sạch mẫu CV thử nghiệm
            test_code = f"TEST_TPL_{uuid.uuid4().hex[:6].upper()}"
            r_create = await ac.post(
                "/api/v1/admin/cv-templates",
                json={
                    "code": test_code,
                    "name": "Test Preview Template",
                    "style": "impressive",
                    "category": "developer",
                    "theme_color_hex": "#2563eb",
                    "default_sections": ["personal_info", "objective", "skills"],
                },
            )
            assert r_create.status_code == 200, r_create.text
            created_id = r_create.json()["id"]
            r_del = await ac.delete(f"/api/v1/admin/cv-templates/{created_id}")
            assert r_del.status_code == 200
    finally:
        app.dependency_overrides.clear()
        await engine.dispose()

