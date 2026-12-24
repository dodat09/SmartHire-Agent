import jwt
import bcrypt
from datetime import datetime, timedelta, timezone
from typing import Dict, Any, Optional
from uuid import UUID
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.models.user import User, CandidateProfile
from backend.app.models.company import Company
from backend.app.schemas.auth import CandidateRegisterInput, RecruiterRegisterInput

def hash_password(password: str) -> str:
    """Băm mật khẩu sử dụng thư viện bcrypt chuẩn an toàn."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """So khớp mật khẩu văn bản thường với chuỗi băm."""
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False

def create_jwt_token(data: Dict[str, Any], expires_delta: timedelta) -> str:
    """Sinh JWT token có thời hạn xác thực."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + expires_delta
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)

def create_access_token(user_id: UUID, role: str, email: str) -> str:
    return create_jwt_token(
        data={"sub": str(user_id), "role": role, "email": email, "type": "access"},
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )

def create_refresh_token(user_id: UUID) -> str:
    return create_jwt_token(
        data={"sub": str(user_id), "type": "refresh"},
        expires_delta=timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    )

def decode_token(token: str) -> Dict[str, Any]:
    """Giải mã và kiểm tra tính hợp lệ của JWT token."""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại."
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token xác thực không hợp lệ."
        )

async def register_candidate(db: AsyncSession, data: CandidateRegisterInput) -> Dict[str, Any]:
    """Luồng đăng ký Ứng viên (Candidate Onboarding theo Rule AUTH-01)."""
    # 1. Kiểm tra trùng lặp email
    existing_user = await db.scalar(select(User).where(User.email == data.email.lower()))
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email này đã được sử dụng trên hệ thống."
        )

    # 2. Tạo bản ghi User
    new_user = User(
        email=data.email.lower(),
        password_hash=hash_password(data.password),
        full_name=data.full_name,
        role="CANDIDATE",
        phone=data.phone,
        district_hanoi=data.district_hanoi,
        is_active=True,
    )
    db.add(new_user)
    await db.flush()

    # 3. Tạo CandidateProfile mở rộng
    profile = CandidateProfile(
        user_id=new_user.id,
        current_level=data.desired_level,
        preferred_districts_hanoi=data.preferred_districts_hanoi,
        is_job_searching=True,
        allow_recruiter_search=True,
        blocked_company_ids=[],
        profile_completeness=40,
    )
    db.add(profile)
    await db.commit()
    await db.refresh(new_user)

    # 4. Sinh bộ Token kép
    access_token = create_access_token(new_user.id, new_user.role, new_user.email)
    refresh_token = create_refresh_token(new_user.id)

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": str(new_user.id),
            "email": new_user.email,
            "full_name": new_user.full_name,
            "role": new_user.role,
            "district_hanoi": new_user.district_hanoi,
        }
    }

async def register_recruiter(db: AsyncSession, data: RecruiterRegisterInput) -> Dict[str, Any]:
    """Luồng đăng ký Nhà tuyển dụng Doanh nghiệp (Recruiter Onboarding theo Rule AUTH-01)."""
    # 1. Kiểm tra trùng lặp email
    existing_user = await db.scalar(select(User).where(User.email == data.email.lower()))
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email doanh nghiệp này đã được đăng ký."
        )

    # 2. Tạo User RECRUITER
    new_user = User(
        email=data.email.lower(),
        password_hash=hash_password(data.password),
        full_name=data.full_name,
        role="RECRUITER",
        phone=data.phone,
        district_hanoi=data.district_hanoi,
        is_active=True,
    )
    db.add(new_user)
    await db.flush()

    # 3. Tạo hồ sơ Công ty kèm 20 Credits mở khóa CV
    company = Company(
        recruiter_id=new_user.id,
        name=data.company_name,
        tax_code=data.tax_code,
        district_hanoi=data.district_hanoi,
        company_type=data.company_type,
        cv_unlock_credits=20,  # 20 điểm tín dụng miễn phí khởi tạo
        is_verified=False,     # Chờ duyệt E-KYC
    )
    db.add(company)
    await db.commit()
    await db.refresh(new_user)

    # 4. Sinh bộ Token kép
    access_token = create_access_token(new_user.id, new_user.role, new_user.email)
    refresh_token = create_refresh_token(new_user.id)

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": {
            "id": str(new_user.id),
            "email": new_user.email,
            "full_name": new_user.full_name,
            "role": new_user.role,
            "company_id": str(company.id),
            "company_name": company.name,
            "cv_unlock_credits": company.cv_unlock_credits,
        }
    }

