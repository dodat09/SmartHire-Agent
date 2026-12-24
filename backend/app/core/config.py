from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "Hệ Thống Tuyển Dụng Thông Minh AI - Hà Nội IT"
    VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    PORT: int = 8000
    HOST: str = "0.0.0.0"

    # Database & Cache
    DATABASE_URL: str = "postgresql+asyncpg://postgres:password123@localhost:5433/ai_recruitment_hn"
    REDIS_URL: str = "redis://localhost:6379/0"
    
    # AI / LLM / Voice Pipeline
    AI_PROVIDER: str = "gemini"
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-3.5-flash"
    OPENAI_API_KEY: Optional[str] = None
    GROQ_API_KEY: Optional[str] = None
    # Model riêng cho phòng phỏng vấn thời gian thực (ưu tiên độ trễ thấp; gemini-3.5-flash đo được ~32s/lượt)
    INTERVIEW_LLM_MODEL: str = "gemini-3.5-flash-lite,gemini-3.1-flash-lite"
    INTERVIEW_LLM_TIMEOUT_SEC: float = 8.0
    # Model Groq dự phòng khi Gemini lỗi (để rỗng nếu chỉ muốn dùng Gemini)
    INTERVIEW_GROQ_MODEL: str = "openai/gpt-oss-120b,openai/gpt-oss-20b"

    # Chatbot: chuỗi model Gemini (phân tách dấu phẩy), Groq dự phòng (để trống = chỉ dùng Gemini)
    CHATBOT_LLM_MODEL: str = "gemini-3.5-flash-lite,gemini-3.1-flash-lite"
    CHATBOT_LLM_TIMEOUT_SEC: float = 8.0
    CHATBOT_GROQ_MODEL: str = "openai/gpt-oss-120b,openai/gpt-oss-20b"
    TTS_VOICE_NAME: str = "vi-VN-NamMinhNeural"
    LLM_MODEL_NAME: str = "gemini-3.5-flash"
    EMBEDDING_MODEL_NAME: str = "text-embedding-3-small"

    # Storage (Local & Supabase Cloud Storage)
    UPLOAD_DIR: str = "./storage/uploads"
    STORAGE_PROVIDER: str = "LOCAL"
    SUPABASE_URL: Optional[str] = None
    SUPABASE_KEY: Optional[str] = None
    SUPABASE_BUCKET_NAME: str = "cv-storage"

    # Security & Authentication (Dual-JWT)
    JWT_SECRET: str = "smarthire-secret-key-hanoi-recruitment-2026-super-secure"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 giờ cho môi trường phát triển & demo
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Email / Gmail SMTP Configuration
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM_EMAIL: Optional[str] = None
    SMTP_FROM_NAME: str = "SmartHire - Tuyển Dụng AI Hà Nội"
    SMTP_TLS: bool = True
    FRONTEND_URL: str = "http://localhost:3000"

    # Aliases for convenience in .env
    GMAIL_USER: Optional[str] = None
    GMAIL_APP_PASSWORD: Optional[str] = None
    GMAIL_KEY: Optional[str] = None

    @property
    def email_sender(self) -> Optional[str]:
        return self.SMTP_FROM_EMAIL or self.SMTP_USER or self.GMAIL_USER

    @property
    def email_user(self) -> Optional[str]:
        return self.SMTP_USER or self.GMAIL_USER

    @property
    def email_password(self) -> Optional[str]:
        return self.SMTP_PASSWORD or self.GMAIL_APP_PASSWORD or self.GMAIL_KEY

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
