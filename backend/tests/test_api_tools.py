from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

def test_salary_calculator_api_gross_to_net():
    response = client.post(
        "/api/v1/tools/salary-calculator",
        json={
            "amount_vnd": 25000000,
            "mode": "GROSS_TO_NET",
            "dependents_count": 0
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["mode"] == "GROSS_TO_NET"
    assert data["data"]["gross_salary"] == 25000000
    assert data["data"]["net_salary"] > 0
    assert data["data"]["insurance"]["total_employee_insurance"] == 25000000 * 0.105

def test_salary_calculator_api_net_to_gross():
    response = client.post(
        "/api/v1/tools/salary-calculator",
        json={
            "amount_vnd": 20000000,
            "mode": "NET_TO_GROSS",
            "dependents_count": 1
        }
    )
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["data"]["gross_salary"] > 20000000
