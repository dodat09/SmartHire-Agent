import pytest
from backend.app.services.salary_calculator import (
    calculate_gross_to_net,
    calculate_net_to_gross,
    compute_progressive_pit,
)

def test_gross_to_net_standard():
    # Test lương 20 triệu không người phụ thuộc
    res = calculate_gross_to_net(20_000_000, dependents=0)
    assert res["gross_salary"] == 20_000_000
    # Bảo hiểm 10.5% = 2.1 triệu
    assert res["insurance"]["total_employee_insurance"] == 2_100_000
    # Thu nhập trước thuế: 17.9 triệu
    assert res["tax"]["income_before_tax"] == 17_900_000
    # Giảm trừ gia cảnh: 11 triệu -> Thu nhập tính thuế: 6.9 triệu
    assert res["tax"]["taxable_income"] == 6_900_000
    # Thuế Bậc 1 (5% của 5tr = 250k) + Bậc 2 (10% của 1.9tr = 190k) = 440k
    assert res["tax"]["personal_income_tax"] == 440_000
    # Net = 17.9tr - 440k = 17.460.000đ
    assert res["net_salary"] == 17_460_000

def test_net_to_gross_roundtrip_convergence():
    # Kiểm tra thuật toán Binary Search quy đổi ngược Net sang Gross chính xác
    original_gross = 35_000_000
    forward_res = calculate_gross_to_net(original_gross, dependents=1)
    target_net = forward_res["net_salary"]

    reverse_res = calculate_net_to_gross(target_net, dependents=1)
    # Độ sai lệch tối đa cho phép chỉ trong khoảng +- 1000 đồng do làm tròn
    assert abs(reverse_res["gross_salary"] - original_gross) <= 1000

def test_progressive_pit_zero():
    tax, breakdown = compute_progressive_pit(0)
    assert tax == 0.0
    assert len(breakdown) == 0