async def authenticate_user(db: AsyncSession, email: str, password: str) -> Dict[str, Any]:
    """Đăng nhập chung cho toàn hệ sinh thái TopCV Clone."""
    user = await db.scalar(select(User).where(User.email == email.lower()))
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email hoặc mật khẩu không chính xác."
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản hiện đang bị tạm khóa."
        )

    access_token = create_access_token(user.id, user.role, user.email)
    refresh_token = create_refresh_token(user.id)

    user_info: Dict[str, Any] = {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "district_hanoi": user.district_hanoi,
    }

    if user.role == "RECRUITER":
        company = await db.scalar(select(Company).where(Company.recruiter_id == user.id))
        if company:
            user_info["company_id"] = str(company.id)
            user_info["company_name"] = company.name
            user_info["cv_unlock_credits"] = company.cv_unlock_credits

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": user_info
    }

import random

# Bộ nhớ lưu trữ OTP tạm thời cho luồng Quên mật khẩu
PASSWORD_RESET_OTPS: Dict[str, Dict[str, Any]] = {}

async def authenticate_google(db: AsyncSession, credential: str, role: str = "CANDIDATE") -> Dict[str, Any]:
    """Xác thực hoặc tự động tạo tài khoản thông qua Google OAuth2 ID Token."""
    payload = None
    try:
        payload = jwt.decode(credential, options={"verify_signature": False})
    except Exception:
        try:
            import base64, json
            parts = credential.split(".")
            if len(parts) >= 2:
                payload_segment = parts[1]
                padding = "=" * ((4 - len(payload_segment) % 4) % 4)
                decoded_bytes = base64.urlsafe_b64decode(payload_segment + padding)
                payload = json.loads(decoded_bytes.decode("utf-8"))
        except Exception:
            pass

    # Hỗ trợ JSON trực tiếp hoặc gọi Google userinfo API nếu credential là OAuth Access Token
    if not payload or not payload.get("email"):
        try:
            import json
            payload = json.loads(credential)
        except Exception:
            pass

    if not payload or not payload.get("email"):
        try:
            import httpx
            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.get(
                    "https://www.googleapis.com/oauth2/v3/userinfo",
                    headers={"Authorization": f"Bearer {credential}"}
                )
                if res.status_code == 200:
                    payload = res.json()
        except Exception:
            pass

    if not payload:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã định danh Google ID Token không hợp lệ."
        )

    email = payload.get("email")
    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tài khoản Google không cung cấp địa chỉ email hợp lệ."
        )
    email = email.lower().strip()
    full_name = payload.get("name") or email.split("@")[0]
    picture = payload.get("picture")

    # 1. Tìm tài khoản trong cơ sở dữ liệu
    user = await db.scalar(select(User).where(User.email == email))

    # 2. Nếu chưa có, tự động tạo tài khoản CANDIDATE mới
    if not user:
        random_pass = f"GoogleOAuth_{email}_{random.randint(100000, 999999)}"
        user = User(
            email=email,
            password_hash=hash_password(random_pass),
            full_name=full_name,
            role=role if role in ["CANDIDATE", "RECRUITER"] else "CANDIDATE",
            is_active=True,
        )
        db.add(user)
        await db.flush()

        profile = CandidateProfile(
            user_id=user.id,
            avatar_url=picture,
            current_level="JUNIOR",
            is_job_searching=True,
            allow_recruiter_search=True,
            blocked_company_ids=[],
            profile_completeness=40,
        )
        db.add(profile)
        await db.commit()
        await db.refresh(user)

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản này hiện đang bị tạm khóa."
        )

    # 3. Sinh bộ token JWT kép
    access_token = create_access_token(user.id, user.role, user.email)
    refresh_token = create_refresh_token(user.id)

    user_info: Dict[str, Any] = {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "district_hanoi": user.district_hanoi,
    }

    if user.role == "RECRUITER":
        company = await db.scalar(select(Company).where(Company.recruiter_id == user.id))
        if company:
            user_info["company_id"] = str(company.id)
            user_info["company_name"] = company.name
            user_info["cv_unlock_credits"] = company.cv_unlock_credits

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": user_info
    }

