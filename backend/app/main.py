from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.app.core.config import settings
from backend.app.api.v1.api import api_router

from contextlib import asynccontextmanager
from sqlalchemy import text
from backend.app.core.database import engine, Base, AsyncSessionLocal
import backend.app.models  # Nạp đầy đủ các ORM models
from backend.app.services.cv_template_service import seed_cv_templates
from backend.app.services.auth_service import seed_default_users
from backend.app.services.admin_service import seed_default_master_categories

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Khởi tạo bảng CSDL và extensions nếu chưa tồn tại
    try:
        # 1. Hỗ trợ DOMAIN vector tương thích PostgreSQL
        async with engine.begin() as conn:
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
        except Exception:
            pass

        # 3. Thử bật extension pg_trgm (transaction độc lập)
        try:
            async with engine.begin() as conn:
                await conn.execute(text("CREATE EXTENSION IF NOT EXISTS pg_trgm;"))
        except Exception:
            pass

        # 4. Tạo toàn bộ các bảng trong CSDL
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            # Bổ sung cột mới cho bảng interview_sessions (idempotent migration)
            alter_stmts = [
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS overall_score_10 DOUBLE PRECISION;",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS recommendation VARCHAR(40);",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS report_status VARCHAR(25) NOT NULL DEFAULT 'PENDING';",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS evaluation_report JSONB;",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS targeted_questions_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb;",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS hr_score_10 DOUBLE PRECISION;",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS hr_notes TEXT;",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS hr_decision VARCHAR(30);",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS hr_reviewed_at TIMESTAMPTZ;",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS proctoring_events JSONB NOT NULL DEFAULT '[]'::jsonb;",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS proctoring_risk_score INTEGER NOT NULL DEFAULT 0;",
                "ALTER TABLE interview_sessions ADD COLUMN IF NOT EXISTS integrity_status VARCHAR(25) NOT NULL DEFAULT 'CLEAN';",
            ]
            for stmt in alter_stmts:
                await conn.execute(text(stmt))
            print("[DB INIT] Hoàn tất tạo và đồng bộ toàn bộ bảng CSDL thành công!")

        # 5. Tự động nạp 10 mẫu CV TopCV & ATS, tài khoản demo và danh mục Master Admin
        async with AsyncSessionLocal() as session:
            await seed_cv_templates(session)
            await seed_default_users(session)
            await seed_default_master_categories(session)
            print("[DB INIT] Hoàn tất nạp dữ liệu mẫu ban đầu (Demo Users, CV Templates & Master Categories)!")
    except Exception as e:
        print(f"[DB INIT NOTICE]: {e}")
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Hệ thống tuyển dụng thông minh tích hợp sàng lọc CV và trợ lý phỏng vấn trực tuyến cho nhân lực CNTT tại Hà Nội.",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Cấu hình CORS cho Frontend kết nối
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Đăng ký routes
app.include_router(api_router, prefix="/api/v1")

# Mount thư mục lưu trữ tệp CV (phục vụ xem/tải trực tiếp file local)
import os
from fastapi.staticfiles import StaticFiles
os.makedirs("storage/uploads", exist_ok=True)
app.mount("/storage", StaticFiles(directory="storage"), name="storage")

@app.get("/")
async def root():
    return {
        "message": f"Chào mừng đến với {settings.PROJECT_NAME}",
        "docs": "/docs",
        "api_v1": "/api/v1/health"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app.main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)
