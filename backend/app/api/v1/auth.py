from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.database import get_db
from backend.app.models.user import User, CandidateProfile
from backend.app.models.company import Company
from backend.app.api.v1.deps import get_current_user
from backend.app.schemas.auth import (
    CandidateRegisterInput,
    RecruiterRegisterInput,
    LoginInput,
    TokenResponse,
    UserProfileResponse,
    GoogleLoginInput,
    ForgotPasswordInput,
    ResetPasswordInput,
    MessageResponse
)
from backend.app.services.auth_service import (
    register_candidate,
    register_recruiter,
    authenticate_user,
    authenticate_google,
    request_password_reset,
    reset_password_with_otp
)

router = APIRouter()

@router.post("/register/candidate", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, summary="Đăng ký tài khoản Ứng viên (Candidate)")
async def register_candidate_endpoint(
    data: CandidateRegisterInput,
    db: AsyncSession = Depends(get_db)
):
    """
    Tạo tài khoản ứng viên CNTT, tự động kích hoạt hồ sơ CandidateProfile
    và cấp quyền bật chế độ tìm việc tại Hà Nội.
    """
    result = await register_candidate(db, data)
    return result

@router.post("/register/recruiter", response_model=TokenResponse, status_code=status.HTTP_201_CREATED, summary="Đăng ký tài khoản Doanh nghiệp / HR (Recruiter)")
async def register_recruiter_endpoint(
    data: RecruiterRegisterInput,
    db: AsyncSession = Depends(get_db)
):
    """
    Tạo tài khoản Nhà tuyển dụng, khởi tạo hồ sơ Công ty kèm MST và tặng sẵn 20 Credits mở khóa CV.
    """
    result = await register_recruiter(db, data)
    return result

@router.post("/login", response_model=TokenResponse, summary="Đăng nhập tài khoản hệ thống")
async def login_endpoint(
    data: LoginInput,
    db: AsyncSession = Depends(get_db)
):
    """
    Xác thực đăng nhập bằng Email và Mật khẩu, trả về bộ Access Token (30 phút) và Refresh Token (7 ngày).
    """
    result = await authenticate_user(db, data.email, data.password)
    return result

@router.get("/me", response_model=UserProfileResponse, summary="Lấy thông tin tài khoản hiện tại")
async def get_my_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Trả về thông tin chi tiết của người dùng đang đăng nhập (bao gồm Profile ứng viên hoặc Công ty).
    """
    profile_data = None
    if current_user.role == "CANDIDATE":
        cand = await db.scalar(select(CandidateProfile).where(CandidateProfile.user_id == current_user.id))
        if cand:
            profile_data = {
                "current_level": cand.current_level,
                "is_job_searching": cand.is_job_searching,
                "preferred_districts_hanoi": cand.preferred_districts_hanoi,
                "profile_completeness": cand.profile_completeness,
            }
    elif current_user.role == "RECRUITER":
        comp = await db.scalar(select(Company).where(Company.recruiter_id == current_user.id))
        if comp:
            profile_data = {
                "company_id": str(comp.id),
                "company_name": comp.name,
                "is_verified": comp.is_verified,
                "cv_unlock_credits": comp.cv_unlock_credits,
                "district_hanoi": comp.district_hanoi,
            }

    return UserProfileResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        phone=current_user.phone,
        district_hanoi=current_user.district_hanoi,
        profile_data=profile_data
    )

@router.post("/google-login", response_model=TokenResponse, summary="Đăng nhập hoặc đăng ký nhanh bằng Google OAuth2")
async def google_login_endpoint(
    data: GoogleLoginInput,
    db: AsyncSession = Depends(get_db)
):
    """
    Xác thực Google ID Token. Nếu tài khoản chưa tồn tại, tự động tạo mới tài khoản
    Ứng viên (CANDIDATE) và trả về bộ Dual-JWT token.
    """
    result = await authenticate_google(db, data.credential, role=data.role or "CANDIDATE")
    return result

@router.post("/forgot-password", response_model=MessageResponse, summary="Yêu cầu gửi mã OTP đặt lại mật khẩu")
async def forgot_password_endpoint(
    data: ForgotPasswordInput,
    db: AsyncSession = Depends(get_db)
):
    """
    Tạo mã xác thực OTP 6 chữ số có thời hạn 15 phút và gửi về email người dùng.
    """
    result = await request_password_reset(db, data.email)
    return MessageResponse(
        message=result["message"],
        success=True
    )

@router.post("/reset-password", response_model=MessageResponse, summary="Xác thực OTP và đặt mật khẩu mới")
async def reset_password_endpoint(
    data: ResetPasswordInput,
    db: AsyncSession = Depends(get_db)
):
    """
    Kiểm tra mã OTP và cập nhật mật khẩu mới cho tài khoản.
    """
    result = await reset_password_with_otp(db, data.email, data.otp, data.new_password)
    return MessageResponse(
        message=result["message"],
        success=True
    )

@router.post("/logout", response_model=MessageResponse, summary="Đăng xuất khỏi hệ thống")
async def logout_endpoint():
    """
    Đăng xuất tài khoản, hủy phiên làm việc.
    """
    return MessageResponse(
        message="Đăng xuất thành công.",
        success=True
    )

