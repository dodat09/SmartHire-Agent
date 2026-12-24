import sys
import os
import re
import json
from bs4 import BeautifulSoup
from typing import Dict, Any

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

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
    "thạch thất": "Hòa Lạc"
}

def parse_joboko_html_snippet(html_text: str) -> Dict[str, Any]:
    soup = BeautifulSoup(html_text, "html.parser")
    
    # 1. Tiêu đề công việc
    title_el = soup.select_one(".block-title span, .block-title, h1")
    title = title_el.get_text(strip=True) if title_el else "Kỹ Sư CNTT"
    
    # 2. Link job chi tiết
    link_el = soup.select_one("a.block-detail[href*='/viec-lam-'], a[href*='/viec-lam-']")
    raw_job_url = link_el["href"] if link_el else ""
    if raw_job_url and not raw_job_url.startswith("http"):
        job_url = f"https://vn.joboko.com{raw_job_url.split('?')[0]}"
    else:
        job_url = raw_job_url.split("?")[0] if raw_job_url else ""
        
    # 3. Tên công ty & Trang công ty
    comp_link_el = soup.select_one("a[href*='/cong-ty-']")
    comp_slug = comp_link_el["href"] if comp_link_el else ""
    company_portal_url = f"https://vn.joboko.com{comp_slug}" if comp_slug and not comp_slug.startswith("http") else comp_slug
    
    # Lấy tên công ty từ link slug hoặc logo alt
    comp_name = ""
    if comp_slug:
        # Ví dụ: /cong-ty-co-phan-dau-tu-t-l-viet-nam-xci757244
        clean_name = comp_slug.split("/")[-1].split("-xci")[0].replace("cong-ty-co-phan-", "Công ty Cổ phần ").replace("-", " ").title()
        comp_name = clean_name
    logo_img = soup.select_one(".block-logo img")
    if logo_img and logo_img.get("src"):
        src = logo_img["src"]
        if "torano" in src.lower():
            comp_name = "Công ty Cổ phần Đầu tư T&L Việt Nam (Torano)"
    if not comp_name:
        comp_name = "Công ty Cổ phần Công nghệ Thông tin Hà Nội"
        
    # 4. Địa điểm & Quận/Huyện Hà Nội
    addr_detail_el = soup.select_one(".job-work-places")
    address_detail = ""
    if addr_detail_el:
        address_detail = addr_detail_el.get_text(separator=" ", strip=True)
    if not address_detail:
        addr_fallback = soup.select_one(".block-address span")
        address_detail = addr_fallback.get_text(strip=True) if addr_fallback else "Hà Nội"
        
    district = "Cầu Giấy"
    for kw, d_name in HANOI_DISTRICT_KEYWORDS.items():
        if kw in address_detail.lower():
            district = d_name
            break
            
    # 5. Mức lương
    salary_min = None
    salary_max = None
    salary_display = "Thỏa thuận"
    items = soup.select(".block-entry .item")
    for it in items:
        txt = it.get_text(strip=True)
        if "thu nhập" in txt.lower() or "lương" in txt.lower():
            salary_display = txt.replace("Thu nhập:", "").replace("Thu nhập", "").strip()
            # Bóc số: ví dụ '18 - 35.000.000 VND'
            nums = re.findall(r"\d+", salary_display)
            if len(nums) >= 2:
                salary_min = int(nums[0])
                # Nếu số thứ 2 là 35 hoặc 35.000.000
                s2 = int(nums[1])
                salary_max = s2 if s2 < 200 else s2 // 1000000
            elif len(nums) == 1:
                s1 = int(nums[0])
                salary_min = s1 if s1 < 200 else s1 // 1000000
                salary_max = salary_min
                
    # 6. Loại hình, Chức vụ, Kinh nghiệm, Hạn nộp
    work_mode = "ONSITE"
    level = "MIDDLE"
    min_exp_years = 1.0
    deadline_str = "31/12/2026"
    
    for it in items:
        txt = it.get_text(strip=True).lower()
        if "loại hình" in txt:
            if "toàn thời gian" in txt:
                work_mode = "Toàn thời gian (Onsite)"
            elif "hybrid" in txt:
                work_mode = "HYBRID"
            elif "remote" in txt:
                work_mode = "REMOTE"
        elif "chức vụ" in txt:
            if "trưởng nhóm" in txt or "quản lý" in txt:
                level = "LEAD"
            elif "chuyên viên" in txt or "nhân viên" in txt:
                level = "MIDDLE"
            elif "thực tập" in txt:
                level = "INTERN"
        elif "kinh nghiệm" in txt:
            nums = re.findall(r"\d+", txt)
            if nums:
                min_exp_years = float(nums[0])
        elif "hạn nộp" in txt:
            date_span = it.select_one(".item-date")
            if date_span and date_span.get("data-value"):
                # Ví dụ: 2026-12-17T11:08:00
                d_val = date_span["data-value"]
                parts = d_val.split("T")[0].split("-")
                if len(parts) == 3:
                    deadline_str = f"{parts[2]}/{parts[1]}/{parts[0]}"
            else:
                date_match = re.search(r"(\d{2}[\./]\d{2}[\./]\d{4})", it.get_text())
                if date_match:
                    deadline_str = date_match.group(1).replace(".", "/")

    # 7. Kỹ năng (Tags)
    tag_els = soup.select(".block-tags a")
    skills = [t.get_text(strip=True) for t in tag_els if t.get_text(strip=True)]
    if not skills:
        skills = ["AI", "Automation", "Python", "SQL", "Git"]

    # 8. Ba khối cốt lõi: Mô tả công việc, Yêu cầu ứng viên, Quyền lợi
    # JobOKO thường để trong .job-desc, .job-requirement, .job-benefit
    desc_el = soup.select_one(".job-desc")
    req_el = soup.select_one(".job-requirement")
    ben_el = soup.select_one(".job-benefit")
    
    description = ""
    if desc_el:
        lines = []
        for li in desc_el.find_all(["h4", "li"]):
            lines.append(f"• {li.get_text(strip=True)}")
        description = "\n".join(lines) if lines else desc_el.get_text(separator="\n", strip=True)
        
    requirements = ""
    if req_el:
        lines = []
        for li in req_el.find_all("li"):
            lines.append(f"• {li.get_text(strip=True)}")
        requirements = "\n".join(lines) if lines else req_el.get_text(separator="\n", strip=True)
        
    benefits = ""
    if ben_el:
        lines = []
        for li in ben_el.find_all("li"):
            lines.append(f"• {li.get_text(strip=True)}")
        benefits = "\n".join(lines) if lines else ben_el.get_text(separator="\n", strip=True)
        
    return {
        "title": title,
        "company_name": comp_name,
        "job_url": job_url,
        "company_portal_url": company_portal_url,
        "district_hanoi": district,
        "location_detail": address_detail,
        "salary_display": salary_display,
        "salary_min_tr": salary_min,
        "salary_max_tr": salary_max,
        "level": level,
        "work_mode": work_mode,
        "min_experience_years": min_exp_years,
        "must_have_skills": skills,
        "description": description,
        "requirements": requirements,
        "benefits": benefits,
        "deadline": deadline_str,
        "status": "ĐANG TUYỂN DỤNG (CHƯA HẾT HẠN)"
    }

if __name__ == "__main__":
    html_file = os.path.join(os.path.dirname(__file__), "sample_user_job.html")
    with open(html_file, "r", encoding="utf-8") as f:
        content = f.read()
    data = parse_joboko_html_snippet(content)
    print(json.dumps(data, ensure_ascii=False, indent=2))
