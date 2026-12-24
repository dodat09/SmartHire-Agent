"""
==============================================================================
MODULE NHẬP LIỆU VIỆC LÀM TỰ ĐỘNG TỪ FILE EXCEL (DATA.XLSX) CHO SMARTHIRE
==============================================================================
Quy trình thực hiện:
1. Đọc và bóc tách dữ liệu từ file Excel d:/Do An/data.xlsx.
2. Xác định danh sách công ty:
   - Nếu chưa có trên hệ thống: Tạo tài khoản Recruiter theo format:
     Email: hr + <tên_viết_tắt_công_ty> + @gmail.com (VD: hrtorano@gmail.com)
     Mật khẩu mặc định: Abc@123456 (được băm bcrypt)
   - Tạo bản ghi Company liên kết với Recruiter đó.
3. Tạo Job tuyển dụng:
   - Trích xuất đầy đủ: Tiêu đề, Lương min/max, Địa bàn Quận/Huyện Hà Nội,
     Kỹ năng, Cấp bậc, Mô tả công việc, Yêu cầu ứng viên, Quyền lợi.
   - Hạn nộp ứng tuyển: Cố định là 08/03/2027 (deadline_at tính chuẩn UTC).
   - Tự động gọi compute_job_embeddings sinh 3 vector 768 chiều (pgvector).
==============================================================================
"""

import sys
import os
import re
import json
import uuid
import asyncio
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

import openpyxl
from bs4 import BeautifulSoup
from sqlalchemy import select

from backend.app.core.database import AsyncSessionLocal
from backend.app.models.user import User
from backend.app.models.company import Company
from backend.app.models.job import Job
from backend.app.services.auth_service import hash_password
from backend.app.services.recommendation_service import (
    compute_job_embeddings,
    parse_deadline_to_utc
)

# Danh mục ánh xạ Quận/Huyện Hà Nội chuẩn SmartHire
HANOI_DISTRICT_KEYWORDS = {
    "cầu giấy": "Cầu Giấy",
    "nam từ liêm": "Nam Từ Liêm",
    "bắc từ liêm": "Bắc Từ Liêm",
    "thanh xuân": "Thanh Xuân",
    "ba đình": "Ba Đình",
    "đống đa": "Đống Đa",
    "hai bà trưng": "Hai Bà Trưng",
    "hoàn kiếm": "Hoàn Kiếm",
    "hoàng mai": "Hoàng Mai",
    "long biên": "Long Biên",
    "tây hồ": "Tây Hồ",
    "hà đông": "Hà Đông",
    "hòa lạc": "Hòa Lạc",
    "thạch thất": "Hòa Lạc",
    "trường chinh": "Thanh Xuân",
    "duy tân": "Cầu Giấy",
    "keangnam": "Nam Từ Liêm",
    "phạm hùng": "Nam Từ Liêm",
    "láng hạ": "Đống Đa",
    "minh khai": "Hai Bà Trưng",
    "giang văn minh": "Ba Đình"
}

