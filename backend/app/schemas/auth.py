from typing import Optional, List, Dict, Any
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field

class CandidateRegisterInput(BaseModel):
    email: EmailStr = Field(description="Email đăng ký của ứng viên")
    password: str = Field(min_length=6, description="Mật khẩu tối thiểu 6 ký tự")
    full_name: str = Field(min_length=2, description="Họ và tên ứng viên")
    phone: Optional[str] = Field(None, description="Số điện thoại")
    district_hanoi: Optional[str] = Field(None, description="Quận/Huyện đang cư trú tại Hà Nội")
    preferred_districts_hanoi: List[str] = Field(default_factory=list, description="Các quận mong muốn làm việc")
    desired_level: str = Field("JUNIOR", description="Cấp bậc hiện tại (INTERN, FRESHER, JUNIOR, MIDDLE, SENIOR, LEAD)")

class RecruiterRegisterInput(BaseModel):
    email: EmailStr = Field(description="Email doanh nghiệp")
    password: str = Field(min_length=6, description="Mật khẩu tối thiểu 6 ký tự")
    full_name: str = Field(min_length=2, description="Họ và tên người đại diện / HR")
    phone: str = Field(description="Số điện thoại liên hệ")
    company_name: str = Field(min_length=2, description="Tên công ty / doanh nghiệp")
    tax_code: str = Field(pattern=r"^(\d{10}(-\d{3})?|\d{13})$", description="Mã số thuế (10 hoặc 13 chữ số)")
    district_hanoi: str = Field(description="Quận/Huyện đặt trụ sở văn phòng tại Hà Nội")
    company_type: str = Field("PRODUCT", description="Loại hình: PRODUCT, OUTSOURCING, HYBRID, STARTUP")

class LoginInput(BaseModel):
    email: EmailStr = Field(description="Email đăng nhập")
    password: str = Field(description="Mật khẩu")

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: Dict[str, Any]

class UserProfileResponse(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: str
    phone: Optional[str] = None
    district_hanoi: Optional[str] = None
    profile_data: Optional[Dict[str, Any]] = None

class GoogleLoginInput(BaseModel):
    credential: str = Field(description="Google ID Token JWT hoặc Google Auth Token")
    role: Optional[str] = Field("CANDIDATE", description="CANDIDATE hoặc RECRUITER")

class ForgotPasswordInput(BaseModel):
    email: EmailStr = Field(description="Email tài khoản cần lấy lại mật khẩu")

class ResetPasswordInput(BaseModel):
    email: EmailStr = Field(description="Email tài khoản")
    otp: str = Field(min_length=6, max_length=6, description="Mã xác thực 6 số gửi qua email")
    new_password: str = Field(min_length=6, description="Mật khẩu mới tối thiểu 6 ký tự")

class MessageResponse(BaseModel):
    message: str
    success: bool = True

