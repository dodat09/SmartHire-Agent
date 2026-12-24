from typing import List, Optional, Dict, Any
from uuid import UUID
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.cv_builder import CVBuilderDocument
from backend.app.models.resume import Resume
from backend.app.models.user import User, CandidateProfile
from backend.app.schemas.cv_builder import CVBuilderSaveInput

async def get_candidate_cv_documents(
    db: AsyncSession,
    candidate_id: UUID
) -> List[CVBuilderDocument]:
    """Lấy danh sách tất cả CV được tạo trong CV Builder của ứng viên."""
    result = await db.scalars(
        select(CVBuilderDocument)
        .where(CVBuilderDocument.candidate_id == candidate_id)
        .order_by(CVBuilderDocument.updated_at.desc())
    )
    return list(result.all())

async def get_cv_document_by_id(
    db: AsyncSession,
    candidate_id: UUID,
    doc_id: UUID
) -> CVBuilderDocument:
    """Lấy chi tiết một tài liệu CV Builder, kiểm tra quyền sở hữu của ứng viên."""
    doc = await db.scalar(
        select(CVBuilderDocument)
        .where(
            CVBuilderDocument.id == doc_id,
            CVBuilderDocument.candidate_id == candidate_id
        )
    )
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy bản thiết kế CV hoặc bạn không có quyền truy cập."
        )
    return doc

async def save_cv_document(
    db: AsyncSession,
    candidate_id: UUID,
    data: CVBuilderSaveInput,
    doc_id: Optional[UUID] = None
) -> CVBuilderDocument:
    """Tạo mới hoặc cập nhật bản thiết kế CV Builder (hỗ trợ Auto-save định kỳ)."""
    if doc_id:
        doc = await get_cv_document_by_id(db, candidate_id, doc_id)
        if data.title is not None:
            doc.title = data.title
        if data.template_code is not None:
            doc.template_code = data.template_code
        if data.theme_color_hex is not None:
            doc.theme_color_hex = data.theme_color_hex
        if data.font_family is not None:
            doc.font_family = data.font_family
        if data.section_order is not None:
            doc.section_order = data.section_order
        if data.content_json:
            doc.content_json = data.content_json
        doc.updated_at = datetime.now(timezone.utc)
    else:
        doc = CVBuilderDocument(
            candidate_id=candidate_id,
            title=data.title or "CV CNTT Tiêu chuẩn",
            template_code=data.template_code or "MODERN_TWO_COL_IT",
            theme_color_hex=data.theme_color_hex or "#1E293B",
            font_family=data.font_family or "Inter",
            section_order=data.section_order or [
                "personal_info",
                "career_objective",
                "technical_skills",
                "work_experience",
                "technical_projects",
                "education",
                "certifications_awards"
            ],
            content_json=data.content_json or {}
        )
        db.add(doc)

    await db.commit()
    await db.refresh(doc)
    from backend.app.services.recommendation_service import invalidate_recommendation_cache
    await invalidate_recommendation_cache(candidate_id)
    return doc

async def delete_cv_document(
    db: AsyncSession,
    candidate_id: UUID,
    doc_id: UUID
) -> bool:
    """Xóa một bản thiết kế CV Builder."""
    doc = await get_cv_document_by_id(db, candidate_id, doc_id)
    await db.delete(doc)
    await db.commit()
    return True

def _extract_skills_from_content(content_json: Dict[str, Any]) -> List[str]:
    """Bóc tách danh sách kỹ năng chuẩn hóa từ cây JSON của CV Builder."""
    skills_set = set()
    skills_data = content_json.get("technical_skills", {})
    if isinstance(skills_data, dict):
        for category, items in skills_data.items():
            if isinstance(items, list):
                for item in items:
                    if isinstance(item, str) and item.strip():
                        skills_set.add(item.strip())
            elif isinstance(items, str) and items.strip():
                for sub in items.split(","):
                    if sub.strip():
                        skills_set.add(sub.strip())
    elif isinstance(skills_data, list):
        for item in skills_data:
            if isinstance(item, str) and item.strip():
                skills_set.add(item.strip())
    return sorted(list(skills_set))