# Bản đồ ánh xạ Company Slug / Logo sang Thông tin chuẩn & Viết tắt
COMPANY_MAPPING = {
    "torano": {
        "short_name": "torano",
        "name": "Công ty Cổ phần Đầu tư T&L Việt Nam (Torano)",
        "type": "PRODUCT",
        "district": "Thanh Xuân",
        "address": "Tầng 8, Tòa nhà 315 Trường Chinh, P. Khương Mai, Q. Thanh Xuân, Hà Nội"
    },
    "otani": {
        "short_name": "otani",
        "name": "Công ty TNHH Otani Việt Nam (Otani Tech)",
        "type": "OUTSOURCING",
        "district": "Cầu Giấy",
        "address": "Tòa nhà Detech, Số 8 Tôn Thất Thuyết, Mỹ Đình 2, Nam Từ Liêm, Hà Nội"
    },
    "panasonic": {
        "short_name": "panasonic",
        "name": "Công Ty TNHH Panasonic Việt Nam",
        "type": "PRODUCT",
        "district": "Cầu Giấy",
        "address": "Lô J1-J2, Khu công nghiệp Thăng Long, Đông Anh & Duy Tân, Cầu Giấy, Hà Nội"
    },
    "vietiso": {
        "short_name": "vietiso",
        "name": "Công ty Cổ phần VietISO",
        "type": "PRODUCT",
        "district": "Đống Đa",
        "address": "Tầng 6, Số 18 Ngõ 11 Thái Hà, P. Trung Liệt, Q. Đống Đa, Hà Nội"
    },
    "thinh-vuong": {
        "short_name": "vpbank",
        "name": "Ngân hàng TMCP Việt Nam Thịnh Vượng (VPBank)",
        "type": "PRODUCT",
        "district": "Đống Đa",
        "address": "Tòa nhà VPBank, 89 Láng Hạ, P. Láng Hạ, Q. Đống Đa, Hà Nội"
    },
    "solarbk": {
        "short_name": "solarbk",
        "name": "Công ty Cổ phần Năng lượng Mặt Trời Bách Khoa (SolarBK)",
        "type": "PRODUCT",
        "district": "Cầu Giấy",
        "address": "Tòa nhà Technosoft, Phố Duy Tân, P. Dịch Vọng Hậu, Q. Cầu Giấy, Hà Nội"
    },
    "mercantile-exchange": {
        "short_name": "mxv",
        "name": "Sở Giao dịch Hàng hóa Việt Nam (MXV)",
        "type": "PRODUCT",
        "district": "Ba Đình",
        "address": "Tầng 4-5-6, Tòa nhà Hàng Hải, Số 1 Đào Duy Anh, Q. Đống Đa, Hà Nội"
    },
    "dai-chung": {
        "short_name": "pvcombank",
        "name": "Ngân hàng TMCP Đại Chúng Việt Nam (PVcomBank)",
        "type": "PRODUCT",
        "district": "Hai Bà Trưng",
        "address": "Số 22 Ngô Quyền, P. Tràng Tiền, Q. Hoàn Kiếm, Hà Nội"
    },
    "alphaway": {
        "short_name": "alphaway",
        "name": "Công ty Cổ phần Công nghệ Alphaway",
        "type": "OUTSOURCING",
        "district": "Cầu Giấy",
        "address": "Tầng 5, Tòa nhà Toyota Thanh Xuân, 315 Trường Chinh, Q. Thanh Xuân, Hà Nội"
    },
    "gem": {
        "short_name": "gem",
        "name": "Công ty Cổ phần GEM Việt Nam (GEM Tech)",
        "type": "OUTSOURCING",
        "district": "Cầu Giấy",
        "address": "Tầng 7, Tòa nhà Detech Tower II, 107 Nguyễn Phong Sắc, Q. Cầu Giấy, Hà Nội"
    },
    "amcolab": {
        "short_name": "amcolab",
        "name": "Công ty TNHH Công nghệ Amcolab",
        "type": "PRODUCT",
        "district": "Nam Từ Liêm",
        "address": "Tòa nhà Keangnam Hanoi Landmark 72, Đường Phạm Hùng, Q. Nam Từ Liêm, Hà Nội"
    },
    "mp-logistics": {
        "short_name": "mplogistics",
        "name": "Công ty Cổ phần MP Logistics",
        "type": "PRODUCT",
        "district": "Long Biên",
        "address": "Tòa nhà MP, Số 1 Phố Thạch Cầu, P. Long Biên, Q. Long Biên, Hà Nội"
    },
    "lg-cns": {
        "short_name": "lgcns",
        "name": "Công ty TNHH LG CNS Việt Nam",
        "type": "PRODUCT",
        "district": "Cầu Giấy",
        "address": "Tầng 26, Tòa nhà Keangnam Landmark 72, Mễ Trì, Q. Nam Từ Liêm, Hà Nội"
    },
    "trace-tec": {
        "short_name": "tracetec",
        "name": "Công ty TNHH Trace Tec Việt Nam",
        "type": "OUTSOURCING",
        "district": "Cầu Giấy",
        "address": "Tòa nhà Lotus, Số 2 Duy Tân, P. Dịch Vọng Hậu, Q. Cầu Giấy, Hà Nội"
    },
    "sao-mai": {
        "short_name": "saomai",
        "name": "Công ty Cổ phần Tập đoàn Giải pháp Sao Mai",
        "type": "PRODUCT",
        "district": "Thanh Xuân",
        "address": "Số 35 Lê Văn Lương, P. Nhân Chính, Q. Thanh Xuân, Hà Nội"
    },
    "icomm": {
        "short_name": "icomm",
        "name": "Công ty CP Truyền thông và Công nghệ ICOMM Việt Nam",
        "type": "PRODUCT",
        "district": "Cầu Giấy",
        "address": "Tầng 10, Tòa nhà VTC Online, 18 Tam Trinh, Q. Hai Bà Trưng, Hà Nội"
    }
}