async def request_password_reset(db: AsyncSession, email: str) -> Dict[str, Any]:
    """Gửi yêu cầu đặt lại mật khẩu và sinh mã OTP 6 số (thời hạn 15 phút)."""
    clean_email = email.strip().lower()
    user = await db.scalar(select(User).where(User.email == clean_email))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy tài khoản với địa chỉ email này."
        )

    # Sinh mã OTP 6 chữ số ngẫu nhiên
    otp = f"{random.randint(100000, 999999)}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)
    PASSWORD_RESET_OTPS[clean_email] = {
        "otp": otp,
        "expires_at": expires_at
    }

    print(f"\n[AUTH DEV OTP] Mã xác thực đặt lại mật khẩu cho {clean_email} là: {otp} (Hiệu lực 15 phút)\n")

    return {
        "message": f"Mã xác thực OTP đã được gửi đến email {clean_email} (có hiệu lực trong 15 phút).",
        "dev_otp": otp,
        "success": True
    }

async def reset_password_with_otp(db: AsyncSession, email: str, otp: str, new_password: str) -> Dict[str, Any]:
    """Xác thực mã OTP và cập nhật mật khẩu mới cho người dùng."""
    clean_email = email.strip().lower()
    record = PASSWORD_RESET_OTPS.get(clean_email)
    
    if not record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Yêu cầu đặt lại mật khẩu không tồn tại hoặc đã hết hạn. Vui lòng gửi lại yêu cầu."
        )

    if datetime.now(timezone.utc) > record["expires_at"]:
        PASSWORD_RESET_OTPS.pop(clean_email, None)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã OTP đã hết thời hạn hiệu lực (15 phút). Vui lòng yêu cầu mã mới."
        )

    if record["otp"] != otp.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã xác thực OTP không chính xác."
        )

    user = await db.scalar(select(User).where(User.email == clean_email))
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tài khoản người dùng không còn tồn tại."
        )

    user.password_hash = hash_password(new_password)
    await db.commit()

    PASSWORD_RESET_OTPS.pop(clean_email, None)

    return {
        "message": "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay với mật khẩu mới.",
        "success": True
    }

async def seed_default_users(db: AsyncSession) -> None:
    """Tạo sẵn tài khoản demo Ứng viên & Nhà tuyển dụng nếu chưa có trong DB."""
    try:
        # 1. Demo Candidate
        candidate_email = "candidate@smarthire.vn"
        existing_candidate = await db.scalar(select(User).where(User.email == candidate_email))
        if not existing_candidate:
            user_c = User(
                email=candidate_email,
                password_hash=hash_password("password123"),
                full_name="Nguyễn Văn An",
                role="CANDIDATE",
                phone="0987654321",
                district_hanoi="Cầu Giấy",
                is_active=True,
            )
            db.add(user_c)
            await db.flush()
            profile = CandidateProfile(
                user_id=user_c.id,
                headline_title="Junior Python & Backend Developer",
                current_level="JUNIOR",
                desired_salary_min=18,
                desired_work_modes=["HYBRID", "ONSITE"],
                preferred_districts_hanoi=["Cầu Giấy", "Nam Từ Liêm"],
                is_job_searching=True,
                allow_recruiter_search=True,
                blocked_company_ids=[],
                profile_completeness=85,
            )
            db.add(profile)

        # 2. Demo Recruiter
        recruiter_email = "hr@techcombank.com.vn"
        existing_recruiter = await db.scalar(select(User).where(User.email == recruiter_email))
        if not existing_recruiter:
            user_r = User(
                email=recruiter_email,
                password_hash=hash_password("password123"),
                full_name="Trần Thị Mai (HR Techcombank)",
                role="RECRUITER",
                phone="0912345678",
                district_hanoi="Hoàn Kiếm",
                is_active=True,
            )
            db.add(user_r)
            await db.flush()
            company = Company(
                recruiter_id=user_r.id,
                name="Ngân hàng TMCP Kỹ thương Việt Nam (Techcombank)",
                tax_code="0100230800",
                district_hanoi="Hoàn Kiếm",
                company_type="FINTECH",
                cv_unlock_credits=50,
                is_verified=True,
            )
            db.add(company)

        # 3. Demo System Admin
        admin_email = "admin@smarthire.vn"
        existing_admin = await db.scalar(select(User).where(User.email == admin_email))
        if not existing_admin:
            user_a = User(
                email=admin_email,
                password_hash=hash_password("Admin@123456"),
                full_name="Quản trị viên Hệ thống SmartHire",
                role="ADMIN",
                phone="0900000001",
                district_hanoi="Cầu Giấy",
                is_active=True,
            )
            db.add(user_a)

        await db.commit()
    except Exception as e:
        await db.rollback()
        print(f"[AUTH SEED ERROR]: {e}")


