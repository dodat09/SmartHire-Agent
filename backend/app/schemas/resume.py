from typing import List, Optional
from pydantic import BaseModel, Field, EmailStr

class EducationItem(BaseModel):
    institution: str = Field(description="Tên trường đại học / học viện")
    degree: Optional[str] = Field(None, description="Bằng cấp / Chuyên ngành")
    graduation_year: Optional[int] = Field(None, description="Năm tốt nghiệp")

class ExperienceItem(BaseModel):
    company: str = Field(description="Tên công ty / tổ chức")
    role: str = Field(description="Vị trí đảm nhiệm")
    duration: Optional[str] = Field(None, description="Khoảng thời gian làm việc")
    key_achievements: List[str] = Field(default_factory=list, description="Thành tựu hoặc trách nhiệm chính")

class SkillSet(BaseModel):
    core: List[str] = Field(default_factory=list, description="Kỹ năng chuyên môn cốt lõi (VD: Python, Java)")
    secondary: List[str] = Field(default_factory=list, description="Kỹ năng bổ trợ / Tools (VD: Git, Docker, Agile)")

class CandidateProfileSchema(BaseModel):
    full_name: str = Field(description="Họ và tên ứng viên")
    email: Optional[EmailStr] = Field(None, description="Địa chỉ email")
    phone: Optional[str] = Field(None, description="Số điện thoại liên hệ")
    current_location: Optional[str] = Field(None, description="Địa chỉ hiện tại (Quận / Thành phố)")
    seniority_level: str = Field("Junior", description="Cấp độ kinh nghiệm: Intern, Fresher, Junior, Middle, Senior, Lead")
    total_years_experience: float = Field(0.0, description="Tổng số năm kinh nghiệm làm việc thực tế")
    skills: SkillSet = Field(default_factory=SkillSet, description="Danh mục kỹ năng")
    education: List[EducationItem] = Field(default_factory=list, description="Lịch sử học vấn")
    experience: List[ExperienceItem] = Field(default_factory=list, description="Lịch sử kinh nghiệm làm việc")
    summary: Optional[str] = Field(None, description="Tóm tắt ngắn gọn về hồ sơ năng lực")