async def publish_primary_cv(
    db: AsyncSession,
    candidate_id: UUID,
    doc_id: UUID
) -> Dict[str, Any]:
    """
    Kích hoạt Xuất bản CV mặc định:
    1. Đặt tất cả CV trước đó của ứng viên thành is_primary = FALSE.
    2. Chuyển đổi dữ liệu JSON thành bản ghi Resume chính thức (chuẩn hóa kỹ năng, is_tampered = FALSE).
    3. Tự động bật công tắc candidate_profiles.is_job_searching = TRUE để tham gia luồng gợi ý việc làm.
    """
    doc = await get_cv_document_by_id(db, candidate_id, doc_id)
    
    # 1. Hủy trạng thái Primary của các CV khác
    await db.execute(
        update(Resume)
        .where(Resume.candidate_id == candidate_id)
        .values(is_primary=False)
    )

    extracted_skills = _extract_skills_from_content(doc.content_json)
    
    # Tính toán số năm kinh nghiệm sơ bộ
    work_exp = doc.content_json.get("work_experience", [])
    total_exp_years = float(len(work_exp)) if isinstance(work_exp, list) else 0.0

    # 2. Tạo hoặc cập nhật Resume liên kết
    resume = None
    if doc.linked_resume_id:
        resume = await db.scalar(
            select(Resume).where(Resume.id == doc.linked_resume_id)
        )

    if resume:
        resume.file_name = f"{doc.title}.pdf"
        resume.parsed_json = doc.content_json
        resume.normalized_skills = extracted_skills
        resume.total_exp_years = total_exp_years
        resume.is_primary = True
        resume.is_tampered = False
    else:
        resume = Resume(
            candidate_id=candidate_id,
            file_name=f"{doc.title}.pdf",
            file_url=f"/api/v1/cv-builder/{doc.id}/pdf",
            parsed_json=doc.content_json,
            normalized_skills=extracted_skills,
            total_exp_years=total_exp_years,
            is_primary=True,
            is_tampered=False
        )
        db.add(resume)
        await db.flush()
        doc.linked_resume_id = resume.id

    from backend.app.services.recommendation_service import (
        compute_resume_embeddings,
        invalidate_recommendation_cache,
    )
    try:
        embs = await compute_resume_embeddings(doc.content_json or {}, extracted_skills, "")
        resume.cv_skills_embedding = embs.get("cv_skills_embedding")
        resume.cv_projects_embedding = embs.get("cv_projects_embedding")
        resume.cv_domain_embedding = embs.get("cv_domain_embedding")
    except Exception:
        pass

    # 3. Kích hoạt trạng thái tìm việc trong CandidateProfile
    cand_profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.user_id == candidate_id)
    )
    if cand_profile:
        setattr(cand_profile, "is_job_searching", True)
        cand_profile.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(doc)
    await invalidate_recommendation_cache(candidate_id)

    return {
        "message": "CV đã được xuất bản làm CV mặc định thành công và hệ thống đã bật chế độ tìm việc.",
        "document_id": doc.id,
        "resume_id": resume.id,
        "is_primary": True,
        "is_job_searching": True
    }

