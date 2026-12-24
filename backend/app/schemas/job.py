from typing import List, Optional
from pydantic import BaseModel, Field

class SalaryRange(BaseModel):
    min: Optional[int] = Field(None, description="Mức lương tối thiểu")
    max: Optional[int] = Field(None, description="Mức lương tối đa")
    currency: str = Field("VND", description="Đơn vị tiền tệ (VND/USD)")

class JobRequirementSchema(BaseModel):
    title: str = Field(description="Tiêu đề vị trí tuyển dụng")
    location: str = Field(description="Địa điểm làm việc cụ thể tại Hà Nội (VD: Cầu Giấy, Hoà Lạc)")
    working_mode: str = Field("Onsite", description="Hình thức: Onsite, Hybrid, Remote")
    min_years_experience: float = Field(0.0, description="Số năm kinh nghiệm tối thiểu yêu cầu")
    seniority: str = Field("Junior", description="Cấp bậc: Intern, Fresher, Junior, Middle, Senior, Lead")
    must_have_skills: List[str] = Field(description="Các kỹ năng chuyên môn bắt buộc phải có")
    nice_to_have_skills: List[str] = Field(default_factory=list, description="Các kỹ năng ưu tiên / điểm cộng")
    salary_range: Optional[SalaryRange] = None
    description: Optional[str] = Field(None, description="Chi tiết mô tả công việc (JD gốc)")
