import pytest
from httpx import AsyncClient, ASGITransport
from backend.app.main import app

@pytest.mark.anyio
async def test_list_and_seed_cv_templates():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # Test listing templates
        res = await client.get("/api/v1/cv-templates")
        assert res.status_code == 200
        templates = res.json()
        assert len(templates) >= 10

        # Test filter by style
        res_style = await client.get("/api/v1/cv-templates?style=impressive")
        assert res_style.status_code == 200
        impressive_templates = res_style.json()
        assert all(t["style"] == "impressive" for t in impressive_templates)

        # Test filter by category
        res_cat = await client.get("/api/v1/cv-templates?category=developer")
        assert res_cat.status_code == 200
        dev_templates = res_cat.json()
        assert all(t["category"] == "developer" for t in dev_templates)