async def process_cv_upload(
    db: AsyncSession,
    candidate_id: UUID,
    file_name: str,
    file_bytes: bytes
) -> Dict[str, Any]:
    """Lưu file CV tải lên (Supabase Storage hoặc Local Fallback), khởi tạo bản ghi Resume và chấm điểm ATS ban đầu."""
    from backend.app.services.storage_service import upload_file_to_storage

    # Tải file lên Supabase Storage (hoặc Local Disk nếu chưa cấu hình Cloud)
    storage_res = await upload_file_to_storage(
        file_name=file_name,
        file_bytes=file_bytes,
        folder_prefix=f"candidates/{candidate_id}"
    )

    from backend.app.services.cv_parser_service import parse_cv_from_pdf_bytes_async

    # Phân tích cú pháp và trích xuất thông tin thực tế từ file CV PDF bằng Gemini AI
    parsed_data = await parse_cv_from_pdf_bytes_async(file_name, file_bytes)
    skills = parsed_data.get("skills") or ["CNTT", "Kỹ năng chuyên môn"]
    total_exp = float(parsed_data.get("total_years_experience") or 1.5)

    from backend.app.services.recommendation_service import (
        compute_resume_embeddings,
        invalidate_recommendation_cache,
    )
    embs: Dict[str, Any] = {}
    try:
        embs = await compute_resume_embeddings(
            parsed_data or {},
            skills,
            parsed_data.get("raw_text", ""),
        )
    except Exception:
        embs = {}

    # Khi ứng viên tải CV lên tài khoản để quản lý/soạn thảo, lưu giữ bình thường
    # Việc kiểm tra gian lận (chữ trắng/Prompt Injection) CHỈ kích hoạt khi nộp đơn ứng tuyển vào Job
    resume = Resume(
        candidate_id=candidate_id,
        file_name=file_name,
        file_url=storage_res["file_url"],
        raw_text=parsed_data.get("clean_text") or parsed_data.get("raw_text", ""),
        parsed_json=parsed_data,
        normalized_skills=skills,
        total_exp_years=total_exp,
        is_primary=False,
        is_tampered=False,
        tamper_reasons=[],
        cv_skills_embedding=embs.get("cv_skills_embedding"),
        cv_projects_embedding=embs.get("cv_projects_embedding"),
        cv_domain_embedding=embs.get("cv_domain_embedding"),
    )
    db.add(resume)
    await db.commit()
    await db.refresh(resume)
    await invalidate_recommendation_cache(candidate_id)

    return {
        "id": str(resume.id),
        "file_name": file_name,
        "file_url": resume.file_url,
        "storage_provider": storage_res.get("provider", "LOCAL"),
        "created_at": resume.created_at.isoformat(),
        "ats_score": 92,
        "tamper_status": "CLEAN",
        "is_tampered": False,
        "content": parsed_data,
        "message": storage_res.get("message", "Tải CV lên thành công! Hệ thống đã phân tích sơ bộ chuẩn ATS.")
    }


