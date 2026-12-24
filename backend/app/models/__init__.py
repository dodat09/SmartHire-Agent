from backend.app.core.database import Base
from backend.app.models.user import User, CandidateProfile
from backend.app.models.company import Company, RecruitmentCampaign
from backend.app.models.job import Job, SavedJob, RecommendationFeedback
from backend.app.models.resume import Resume, ResumeViewAndUnlock
from backend.app.models.cv_builder import CVBuilderDocument
from backend.app.models.application import Application
from backend.app.models.cv_template import CVTemplate
from backend.app.models.notification import Notification
from backend.app.models.chatbot import KnowledgeChunk, ChatSession, ChatMessage
from backend.app.models.interview import InterviewSession, InterviewTurn
from backend.app.models.admin import MasterCategory, AdminAuditLog
from backend.app.models.messaging import DirectConversation, DirectMessage

__all__ = [
    "Base",
    "User",
    "CandidateProfile",
    "Company",
    "RecruitmentCampaign",
    "Job",
    "SavedJob",
    "RecommendationFeedback",
    "Resume",
    "ResumeViewAndUnlock",
    "CVBuilderDocument",
    "Application",
    "CVTemplate",
    "Notification",
    "KnowledgeChunk",
    "ChatSession",
    "ChatMessage",
    "InterviewSession",
    "InterviewTurn",
    "MasterCategory",
    "AdminAuditLog",
    "DirectConversation",
    "DirectMessage",
]