def clean_html_from_cell(raw_val: str) -> str:
    """Xử lý unescape chuỗi HTML thô từ ô Excel."""
    if not raw_val:
        return ""
    text = str(raw_val).strip()
    if text.startswith("{") and text.endswith("}"):
        try:
            d = json.loads(text)
            if isinstance(d, dict) and "html" in d:
                return d["html"]
        except Exception:
            pass
    m = re.search(r'"html"\s*:\s*"(.*)"\s*}?$', text, re.DOTALL)
    if m:
        content = m.group(1)
        try:
            return json.loads(f'"{content}"')
        except Exception:
            return content.replace('\\"', '"').replace('\\\\', '\\').replace('\\n', '\n').replace('\\t', '\t')
    if '<div' in text:
        if '"html"' in text:
            idx = text.find('<div')
            last_idx = text.rfind('</div>')
            if idx != -1 and last_idx != -1:
                sub = text[idx:last_idx+6]
                return sub.replace('\\"', '"').replace('\\\\', '\\').replace('\\/', '/')
        return text.replace('\\"', '"').replace('\\\\', '\\').replace('\\/', '/')
    return text

def detect_company_info(soup: BeautifulSoup) -> Dict[str, str]:
    """Nhận diện tên công ty và viết tắt từ logo hoặc link công ty."""
    comp_a = soup.find('a', href=lambda h: h and '/cong-ty-' in h)
    comp_href = comp_a['href'] if comp_a else ''
    logo_img = soup.select_one('.block-logo img')
    logo_src = logo_img.get('src', '') if logo_img else ''
    
    combined = f"{comp_href} {logo_src}".lower()
    for key, info in COMPANY_MAPPING.items():
        if key in combined:
            return info
            
    # Fallback nếu không khớp mapping
    short_fallback = "tech"
    if comp_href:
        slug = comp_href.split('/')[-1].split('-xci')[0]
        words = [w for w in slug.split('-') if w not in ['cong', 'ty', 'co', 'phan', 'cp', 'tnhh', 'tap', 'doan']]
        short_fallback = "".join(words)[:10] or "tech"
        name_fallback = slug.replace('-', ' ').title()
    else:
        name_fallback = "Công ty Cổ phần Công nghệ Thông tin Hà Nội"
        
    return {
        "short_name": short_fallback,
        "name": name_fallback,
        "type": "PRODUCT",
        "district": "Cầu Giấy",
        "address": "Khu đô thị công nghệ cao, Hà Nội"
    }

def extract_hanoi_district(raw_text: str, default: str = "Cầu Giấy") -> str:
    """Trích xuất Quận/Huyện Hà Nội chuẩn."""
    t_lower = (raw_text or "").lower()
    for kw, d_name in HANOI_DISTRICT_KEYWORDS.items():
        if kw in t_lower:
            return d_name
    return default