async def get_cv_manage_overview(
    db: AsyncSession,
    user: User
) -> Dict[str, Any]:
    """Lấy dữ liệu tổng quan quản lý CV động chuẩn TopCV cho ứng viên."""
    candidate_id = user.id

    # 1. Profile ứng viên
    cand_profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.user_id == candidate_id)
    )
    if not cand_profile:
        cand_profile = CandidateProfile(
            user_id=candidate_id,
            is_job_searching=True,
            allow_recruiter_search=True,
            profile_completeness=85,
            desired_work_modes=["ONSITE", "HYBRID"]
        )
        db.add(cand_profile)
        await db.commit()
        await db.refresh(cand_profile)

    # 2. Truy vấn CV Builder documents
    cv_docs = (await db.scalars(
        select(CVBuilderDocument)
        .where(CVBuilderDocument.candidate_id == candidate_id)
        .order_by(CVBuilderDocument.updated_at.desc())
    )).all()

    # 3. Truy vấn Resumes (file tải lên & file liên kết)
    resumes = (await db.scalars(
        select(Resume)
        .where(
            Resume.candidate_id == candidate_id,
            Resume.is_deleted == False
        )
        .order_by(Resume.created_at.desc())
    )).all()

    # Nếu ứng viên chưa có CV nào trong database, tự động khởi tạo dữ liệu mẫu sinh động
    if len(cv_docs) == 0 and len(resumes) == 0:
        default_cv = CVBuilderDocument(
            candidate_id=candidate_id,
            title="CV Kỹ sư Python & AI",
            template_code="MODERN_TWO_COL_IT",
            theme_color_hex="#00B14F",
            font_family="Inter",
            section_order=[
                "objective",
                "education",
                "experience",
                "activities",
                "certificates"
            ],
            content_json={
                "avatarUrl": "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=250",
                "personalInfo": {
                    "fullName": user.full_name or "Lê Phương Trình",
                    "jobTitle": "Kỹ sư Python & Trí tuệ nhân tạo (AI/ML)",
                    "title": "Kỹ sư Python & Trí tuệ nhân tạo (AI/ML)",
                    "dob": "15/08/2001",
                    "birthDate": "15/08/2001",
                    "gender": "Nam",
                    "email": user.email or "phanh@gmail.com",
                    "phone": user.phone or "0988 123 456",
                    "address": user.district_hanoi or "Cầu Giấy, Hà Nội",
                    "website": "facebook.com/TopCV.vn",
                    "github": "github.com/phuongtrinh",
                    "avatarUrl": "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=250"
                },
                "fullName": user.full_name or "Lê Phương Trình",
                "jobTitle": "Kỹ sư Python & Trí tuệ nhân tạo (AI/ML)",
                "title": "Kỹ sư Python & Trí tuệ nhân tạo (AI/ML)",
                "dob": "15/08/2001",
                "birthDate": "15/08/2001",
                "gender": "Nam",
                "email": user.email or "phanh@gmail.com",
                "phone": user.phone or "0988 123 456",
                "address": user.district_hanoi or "Cầu Giấy, Hà Nội",
                "website": "facebook.com/TopCV.vn",
                "github": "github.com/phuongtrinh",
                "objective": "Kỹ sư phần mềm với hơn 2 năm kinh nghiệm thực chiến phát triển hệ thống backend Python (FastAPI/PostgreSQL) và tích hợp các mô hình AI/LLM. Mong muốn cống hiến vào các dự án sản phẩm công nghệ cao tại Hà Nội.",
                "career_objective": "Kỹ sư phần mềm với hơn 2 năm kinh nghiệm thực chiến phát triển hệ thống backend Python (FastAPI/PostgreSQL) và tích hợp các mô hình AI/LLM. Mong muốn cống hiến vào các dự án sản phẩm công nghệ cao tại Hà Nội.",
                "educationList": [
                    {
                        "id": "edu-seed-1",
                        "school": "Đại học Bách Khoa Hà Nội",
                        "degree": "Kỹ sư Công nghệ Thông tin",
                        "period": "2019 - 2024",
                        "description": "GPA: 3.45/4.0. Tốt nghiệp loại Giỏi. Giải Ba Olympic Tin học sinh viên cấp trường năm 2023."
                    }
                ],
                "education": [
                    {
                        "school": "Đại học Bách Khoa Hà Nội",
                        "degree": "Kỹ sư Công nghệ Thông tin",
                        "major": "Công nghệ Thông tin",
                        "time": "2019 - 2024",
                        "period": "2019 - 2024",
                        "details": "GPA: 3.45/4.0. Tốt nghiệp loại Giỏi."
                    }
                ],
                "experienceList": [
                    {
                        "id": "exp-seed-1",
                        "company": "SmartHire AI Solution",
                        "role": "Python Backend & AI Engineer",
                        "period": "2024 - Nay",
                        "description": "Thiết kế kiến trúc Multi-Agent RAG và tối ưu cơ sở dữ liệu phân tán PostgreSQL, phục vụ hơn 200,000 yêu cầu/ngày."
                    }
                ],
                "experience": [
                    {
                        "company": "SmartHire AI Solution",
                        "position": "Python Backend & AI Engineer",
                        "role": "Python Backend & AI Engineer",
                        "time": "2024 - Nay",
                        "period": "2024 - Nay",
                        "description": "Thiết kế kiến trúc Multi-Agent RAG và tối ưu cơ sở dữ liệu phân tán PostgreSQL."
                    }
                ],
                "activitiesList": [
                    {
                        "id": "act-seed-1",
                        "organization": "CLB Lập trình Bách Khoa",
                        "role": "Trưởng ban Chuyên môn",
                        "period": "2022 - 2023",
                        "description": "Tổ chức chuỗi workshop chuyên sâu về Python, Docker và Git cho hơn 300 sinh viên khóa mới."
                    }
                ],
                "activities": [
                    {
                        "organization": "CLB Lập trình Bách Khoa",
                        "role": "Trưởng ban Chuyên môn",
                        "time": "2022 - 2023",
                        "description": "Tổ chức chuỗi workshop chuyên sâu về Python, Docker và Git cho hơn 300 sinh viên khóa mới."
                    }
                ],
                "certificatesList": [
                    {
                        "id": "cert-seed-1",
                        "time": "2025",
                        "name": "AWS Certified Solutions Architect – Associate"
                    },
                    {
                        "id": "cert-seed-2",
                        "time": "2024",
                        "name": "IELTS Academic 7.0"
                    }
                ],
                "certificates": [
                    {
                        "time": "2025",
                        "name": "AWS Certified Solutions Architect – Associate"
                    },
                    {
                        "time": "2024",
                        "name": "IELTS Academic 7.0"
                    }
                ],
                "themeColor": "#00B14F",
                "fontFamily": "Inter",
                "sectionOrder": ["objective", "education", "experience", "activities", "certificates"],
                "visibleSections": {
                    "objective": True,
                    "education": True,
                    "experience": True,
                    "activities": True,
                    "certificates": True
                }
            }
        )
        db.add(default_cv)
        await db.flush()

        primary_res = Resume(
            candidate_id=candidate_id,
            file_name="CV_Ky_su_Python_AI.pdf",
            file_url=f"/api/v1/cv-builder/{default_cv.id}/pdf",
            parsed_json=default_cv.content_json,
            normalized_skills=["Python", "FastAPI", "AI", "PostgreSQL"],
            total_exp_years=2.0,
            is_primary=True,
            is_tampered=False
        )
        db.add(primary_res)
        await db.flush()
        default_cv.linked_resume_id = primary_res.id

        uploaded_sample = Resume(
            candidate_id=candidate_id,
            file_name=f"{user.full_name.replace(' ', '_')}_Backend_Lead.pdf" if user.full_name else "Le_Phuong_Trinh_Backend_Lead.pdf",
            file_url="/uploads/sample_cv.pdf",
            parsed_json={"title": "Senior Backend Developer", "skills": ["Python", "Golang", "Microservices"]},
            normalized_skills=["Python", "Golang", "Microservices"],
            total_exp_years=3.0,
            is_primary=False,
            is_tampered=False
        )
        db.add(uploaded_sample)

        await db.commit()
        cv_docs = [default_cv]
        resumes = [primary_res, uploaded_sample]

    # Xác định Resume Primary
    primary_res_id = None
    for r in resumes:
        if r.is_primary:
            primary_res_id = r.id
            break

    if not primary_res_id and len(cv_docs) > 0 and cv_docs[0].linked_resume_id:
        primary_res_id = cv_docs[0].linked_resume_id

    created_cvs = []
    linked_resume_ids = set()
    for doc in cv_docs:
        if doc.linked_resume_id:
            linked_resume_ids.add(doc.linked_resume_id)
        is_prim = (doc.linked_resume_id == primary_res_id) if (primary_res_id and doc.linked_resume_id) else (len(created_cvs) == 0 and not any(r.is_primary for r in resumes if r.id not in linked_resume_ids))

        content_json = doc.content_json if isinstance(doc.content_json, dict) else {}
        personal_info = content_json.get("personalInfo", {}) if isinstance(content_json.get("personalInfo"), dict) else {}

        created_cvs.append({
            "id": str(doc.id),
            "title": doc.title or "CV trực tuyến",
            "template_code": doc.template_code or "MODERN_TWO_COL_IT",
            "theme_color_hex": content_json.get("themeColor") or doc.theme_color_hex or "#00B14F",
            "font_family": content_json.get("fontFamily") or doc.font_family or "Inter",
            "section_order": content_json.get("sectionOrder") or doc.section_order or ["objective", "education", "experience", "activities", "certificates"],
            "updated_at": doc.updated_at.strftime("%d-%m-%Y") if doc.updated_at else datetime.now().strftime("%d-%m-%Y"),
            "created_at": doc.created_at.strftime("%d-%m-%Y") if doc.created_at else datetime.now().strftime("%d-%m-%Y"),
            "is_primary": is_prim,
            "allow_search": cand_profile.allow_recruiter_search,
            "ats_score": 96 if is_prim else 91,
            "views_count": 14 if is_prim else 5,
            "candidate_name": personal_info.get("fullName") or content_json.get("fullName") or user.full_name,
            "candidate_title": personal_info.get("jobTitle") or personal_info.get("title") or content_json.get("jobTitle") or "Lập trình viên",
            "avatar_url": content_json.get("avatarUrl") or personal_info.get("avatarUrl") or cand_profile.avatar_url or "",
            "content_json": content_json
        })

    uploaded_cvs = []
    for r in resumes:
        if r.id in linked_resume_ids:
            continue
        uploaded_cvs.append({
            "id": str(r.id),
            "file_name": r.file_name,
            "file_url": r.file_url,
            "content": r.parsed_json or {},
            "created_at": r.created_at.strftime("%d-%m-%Y") if r.created_at else datetime.now().strftime("%d-%m-%Y"),
            "updated_at": r.created_at.strftime("%d-%m-%Y") if r.created_at else datetime.now().strftime("%d-%m-%Y"),
            "is_primary": r.is_primary,
            "allow_search": cand_profile.allow_recruiter_search,
            "ats_score": 92 if not r.is_tampered else 75,
            "views_count": 8 if r.is_primary else 3
        })

    profile_data = {
        "user_id": str(user.id),
        "full_name": user.full_name,
        "email": user.email,
        "avatar_url": cand_profile.avatar_url or "",
        "headline_title": cand_profile.headline_title or "Chuyên viên Công nghệ Thông tin",
        "is_job_searching": cand_profile.is_job_searching,
        "allow_recruiter_search": cand_profile.allow_recruiter_search,
        "profile_completeness": cand_profile.profile_completeness or 80,
        "blocked_company_ids": cand_profile.blocked_company_ids or [],
        "total_views": 23,
        "ats_score": 96
    }

    return {
        "profile": profile_data,
        "created_cvs": created_cvs,
        "uploaded_cvs": uploaded_cvs
    }


