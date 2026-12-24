import uuid
from datetime import timedelta
import pytest
from fastapi import HTTPException
from backend.app.services.auth_service import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
    create_jwt_token,
)

def test_password_hashing():
    raw_pass = "SecurePass123!@#"
    hashed = hash_password(raw_pass)
    assert hashed != raw_pass
    assert verify_password(raw_pass, hashed) is True
    assert verify_password("WrongPassword", hashed) is False

def test_jwt_generation_and_decoding():
    user_id = uuid.uuid4()
    email = "candidate@example.com"
    role = "CANDIDATE"

    token = create_access_token(user_id, role, email)
    payload = decode_token(token)

    assert payload["sub"] == str(user_id)
    assert payload["email"] == email
    assert payload["role"] == role
    assert payload["type"] == "access"
    assert "exp" in payload

def test_jwt_expired_token():
    # Token hết hạn ngay lập tức (-1 giây)
    expired_token = create_jwt_token(
        data={"sub": str(uuid.uuid4()), "role": "GUEST"},
        expires_delta=timedelta(seconds=-10)
    )
    with pytest.raises(HTTPException) as exc_info:
        decode_token(expired_token)
    assert exc_info.value.status_code == 401
    assert "hết hạn" in exc_info.value.detail.lower()

from backend.app.services.auth_service import PASSWORD_RESET_OTPS, reset_password_with_otp
from backend.app.models.user import User
from unittest.mock import AsyncMock
from datetime import datetime, timezone

@pytest.mark.anyio
async def test_otp_reset_password_flow():
    email = "test_reset@smarthire.vn"
    otp = "654321"
    new_pass = "BrandNewPass999!@"
    
    # Giả lập mã OTP còn hạn
    PASSWORD_RESET_OTPS[email] = {
        "otp": otp,
        "expires_at": datetime.now(timezone.utc) + timedelta(minutes=15)
    }

    # Mock user và session
    mock_user = User(id=uuid.uuid4(), email=email, password_hash=hash_password("OldPass123"), full_name="User Test")
    mock_db = AsyncMock()
    mock_db.scalar.return_value = mock_user

    # 1. Nhập sai OTP -> phải báo lỗi 400
    with pytest.raises(HTTPException) as exc_wrong:
        await reset_password_with_otp(mock_db, email, "000000", new_pass)
    assert exc_wrong.value.status_code == 400
    assert "không chính xác" in exc_wrong.value.detail

    # 2. Nhập đúng OTP -> thành công và cập nhật mật khẩu mới
    res = await reset_password_with_otp(mock_db, email, otp, new_pass)
    assert res["success"] is True
    assert verify_password(new_pass, mock_user.password_hash) is True
    # OTP đã được xóa sau khi dùng
    assert email not in PASSWORD_RESET_OTPS

