from typing import Dict, List, Any, Tuple
from pydantic import BaseModel, Field

# Cấu hình chuẩn Bảo hiểm & Thuế TNCN tại Hà Nội (Vùng I)
PERSONAL_DEDUCTION_VND = 11_000_000
DEPENDENT_DEDUCTION_VND = 4_400_000
BHXH_BHYT_MAX_CAP_VND = 46_800_000   # 20 lần mức lương cơ sở (2.340.000đ)
BHTN_HANOI_MAX_CAP_VND = 99_200_000  # 20 lần lương tối thiểu Vùng I Hà Nội (4.960.000đ)

PIT_BRACKETS: List[Tuple[float, float]] = [
    (5_000_000, 0.05),
    (10_000_000, 0.10),
    (18_000_000, 0.15),
    (32_000_000, 0.20),
    (52_000_000, 0.25),
    (80_000_000, 0.30),
    (float("inf"), 0.35),
]

class SalaryCalculationInput(BaseModel):
    amount_vnd: float = Field(gt=0, description="Số tiền lương nhập vào (VNĐ)")
    mode: str = Field(default="GROSS_TO_NET", pattern="^(GROSS_TO_NET|NET_TO_GROSS)$")
    dependents_count: int = Field(default=0, ge=0, le=20)
    insurance_base_custom_vnd: float | None = Field(default=None, description="Mức lương đóng bảo hiểm tùy chọn")

def compute_progressive_pit(taxable_income: float) -> Tuple[float, List[Dict[str, Any]]]:
    """Tính thuế TNCN lũy tiến 7 bậc và trả về bảng phân rã chi tiết từng bậc."""
    if taxable_income <= 0:
        return 0.0, []

    total_tax = 0.0
    prev_limit = 0.0
    breakdown: List[Dict[str, Any]] = []

    for upper_limit, rate in PIT_BRACKETS:
        if taxable_income > prev_limit:
            taxable_in_bracket = min(taxable_income, upper_limit) - prev_limit
            tax_in_bracket = taxable_in_bracket * rate
            total_tax += tax_in_bracket
            breakdown.append({
                "bracket_ceiling": upper_limit if upper_limit != float("inf") else -1,
                "rate_percent": round(rate * 100, 1),
                "taxable_amount": round(taxable_in_bracket),
                "tax_amount": round(tax_in_bracket)
            })
            prev_limit = upper_limit
        else:
            break

    return round(total_tax), breakdown

def calculate_gross_to_net(
    gross_vnd: float,
    dependents: int = 0,
    custom_ins_base: float | None = None
) -> Dict[str, Any]:
    ins_base = custom_ins_base if custom_ins_base is not None else gross_vnd

    bhxh = min(ins_base, BHXH_BHYT_MAX_CAP_VND) * 0.08
    bhyt = min(ins_base, BHXH_BHYT_MAX_CAP_VND) * 0.015
    bhtn = min(ins_base, BHTN_HANOI_MAX_CAP_VND) * 0.01
    total_insurance = round(bhxh + bhyt + bhtn)

    income_before_tax = gross_vnd - total_insurance
    total_deductions = PERSONAL_DEDUCTION_VND + (dependents * DEPENDENT_DEDUCTION_VND)
    taxable_income = max(0.0, income_before_tax - total_deductions)

    pit_tax, pit_brackets_detail = compute_progressive_pit(taxable_income)
    net_vnd = round(income_before_tax - pit_tax)

    # Chi phí thực tế người sử dụng lao động chi trả (21.5% bảo hiểm phía công ty)
    employer_bhxh_bhyt = min(ins_base, BHXH_BHYT_MAX_CAP_VND) * 0.205
    employer_bhtn = min(ins_base, BHTN_HANOI_MAX_CAP_VND) * 0.01
    total_employer_cost = round(gross_vnd + employer_bhxh_bhyt + employer_bhtn)

    return {
        "gross_salary": round(gross_vnd),
        "net_salary": net_vnd,
        "insurance": {
            "bhxh_8_percent": round(bhxh),
            "bhyt_1_5_percent": round(bhyt),
            "bhtn_1_percent": round(bhtn),
            "total_employee_insurance": total_insurance
        },
        "tax": {
            "income_before_tax": round(income_before_tax),
            "personal_deduction": PERSONAL_DEDUCTION_VND,
            "dependent_deduction": dependents * DEPENDENT_DEDUCTION_VND,
            "taxable_income": round(taxable_income),
            "personal_income_tax": pit_tax,
            "pit_brackets_breakdown": pit_brackets_detail
        },
        "total_employer_cost": total_employer_cost
    }

def calculate_net_to_gross(
    target_net_vnd: float,
    dependents: int = 0,
    custom_ins_base: float | None = None
) -> Dict[str, Any]:
    """Tìm kiếm Nhị phân (Binary Search) quy đổi chính xác từ Net sang Gross trong 35 bước."""
    low = target_net_vnd
    high = target_net_vnd * 2.5

    for _ in range(35):
        mid_gross = (low + high) / 2.0
        res = calculate_gross_to_net(mid_gross, dependents, custom_ins_base)
        if res["net_salary"] < target_net_vnd:
            low = mid_gross
        else:
            high = mid_gross

    return calculate_gross_to_net(round((low + high) / 2.0), dependents, custom_ins_base)