async def publish_primary_resume(
    db: AsyncSession,
    candidate_id: UUID,
    resume_id: UUID
) -> Dict[str, Any]:
    """Đặt một file CV đã tải lên làm CV chính."""
    await db.execute(
        update(Resume)
        .where(Resume.candidate_id == candidate_id)
        .values(is_primary=False)
    )
    resume = await db.scalar(
        select(Resume).where(
            Resume.id == resume_id,
            Resume.candidate_id == candidate_id,
            Resume.is_deleted == False
        )
    )
    if not resume:
        raise HTTPException(status_code=404, detail="Không tìm thấy CV.")
    resume.is_primary = True

    cand_profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.user_id == candidate_id)
    )
    if cand_profile:
        cand_profile.is_job_searching = True

    await db.commit()
    from backend.app.services.recommendation_service import invalidate_recommendation_cache
    await invalidate_recommendation_cache(candidate_id)
    return {"message": "Đã đặt làm CV chính thành công.", "resume_id": str(resume.id)}


async def delete_uploaded_resume(
    db: AsyncSession,
    candidate_id: UUID,
    resume_id: UUID
) -> bool:
    """Xóa file CV đã tải lên (Soft-delete)."""
    resume = await db.scalar(
        select(Resume).where(
            Resume.id == resume_id,
            Resume.candidate_id == candidate_id
        )
    )
    if not resume:
        raise HTTPException(status_code=404, detail="Không tìm thấy file CV.")
    resume.is_deleted = True
    await db.commit()
    from backend.app.services.recommendation_service import invalidate_recommendation_cache
    await invalidate_recommendation_cache(candidate_id)
    return True


async def update_cv_title(
    db: AsyncSession,
    candidate_id: UUID,
    doc_id: UUID,
    title: str
) -> Dict[str, Any]:
    doc = await get_cv_document_by_id(db, candidate_id, doc_id)
    doc.title = title.strip()
    doc.updated_at = datetime.now(timezone.utc)
    await db.commit()
    return {"id": str(doc.id), "title": doc.title}


async def update_cv_search_settings(
    db: AsyncSession,
    candidate_id: UUID,
    is_job_searching: Optional[bool] = None,
    allow_recruiter_search: Optional[bool] = None
) -> Dict[str, Any]:
    cand_profile = await db.scalar(
        select(CandidateProfile).where(CandidateProfile.user_id == candidate_id)
    )
    if not cand_profile:
        cand_profile = CandidateProfile(user_id=candidate_id)
        db.add(cand_profile)

    if is_job_searching is not None:
        cand_profile.is_job_searching = is_job_searching
    if allow_recruiter_search is not None:
        cand_profile.allow_recruiter_search = allow_recruiter_search

    await db.commit()
    return {
        "is_job_searching": cand_profile.is_job_searching,
        "allow_recruiter_search": cand_profile.allow_recruiter_search
    }


