from fastapi import APIRouter
from backend.app.services.salary_calculator import (
    SalaryCalculationInput,
    calculate_gross_to_net,
    calculate_net_to_gross,
)

router = APIRouter()

@router.post("/salary-calculator", summary="Tính toán Lương Gross <-> Net chuẩn biểu thuế Việt Nam")
async def calculate_salary(payload: SalaryCalculationInput):
    """
    Quy đổi lương 2 chiều Gross sang Net và Net sang Gross chuẩn Hà Nội (Vùng I),
    áp dụng mức giảm trừ gia cảnh và trần bảo hiểm hiện hành.
    """
    if payload.mode == "GROSS_TO_NET":
        result = calculate_gross_to_net(
            gross_vnd=payload.amount_vnd,
            dependents=payload.dependents_count,
            custom_ins_base=payload.insurance_base_custom_vnd,
        )
    else:
        result = calculate_net_to_gross(
            target_net_vnd=payload.amount_vnd,
            dependents=payload.dependents_count,
            custom_ins_base=payload.insurance_base_custom_vnd,
        )

    return {
        "success": True,
        "mode": payload.mode,
        "data": result
    }