def parse_salary(salary_text: str) -> tuple[Optional[int], Optional[int]]:
    """Bóc tách dải lương thành (min, max) đơn vị Triệu VNĐ."""
    if not salary_text or any(k in salary_text.lower() for k in ["thỏa thuận", "thương lượng", "cạnh tranh", "love"]):
        return (None, None)
    nums = re.findall(r"\d+", salary_text)
    if len(nums) >= 2:
        s1 = int(nums[0])
        s2 = int(nums[1])
        min_tr = s1 if s1 < 200 else s1 // 1000000
        max_tr = s2 if s2 < 200 else s2 // 1000000
        return (min_tr, max_tr)
    elif len(nums) == 1:
        s1 = int(nums[0])
        val_tr = s1 if s1 < 200 else s1 // 1000000
        if any(k in salary_text.lower() for k in ["up to", "tới", "đến"]):
            return (None, val_tr)
        return (val_tr, None)
    return (None, None)

def extract_level_from_title(title: str) -> str:
    """Tự động phân loại cấp bậc từ tiêu đề."""
    t = (title or "").lower()
    if any(k in t for k in ["lead", "leader", "trưởng nhóm", "expert", "chuyên gia"]):
        return "LEAD"
    elif "senior" in t or "chuyên viên cao cấp" in t:
        return "SENIOR"
    elif "middle" in t or "chuyên viên" in t:
        return "MIDDLE"
    elif "junior" in t:
        return "JUNIOR"
    elif "fresher" in t or "chấp nhận fresher" in t or "mới tốt nghiệp" in t:
        return "FRESHER"
    elif "intern" in t or "thực tập" in t:
        return "INTERN"
    return "MIDDLE"

