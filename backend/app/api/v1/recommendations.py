from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.api.v1.deps import require_role
from backend.app.core.database import get_db
from backend.app.models.user import User
from backend.app.services.recommendation_service import (
    delete_recommendation_feedback,
    submit_recommendation_feedback,
)

router = APIRouter()


class RecommendationFeedbackRequest(BaseModel):
    job_id: UUID
    feedback_type: str = Field(..., description="THUMBS_UP | THUMBS_DOWN | DISMISS")
    reason: Optional[str] = Field(None, max_length=100)
    resume_id: Optional[UUID] = None


@router.post("/feedback", summary="Gửi phản hồi chất lượng gợi ý việc làm")
async def create_or_update_feedback(
    payload: RecommendationFeedbackRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
):
    result = await submit_recommendation_feedback(
        db=db,
        candidate_id=current_user.id,
        job_id=payload.job_id,
        feedback_type=payload.feedback_type,
        reason=payload.reason,
        resume_id=payload.resume_id,
    )
    return {"success": True, "data": result}


@router.delete("/feedback/{job_id}", summary="Hoàn tác phản hồi gợi ý việc làm (Undo)")
async def remove_feedback(
    job_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("CANDIDATE", "ADMIN")),
):
    result = await delete_recommendation_feedback(
        db=db,
        candidate_id=current_user.id,
        job_id=job_id,
    )
    return {"success": True, "data": result}

