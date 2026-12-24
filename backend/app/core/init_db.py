import asyncio
import sys
import os

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../")))
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")

from sqlalchemy import text
from backend.app.core.database import engine, Base, AsyncSessionLocal
import backend.app.models  # Nạp tất cả models vào Base.metadata
from backend.app.services.cv_template_service import seed_cv_templates
from backend.app.services.auth_service import seed_default_users

async def init_models():
    """Tạo DOMAIN vector, extensions và tất cả các bảng cơ sở dữ liệu nếu chưa tồn tại."""
    # 1. Tạo DOMAIN vector nếu chưa có
    async with engine.begin() as conn:
        print("[DB INIT] Đang kiểm tra DOMAIN vector...")
        await conn.execute(text("""
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'vector') THEN
                    CREATE DOMAIN vector AS float8[];
                END IF;
            END $$;
        """))

    # 2. Thử bật extension vector (transaction độc lập)
    try:
        async with engine.begin() as conn:
            await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
            print("[DB INIT] Extension vector: INSTALLED")
    except Exception:
        print("[DB INIT] Extension vector: Not available, using DOMAIN vector compatibility mode.")

    # 3. Thử bật extension pg_trgm (transaction độc lập)
    try:
        async with engine.begin() as conn:
            await conn.execute(text("CREATE EXTENSION IF NOT EXISTS pg_trgm;"))
            print("[DB INIT] Extension pg_trgm: INSTALLED")
    except Exception:
        print("[DB INIT] Extension pg_trgm: Bỏ qua.")

    # 4. Tạo toàn bộ bảng CSDL trong transaction sạch
    async with engine.begin() as conn:
        print("[DB INIT] Đang tạo toàn bộ các bảng trong CSDL...")
        await conn.run_sync(Base.metadata.create_all)
        await conn.execute(text("ALTER TABLE jobs ADD COLUMN IF NOT EXISTS deadline_at TIMESTAMPTZ;"))
        await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_jobs_status_deadline ON jobs (status, deadline_at);"))
        print("[DB INIT] Hoàn tất tạo cấu trúc bảng CSDL thành công!")

    # 5. Nạp dữ liệu mẫu
    async with AsyncSessionLocal() as session:
        print("[DB INIT] Đang nạp dữ liệu mẫu CV Templates...")
        await seed_cv_templates(session)
        print("[DB INIT] Đang nạp tài khoản demo (Candidate & Recruiter)...")
        await seed_default_users(session)
        print("[DB INIT] Hoàn tất nạp dữ liệu mẫu thành công 100%!")

if __name__ == "__main__":
    asyncio.run(init_models())
