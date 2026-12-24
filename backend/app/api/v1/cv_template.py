from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.database import get_db
from backend.app.schemas.cv_template import CVTemplateResponse, CVTemplateCreate
from backend.app.services.cv_template_service import (
    get_all_templates,
    get_template_by_code,
    seed_cv_templates
)

router = APIRouter()

@router.get("", response_model=List[CVTemplateResponse], summary="Lấy danh sách các mẫu CV (Template Gallery)")
async def list_templates(
    style: Optional[str] = Query(None, description="Lọc theo style: simple, impressive, professional, harvard"),
    category: Optional[str] = Query(None, description="Lọc theo ngành nghề: developer, sales, accountant, marketing, hr, design, fresher"),
    db: AsyncSession = Depends(get_db)
):
    templates = await get_all_templates(db, style=style, category=category)
    return templates

@router.get("/{code}", response_model=Optional[CVTemplateResponse], summary="Xem chi tiết mẫu CV theo mã code")
async def get_template(
    code: str,
    db: AsyncSession = Depends(get_db)
):
    tpl = await get_template_by_code(db, code)
    return tpl

@router.post("/seed", response_model=List[CVTemplateResponse], summary="Seed dữ liệu 10 mẫu CV chuẩn TopCV & ATS")
async def seed_templates(
    db: AsyncSession = Depends(get_db)
):
    templates = await seed_cv_templates(db)
    return templates
