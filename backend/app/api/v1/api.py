from fastapi import APIRouter
from backend.app.api.v1.health import router as health_router
from backend.app.api.v1.tools import router as tools_router
from backend.app.api.v1.jobs import router as jobs_router
from backend.app.api.v1.companies import router as companies_router
from backend.app.api.v1.messages import router as messages_router
from backend.app.api.v1.auth import router as auth_router
from backend.app.api.v1.cv_builder import router as cv_builder_router
from backend.app.api.v1.candidate import router as candidate_router
from backend.app.api.v1.studio import router as studio_router
from backend.app.api.v1.cv_template import router as cv_template_router
from backend.app.api.v1.notifications import router as notifications_router
from backend.app.api.v1.chat import router as chat_router
from backend.app.api.v1.recommendations import router as recommendations_router
from backend.app.api.v1.admin import router as admin_router
from backend.app.modules.ai_interviewer.ws_router import router as interview_router

api_router = APIRouter()
api_router.include_router(health_router, prefix="", tags=["System"])
api_router.include_router(tools_router, prefix="/tools", tags=["Tools"])
api_router.include_router(jobs_router, prefix="/jobs", tags=["Jobs"])
api_router.include_router(companies_router, prefix="/companies", tags=["Companies"])
api_router.include_router(messages_router, prefix="/messages", tags=["Direct Messaging (HR <-> Candidate)"])
api_router.include_router(auth_router, prefix="/auth", tags=["Authentication"])
api_router.include_router(cv_builder_router, prefix="/cv-builder", tags=["CV Builder"])
api_router.include_router(cv_template_router, prefix="/cv-templates", tags=["CV Templates"])
api_router.include_router(candidate_router, prefix="/candidate", tags=["Candidate Portal"])
api_router.include_router(recommendations_router, prefix="/recommendations", tags=["Recommendations"])
api_router.include_router(studio_router, prefix="/studio", tags=["SmartHire Studio ATS"])
api_router.include_router(admin_router, prefix="/admin", tags=["System Admin"])
api_router.include_router(notifications_router, prefix="", tags=["Notifications"])
api_router.include_router(chat_router, prefix="", tags=["AI Chatbot"])
api_router.include_router(interview_router, prefix="", tags=["AI Interviewer & Voice Pipeline"])