async def run_import():
    excel_path = "d:/Do An/data.xlsx"
    print("==================================================================")
    print("  BẮT ĐẦU QUY TRÌNH NẠP DỮ LIỆU VIỆC LÀM & NHÀ TUYỂN DỤNG TỪ EXCEL")
    print("==================================================================")
    print(f"File nguồn: {excel_path}")
    
    wb = openpyxl.load_workbook(excel_path, data_only=True)
    sheet = wb.active
    
    raw_records = []
    seen_keys = set()
    
    for r in range(1, sheet.max_row + 1):
        cell_val = sheet.cell(row=r, column=1).value
        if not cell_val:
            continue
        cleaned = clean_html_from_cell(cell_val)
        if not cleaned or '<div' not in cleaned:
            continue
            
        soup = BeautifulSoup(cleaned, 'html.parser')
        
        # Tiêu đề
        title_el = soup.select_one('.block-title span, .block-title, h1')
        title = title_el.get_text(strip=True) if title_el else ""
        if not title:
            continue
            
        # Job ID trên JobOKO
        inner = soup.select_one('.block-inner')
        jid = inner.get('data-jid') if inner else ""
        
        # Thông tin công ty
        comp_info = detect_company_info(soup)
        
        # Khử trùng lặp
        dedup_key = f"{comp_info['short_name']}___{title}"
        if dedup_key in seen_keys:
            continue
        seen_keys.add(dedup_key)
        
        # Link gốc
        link_el = soup.select_one("a.block-detail[href*='/viec-lam-'], a[href*='/viec-lam-']")
        job_url = ""
        if link_el:
            href = link_el["href"]
            job_url = f"https://vn.joboko.com{href.split('?')[0]}" if not href.startswith("http") else href.split("?")[0]
            
        # Lương
        salary_el = soup.select_one('.xco-salary')
        salary_txt = salary_el.parent.parent.get_text(strip=True).replace("Thu nhập:", "").strip() if salary_el else "Thỏa thuận"
        s_min, s_max = parse_salary(salary_txt)
        
        # Địa điểm
        addr_el = soup.select_one('.job-work-places, .block-address')
        addr_txt = addr_el.get_text(separator=' ', strip=True) if addr_el else comp_info["address"]
        district = extract_hanoi_district(addr_txt, default=comp_info["district"])
        
        # Cấp bậc & Kinh nghiệm
        level = extract_level_from_title(title)
        min_exp = 1.0
        exp_el = soup.select_one('.xco-exp')
        if exp_el:
            exp_txt = exp_el.parent.parent.get_text(strip=True)
            nums = re.findall(r"\d+", exp_txt)
            if nums:
                min_exp = float(nums[0])
                
        # Kỹ năng
        tag_els = soup.select(".block-tags a")
        skills = [t.get_text(strip=True) for t in tag_els if t.get_text(strip=True)]
        if not skills:
            skills = ["Software Engineer", "Backend", "API", "Git"]
            
        # Mô tả, Yêu cầu, Quyền lợi
        desc_el = soup.select_one(".job-desc, .block-text")
        req_el = soup.select_one(".job-requirement")
        ben_el = soup.select_one(".job-benefit")
        
        description = desc_el.get_text(separator="\n", strip=True) if desc_el else f"Tuyển dụng vị trí {title} tại {comp_info['name']}."
        requirements = req_el.get_text(separator="\n", strip=True) if req_el else "Yêu cầu có tinh thần trách nhiệm, chuyên môn vững vàng."
        benefits = ben_el.get_text(separator="\n", strip=True) if ben_el else "Lương thưởng hấp dẫn, bảo hiểm xã hội đầy đủ, môi trường chuyên nghiệp."
        
        if job_url:
            description += f"\n\n[Link tin tuyển dụng gốc]: {job_url}"
            
        raw_records.append({
            "row": r,
            "jid": jid,
            "title": title,
            "comp_info": comp_info,
            "district": district,
            "address": addr_txt,
            "salary_display": salary_txt,
            "salary_min": s_min,
            "salary_max": s_max,
            "level": level,
            "min_exp": min_exp,
            "skills": skills,
            "description": description,
            "requirements": requirements,
            "benefits": benefits,
            "job_url": job_url
        })
        
    print(f"-> Đã bóc tách và khử trùng lặp thành công {len(raw_records)} tin tuyển dụng từ Excel!\n")
    
    # --------------------------------------------------------------------------
    # THỰC THI GIAO DỊCH VÀO DATABASE
    # --------------------------------------------------------------------------
    created_recruiters = {}
    created_companies = {}
    inserted_jobs = []
    
    target_deadline = "08/03/2027"
    target_deadline_at = parse_deadline_to_utc(target_deadline)
    default_pwd_hash = hash_password("Abc@123456")
    
    async with AsyncSessionLocal() as session:
        for idx, rec in enumerate(raw_records, 1):
            c_info = rec["comp_info"]
            short = c_info["short_name"].lower()
            recruiter_email = f"hr{short}@gmail.com"
            comp_name = c_info["name"]
            
            # 1. Tìm hoặc tạo User Recruiter
            chk_user = await session.execute(select(User).where(User.email == recruiter_email).limit(1))
            user_obj = chk_user.scalar_one_or_none()
            
            if not user_obj:
                # Kiểm tra xem có email công ty cũ trong DB không (ví dụ panasonic@gmail.com)
                if short == "panasonic":
                    chk_pana = await session.execute(select(User).where(User.email == "panasonic@gmail.com").limit(1))
                    user_obj = chk_pana.scalar_one_or_none()
                    
            if not user_obj:
                phone_rand = f"098{uuid.uuid4().int % 10000000:07d}"
                user_obj = User(
                    id=uuid.uuid4(),
                    email=recruiter_email,
                    password_hash=default_pwd_hash,
                    full_name=f"HR {comp_name}",
                    role="RECRUITER",
                    phone=phone_rand,
                    district_hanoi=rec["district"],
                    is_active=True
                )
                session.add(user_obj)
                await session.flush()
                created_recruiters[recruiter_email] = {
                    "email": recruiter_email,
                    "password": "Abc@123456",
                    "company": comp_name
                }
                print(f"[RECRUITER MỚI] Tạo tài khoản: {recruiter_email} | Mật khẩu: Abc@123456")
            else:
                created_recruiters[user_obj.email] = {
                    "email": user_obj.email,
                    "password": "Abc@123456",
                    "company": comp_name
                }
                
            # 2. Tìm hoặc tạo Company
            chk_comp = await session.execute(select(Company).where(Company.name == comp_name).limit(1))
            comp_obj = chk_comp.scalar_one_or_none()
            
            if not comp_obj:
                comp_obj = Company(
                    id=uuid.uuid4(),
                    recruiter_id=user_obj.id,
                    name=comp_name,
                    company_type=c_info.get("type", "PRODUCT"),
                    size_range="100-500",
                    district_hanoi=rec["district"],
                    address_detail=rec["address"],
                    tech_stack=rec["skills"][:5],
                    description=f"Doanh nghiệp hoạt động trong lĩnh vực CNTT tại {rec['district']}, Hà Nội.",
                    tax_code=f"01{uuid.uuid4().int % 100000000:08d}",
                    is_verified=True,
                    cv_unlock_credits=50
                )
                session.add(comp_obj)
                await session.flush()
                created_companies[comp_name] = comp_obj.id
                print(f"  [COMPANY MỚI] Tạo công ty: {comp_name} (Quận {rec['district']})")
            else:
                created_companies[comp_name] = comp_obj.id
                
            # 3. Tạo Job tuyển dụng
            chk_job = await session.execute(
                select(Job).where(Job.company_id == comp_obj.id, Job.title == rec["title"]).limit(1)
            )
            existing_job = chk_job.scalar_one_or_none()
            if existing_job:
                print(f"  [EXISTS] Job đã có trong DB: {rec['title']}")
                continue
                
            # Tính toán 3 vector embeddings 768 chiều
            print(f"  >>> [EMBEDDINGS 768D] Đang sinh pgvector cho: {rec['title']}...")
            embs = await compute_job_embeddings(
                title=rec["title"],
                level=rec["level"],
                category="IT - Phần mềm",
                must_have_skills=rec["skills"],
                nice_to_have_skills=[],
                description=rec["description"][:1000],
                requirements=rec["requirements"][:1000],
                company_name=comp_name
            )
            
            new_job = Job(
                id=uuid.uuid4(),
                company_id=comp_obj.id,
                title=rec["title"],
                level=rec["level"],
                work_mode="ONSITE" if "onsite" in rec["title"].lower() else "HYBRID",
                district_hanoi=rec["district"],
                work_address_detail=rec["address"],
                salary_min=rec["salary_min"],
                salary_max=rec["salary_max"],
                min_experience_years=rec["min_exp"],
                must_have_skills=rec["skills"],
                nice_to_have_skills=[],
                description=rec["description"],
                requirements=rec["requirements"],
                benefits=rec["benefits"],
                category="IT - Phần mềm",
                status="PUBLISHED",
                deadline=target_deadline,
                deadline_at=target_deadline_at,
                jd_skills_embedding=embs.get("jd_skills_embedding"),
                jd_projects_embedding=embs.get("jd_projects_embedding"),
                jd_domain_embedding=embs.get("jd_domain_embedding")
            )
            session.add(new_job)
            await session.flush()
            inserted_jobs.append(new_job)
            print(f"  [JOB SUCCESS #{idx:02d}] {rec['title']} | Hạn: {target_deadline} | 3 Vector pgvector OK")
            
        await session.commit()
        print("\n==================================================================")
        print("  GIAO DỊCH HOÀN TẤT - ĐÃ LƯU TOÀN BỘ VÀO CSDL POSTGRESQL!")
        print("==================================================================")
        print(f"• Số tài khoản Recruiter: {len(created_recruiters)}")
        print(f"• Số công ty hoạt động: {len(created_companies)}")
        print(f"• Số việc làm IT mới được nạp: {len(inserted_jobs)}")
        print("==================================================================")

if __name__ == "__main__":
    asyncio.run(run_import())
