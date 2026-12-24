"use client";

import React from "react";
import { Mail, Phone, MapPin, Globe } from "lucide-react";

export interface CVTemplateContentData {
  fullName?: string;
  headline?: string;
  email?: string;
  phone?: string;
  districtHanoi?: string;
  website?: string;
  objective?: string;
  education?: Array<{
    school?: string;
    degree?: string;
    period?: string;
    gpa?: string;
    description?: string;
  }>;
  experience?: Array<{
    company?: string;
    role?: string;
    period?: string;
    description?: string;
  }>;
  activities?: Array<{
    organization?: string;
    role?: string;
    period?: string;
    description?: string;
  }>;
  certificates?: Array<{
    name?: string;
    time?: string;
  }>;
  skills?: string;
}

export interface CVTemplateVisualProps {
  code?: string;
  name: string;
  style: string; // impressive | harvard | professional | simple
  themeColorHex: string;
  fontFamily?: string;
  defaultSections?: string[];
  defaultContent?: CVTemplateContentData;
}

export type CVLayoutVariant =
  | "sidebar_left"
  | "sidebar_dark"
  | "sidebar_right"
  | "banner_hero"
  | "harvard_serif"
  | "executive_clean"
  | "timeline_dot"
  | "split_header_grid";

const CODE_LAYOUT_MAP: Record<string, CVLayoutVariant> = {
  MODERN_TWO_COL_IT: "sidebar_left",
  FRESHER_INTERN_STANDARD: "sidebar_left",
  AI_ENGINEER_DARK_PRO: "sidebar_dark",
  DEVOPS_CLOUD_ARCHITECT: "sidebar_dark",
  MOBILE_FLUTTER_IOS: "sidebar_right",
  QA_AUTOMATION_ENGINEER: "sidebar_right",
  FRONTEND_REACT_CREATIVE: "banner_hero",
  UI_UX_PRODUCT_DESIGNER: "banner_hero",
  HARVARD_CLASSIC: "harvard_serif",
  COMPUTER_VISION_RESEARCH: "harvard_serif",
  FRESHER_HARVARD_GPA: "harvard_serif",
  JAVA_SPRING_ENTERPRISE: "executive_clean",
  DATA_ANALYST_BI: "executive_clean",
  TECH_BA_PRODUCT_OWNER: "executive_clean",
  FULLSTACK_NODE_TS: "timeline_dot",
  FRESHER_TIMELINE_CLEAN: "timeline_dot",
  DATA_ENGINEER_PIPELINE: "split_header_grid",
  CYBERSECURITY_SOC: "split_header_grid",
};

export function resolveCVLayout(code?: string, style?: string): CVLayoutVariant {
  if (code && CODE_LAYOUT_MAP[code]) {
    return CODE_LAYOUT_MAP[code];
  }
  if (style === "harvard") return "harvard_serif";
  if (style === "impressive") return "sidebar_left";
  if (style === "professional") return "executive_clean";
  return "timeline_dot";
}

export const FALLBACK_CV_CONTENT: CVTemplateContentData = {
  fullName: "Nguyễn Minh Quân",
  headline: "Kỹ sư Phần mềm & Phát triển Hệ thống",
  email: "quan.nguyen@smarthire.vn",
  phone: "0988.123.456",
  districtHanoi: "Cầu Giấy, Hà Nội",
  website: "github.com/minhquan-dev",
  objective:
    "Ứng dụng kiến thức chuyên sâu và kinh nghiệm thực chiến để xây dựng sản phẩm công nghệ chất lượng cao, tối ưu hiệu năng và mang lại giá trị cho doanh nghiệp.",
  education: [
    {
      school: "Đại học Bách Khoa Hà Nội",
      degree: "Kỹ sư Công nghệ Thông tin",
      period: "2019 - 2024",
      gpa: "3.5 / 4.0",
      description: "Nghiên cứu khoa học sinh viên và phát triển hệ thống web quy mô lớn.",
    },
  ],
  experience: [
    {
      company: "Công ty Công nghệ SmartTech Hà Nội",
      role: "Fullstack / Backend Developer",
      period: "2023 - Nay",
      description:
        "Thiết kế kiến trúc microservices, tối ưu truy vấn cơ sở dữ liệu và phát triển giao diện người dùng mượt mà.",
    },
  ],
  activities: [
    {
      organization: "CLB Công nghệ & Đổi mới Sáng tạo",
      role: "Thành viên Ban Chuyên môn",
      period: "2021 - 2023",
      description: "Hỗ trợ tổ chức các buổi chia sẻ kỹ thuật và định hướng nghề nghiệp.",
    },
  ],
  certificates: [{ name: "AWS Certified Cloud Practitioner", time: "2025" }],
  skills: "Python, FastAPI, TypeScript, React, Next.js, PostgreSQL, Docker, Git",
};

function getInitials(name?: string): string {
  const parts = (name || "NV").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "NV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getSkills(skills?: string, max = 4): string[] {
  return (skills || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);
}

/**
 * Thumbnail trực quan hiển thị 8 cấu trúc CV hoàn toàn khác biệt trên trang Kho Mẫu CV & Admin Catalog.
 */
export function CVTemplateMiniMockup({
  code,
  style,
  themeColorHex,
  defaultContent,
}: {
  code?: string;
  style: string;
  themeColorHex: string;
  defaultContent?: CVTemplateContentData;
}) {
  const color = themeColorHex || "#00b14f";
  const c = { ...FALLBACK_CV_CONTENT, ...(defaultContent || {}) };
  const layout = resolveCVLayout(code, style);
  const skills = getSkills(c.skills, 4);
  const exp = c.experience?.[0];
  const edu = c.education?.[0];
  const initials = getInitials(c.fullName);

  // 1. SIDEBAR DARK (2 cột tương phản mạnh: Sidebar trái tối màu)
  if (layout === "sidebar_dark") {
    return (
      <div className="w-48 h-64 bg-white rounded-sm shadow-lg border border-slate-200 overflow-hidden grid grid-cols-12 text-[6px] select-none">
        <div
          className="col-span-5 p-2.5 text-white flex flex-col justify-between"
          style={{ background: `linear-gradient(180deg, #0f172a 0%, ${color} 150%)` }}
        >
          <div className="space-y-2">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center font-extrabold text-[10px] border border-white/25 mx-auto"
              style={{ backgroundColor: `${color}cc` }}
            >
              {initials}
            </div>
            <div className="text-center">
              <div className="font-bold text-[7px] leading-tight truncate">{c.fullName}</div>
              <div className="text-[5px] text-white/75 truncate mt-0.5">{c.headline}</div>
            </div>
            <div className="border-t border-white/15 pt-1.5 space-y-1 text-[5px] text-white/80">
              <div className="truncate">{c.phone}</div>
              <div className="truncate">{c.districtHanoi}</div>
            </div>
            <div className="space-y-1">
              <div className="text-[5px] font-bold uppercase tracking-wider text-white/70">Tech Stack</div>
              <div className="flex flex-wrap gap-0.5">
                {skills.map((sk) => (
                  <span key={sk} className="px-1 py-0.5 rounded-[2px] bg-white/15 text-[4.5px] font-medium">
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="h-1 w-full bg-white/20 rounded-full overflow-hidden">
            <div className="h-full w-4/5 rounded-full" style={{ backgroundColor: "#34d399" }} />
          </div>
        </div>
        <div className="col-span-7 p-2.5 space-y-2 bg-white">
          <div className="space-y-0.5">
            <div className="text-[5.5px] font-extrabold uppercase tracking-wider" style={{ color }}>
              Mục tiêu
            </div>
            <p className="text-[4.8px] text-slate-600 line-clamp-3 leading-snug">{c.objective}</p>
          </div>
          <div className="space-y-1">
            <div className="text-[5.5px] font-extrabold uppercase tracking-wider border-b pb-0.5" style={{ color, borderColor: `${color}40` }}>
              Kinh nghiệm
            </div>
            <div className="text-[5.2px] font-bold text-slate-900 truncate">{exp?.role}</div>
            <div className="text-[4.6px] text-slate-500 truncate">{exp?.company} • {exp?.period}</div>
            <p className="text-[4.6px] text-slate-600 line-clamp-3 leading-snug">{exp?.description}</p>
          </div>
          <div className="space-y-0.5">
            <div className="text-[5.5px] font-extrabold uppercase tracking-wider border-b pb-0.5" style={{ color, borderColor: `${color}40` }}>
              Học vấn
            </div>
            <div className="text-[5px] font-bold text-slate-800 truncate">{edu?.school}</div>
            <div className="text-[4.5px] text-slate-500 truncate">{edu?.degree}</div>
          </div>
        </div>
      </div>
    );
  }

  // 2. BANNER HERO (Header banner màu đậm tràn viền trên cùng + 2 cột dưới)
  if (layout === "banner_hero") {
    return (
      <div className="w-48 h-64 bg-white rounded-sm shadow-lg border border-slate-200 overflow-hidden flex flex-col text-[6px] select-none">
        <div className="px-3 py-3 text-white flex items-center gap-2" style={{ backgroundColor: color }}>
          <div className="w-9 h-9 rounded-full bg-white/20 border-2 border-white/60 flex items-center justify-center font-extrabold text-[9px] shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-[8px] leading-tight truncate">{c.fullName}</div>
            <div className="text-[5.2px] text-white/85 truncate">{c.headline}</div>
            <div className="text-[4.5px] text-white/75 truncate mt-0.5">{c.districtHanoi} • {c.phone}</div>
          </div>
        </div>
        <div className="flex-1 p-2.5 grid grid-cols-12 gap-2">
          <div className="col-span-7 space-y-2">
            <div>
              <div className="text-[5.5px] font-extrabold uppercase tracking-wide mb-0.5" style={{ color }}>
                Tóm tắt
              </div>
              <p className="text-[4.8px] text-slate-600 line-clamp-3 leading-snug">{c.objective}</p>
            </div>
            <div>
              <div className="text-[5.5px] font-extrabold uppercase tracking-wide mb-0.5" style={{ color }}>
                Kinh nghiệm
              </div>
              <div className="text-[5.2px] font-bold text-slate-900 truncate">{exp?.role}</div>
              <div className="text-[4.6px] text-slate-500 truncate">{exp?.company}</div>
              <p className="text-[4.6px] text-slate-600 line-clamp-3 leading-snug mt-0.5">{exp?.description}</p>
            </div>
          </div>
          <div className="col-span-5 bg-slate-50 rounded-sm p-1.5 space-y-1.5 border border-slate-100">
            <div>
              <div className="text-[5px] font-extrabold uppercase mb-1" style={{ color }}>Kỹ năng</div>
              <div className="flex flex-wrap gap-0.5">
                {skills.map((sk) => (
                  <span
                    key={sk}
                    className="px-1 py-0.5 rounded-full text-[4.4px] font-semibold"
                    style={{ backgroundColor: `${color}18`, color }}
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[5px] font-extrabold uppercase mb-0.5" style={{ color }}>Học vấn</div>
              <div className="text-[4.7px] font-bold text-slate-800 line-clamp-2">{edu?.school}</div>
              <div className="text-[4.3px] text-slate-500">{edu?.period}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. SIDEBAR RIGHT (2 cột đảo chiều: nội dung rộng trái + sidebar màu nhạt bên phải)
  if (layout === "sidebar_right") {
    return (
      <div
        className="w-48 h-64 bg-white rounded-sm shadow-lg border border-slate-200 overflow-hidden grid grid-cols-12 text-[6px] select-none"
        style={{ borderBottom: `4px solid ${color}` }}
      >
        <div className="col-span-8 p-2.5 space-y-2">
          <div className="border-b-2 pb-1.5" style={{ borderColor: color }}>
            <div className="font-extrabold text-[9px] text-slate-900 truncate">{c.fullName}</div>
            <div className="text-[5.5px] font-semibold truncate" style={{ color }}>{c.headline}</div>
          </div>
          <div>
            <div className="text-[5.5px] font-bold uppercase tracking-wider text-slate-800 mb-0.5">Kinh nghiệm nổi bật</div>
            <div className="text-[5.2px] font-bold truncate" style={{ color }}>{exp?.role}</div>
            <div className="text-[4.6px] text-slate-500 truncate">{exp?.company} • {exp?.period}</div>
            <p className="text-[4.6px] text-slate-600 line-clamp-4 leading-snug mt-0.5">{exp?.description}</p>
          </div>
          <div>
            <div className="text-[5.5px] font-bold uppercase tracking-wider text-slate-800 mb-0.5">Mục tiêu</div>
            <p className="text-[4.6px] text-slate-600 line-clamp-3 leading-snug">{c.objective}</p>
          </div>
        </div>
        <div className="col-span-4 p-2 space-y-2 border-l border-slate-100" style={{ backgroundColor: `${color}12` }}>
          <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-white text-[8px] mx-auto" style={{ backgroundColor: color }}>
            {initials}
          </div>
          <div className="space-y-0.5 text-[4.5px] text-slate-600">
            <div className="font-bold uppercase text-[4.8px]" style={{ color }}>Liên hệ</div>
            <div className="truncate">{c.phone}</div>
            <div className="truncate">{c.districtHanoi}</div>
          </div>
          <div className="space-y-0.5">
            <div className="font-bold uppercase text-[4.8px]" style={{ color }}>Kỹ năng</div>
            {skills.map((sk) => (
              <div key={sk} className="text-[4.4px] font-medium text-slate-700 truncate">• {sk}</div>
            ))}
          </div>
          <div className="space-y-0.5">
            <div className="font-bold uppercase text-[4.8px]" style={{ color }}>Học vấn</div>
            <div className="text-[4.4px] font-bold text-slate-800 line-clamp-2">{edu?.school}</div>
          </div>
        </div>
      </div>
    );
  }

  // 4. HARVARD SERIF (1 cột kinh điển căn giữa, font Serif, ATS 100%)
  if (layout === "harvard_serif") {
    return (
      <div className="w-48 h-64 bg-white rounded-sm shadow-lg border border-slate-300 p-3 space-y-2 font-serif select-none">
        <div className="text-center border-b-2 border-slate-900 pb-1.5">
          <div className="font-bold text-[8.5px] uppercase tracking-wider text-slate-900 truncate">
            {c.fullName}
          </div>
          <div className="text-[5.2px] text-slate-600 truncate mt-0.5">{c.headline}</div>
          <div className="text-[4.3px] text-slate-500 truncate mt-0.5">{c.districtHanoi} | {c.phone}</div>
        </div>
        <div className="space-y-0.5">
          <div className="text-[5.5px] font-bold uppercase border-b border-slate-500 text-slate-900">Education</div>
          <div className="flex justify-between text-[4.8px] font-bold text-slate-800">
            <span className="truncate pr-1">{edu?.school}</span>
            <span className="shrink-0 font-normal text-slate-500">{edu?.period}</span>
          </div>
          <div className="text-[4.5px] text-slate-600 italic truncate">{edu?.degree} {edu?.gpa ? `• GPA ${edu.gpa}` : ""}</div>
        </div>
        <div className="space-y-0.5">
          <div className="text-[5.5px] font-bold uppercase border-b border-slate-500 text-slate-900">Experience</div>
          <div className="flex justify-between text-[4.8px] font-bold text-slate-800">
            <span className="truncate pr-1">{exp?.company}</span>
            <span className="shrink-0 font-normal text-slate-500">{exp?.period}</span>
          </div>
          <div className="text-[4.5px] italic text-slate-700 truncate">{exp?.role}</div>
          <p className="text-[4.5px] text-slate-600 line-clamp-3 leading-snug">{exp?.description}</p>
        </div>
        <div className="space-y-0.5">
          <div className="text-[5.5px] font-bold uppercase border-b border-slate-500 text-slate-900">Technical Skills</div>
          <p className="text-[4.5px] text-slate-700 line-clamp-2 leading-snug">{c.skills}</p>
        </div>
      </div>
    );
  }

  // 5. EXECUTIVE CLEAN (1 cột thanh lịch với dải accent dọc bên trái từng tiêu đề)
  if (layout === "executive_clean") {
    return (
      <div
        className="w-48 h-64 bg-white rounded-sm shadow-lg border border-slate-200 p-3 space-y-2 select-none"
        style={{ borderLeft: `5px solid ${color}` }}
      >
        <div className="border-b border-slate-100 pb-1.5 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-extrabold text-[8.5px] text-slate-900 truncate">{c.fullName}</div>
            <div className="text-[5.3px] font-semibold truncate" style={{ color }}>{c.headline}</div>
          </div>
          <div className="text-[4.3px] text-slate-400 text-right shrink-0">
            <div>{c.districtHanoi}</div>
            <div>{c.phone}</div>
          </div>
        </div>
        <div className="pl-1.5 border-l-2 space-y-0.5" style={{ borderColor: color }}>
          <div className="text-[5.2px] font-extrabold uppercase text-slate-800">Tóm tắt năng lực</div>
          <p className="text-[4.6px] text-slate-600 line-clamp-2 leading-snug">{c.objective}</p>
        </div>
        <div className="pl-1.5 border-l-2 space-y-0.5" style={{ borderColor: color }}>
          <div className="text-[5.2px] font-extrabold uppercase text-slate-800">Kinh nghiệm làm việc</div>
          <div className="text-[5px] font-bold text-slate-900 truncate">{exp?.role} — {exp?.company}</div>
          <p className="text-[4.6px] text-slate-600 line-clamp-3 leading-snug">{exp?.description}</p>
        </div>
        <div className="pl-1.5 border-l-2 space-y-1" style={{ borderColor: color }}>
          <div className="text-[5.2px] font-extrabold uppercase text-slate-800">Chuyên môn chính</div>
          <div className="flex flex-wrap gap-0.5">
            {skills.map((sk) => (
              <span
                key={sk}
                className="px-1 py-0.5 rounded-xs text-[4.4px] font-semibold border"
                style={{ borderColor: `${color}45`, color, backgroundColor: `${color}08` }}
              >
                {sk}
              </span>
            ))}
          </div>
        </div>
        <div className="pt-1 border-t border-slate-100 text-[4.5px] text-slate-500 truncate">
          {edu?.school} • {edu?.period}
        </div>
      </div>
    );
  }

  // 6. TIMELINE DOT (1 cột có đường trục thời gian chấm tròn)
  if (layout === "timeline_dot") {
    return (
      <div
        className="w-48 h-64 bg-white rounded-sm shadow-lg border border-slate-200 p-3 space-y-2 select-none"
        style={{ borderTop: `4px solid ${color}` }}
      >
        <div className="flex items-center gap-2 pb-1.5 border-b border-slate-100">
          <div className="w-7 h-7 rounded-md flex items-center justify-center text-white font-bold text-[7.5px] shrink-0" style={{ backgroundColor: color }}>
            {initials}
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-[8px] text-slate-900 truncate">{c.fullName}</div>
            <div className="text-[5px] text-slate-500 truncate">{c.headline}</div>
          </div>
        </div>
        <div className="relative pl-3 border-l-2 space-y-2" style={{ borderColor: `${color}40` }}>
          <div className="relative">
            <span className="absolute -left-[15.5px] top-0.5 w-2 h-2 rounded-full border border-white" style={{ backgroundColor: color }} />
            <div className="text-[5.2px] font-bold uppercase" style={{ color }}>Kinh nghiệm</div>
            <div className="text-[5px] font-bold text-slate-900 truncate">{exp?.role}</div>
            <div className="text-[4.4px] text-slate-500 truncate">{exp?.company} ({exp?.period})</div>
            <p className="text-[4.5px] text-slate-600 line-clamp-2 leading-snug">{exp?.description}</p>
          </div>
          <div className="relative">
            <span className="absolute -left-[15.5px] top-0.5 w-2 h-2 rounded-full border border-white" style={{ backgroundColor: color }} />
            <div className="text-[5.2px] font-bold uppercase" style={{ color }}>Học vấn</div>
            <div className="text-[5px] font-bold text-slate-900 truncate">{edu?.school}</div>
            <div className="text-[4.4px] text-slate-500 truncate">{edu?.degree} • {edu?.period}</div>
          </div>
          <div className="relative">
            <span className="absolute -left-[15.5px] top-0.5 w-2 h-2 rounded-full border border-white" style={{ backgroundColor: color }} />
            <div className="text-[5.2px] font-bold uppercase" style={{ color }}>Kỹ năng</div>
            <div className="flex flex-wrap gap-0.5 mt-0.5">
              {skills.map((sk) => (
                <span key={sk} className="px-1 py-0.5 rounded bg-slate-100 text-slate-700 text-[4.4px] font-medium">
                  {sk}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 7. SPLIT HEADER GRID (Header 2 khối tên đậm + hộp liên hệ viền màu, dưới là 2 cột 60/40)
  if (layout === "split_header_grid") {
    return (
      <div className="w-48 h-64 bg-white rounded-sm shadow-lg border border-slate-200 p-2.5 flex flex-col gap-2 select-none">
        <div className="grid grid-cols-12 gap-1.5 pb-1.5 border-b-2" style={{ borderColor: color }}>
          <div className="col-span-7 min-w-0">
            <div className="font-black text-[8.5px] uppercase tracking-tight leading-tight truncate" style={{ color }}>
              {c.fullName}
            </div>
            <div className="text-[5px] font-semibold text-slate-600 truncate mt-0.5">{c.headline}</div>
          </div>
          <div className="col-span-5 rounded-xs border px-1.5 py-1 text-[4.2px] text-slate-600 space-y-0.5" style={{ borderColor: `${color}50`, backgroundColor: `${color}08` }}>
            <div className="truncate">{c.phone}</div>
            <div className="truncate">{c.districtHanoi}</div>
            <div className="truncate">{c.email}</div>
          </div>
        </div>
        <div className="grid grid-cols-12 gap-2 flex-1">
          <div className="col-span-7 space-y-1.5">
            <div className="px-1 py-0.5 rounded-xs text-[4.8px] font-bold uppercase text-white inline-block" style={{ backgroundColor: color }}>
              Kinh nghiệm
            </div>
            <div className="text-[5px] font-bold text-slate-900 truncate">{exp?.role}</div>
            <div className="text-[4.4px] text-slate-500 truncate">{exp?.company}</div>
            <p className="text-[4.5px] text-slate-600 line-clamp-4 leading-snug">{exp?.description}</p>
            <div className="px-1 py-0.5 rounded-xs text-[4.8px] font-bold uppercase text-white inline-block" style={{ backgroundColor: color }}>
              Mục tiêu
            </div>
            <p className="text-[4.4px] text-slate-600 line-clamp-2 leading-snug">{c.objective}</p>
          </div>
          <div className="col-span-5 space-y-1.5 border-l border-slate-200 pl-1.5">
            <div className="text-[5px] font-extrabold uppercase" style={{ color }}>Kỹ năng</div>
            <div className="space-y-1">
              {skills.map((sk, idx) => (
                <div key={sk}>
                  <div className="text-[4.3px] font-semibold text-slate-700 truncate">{sk}</div>
                  <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ backgroundColor: color, width: `${88 - idx * 10}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="text-[5px] font-extrabold uppercase pt-1" style={{ color }}>Học vấn</div>
            <div className="text-[4.4px] font-bold text-slate-800 line-clamp-2">{edu?.school}</div>
          </div>
        </div>
      </div>
    );
  }

  // 8. SIDEBAR LEFT (Mặc định: 2 cột truyền thống sidebar trái nhạt)
  return (
    <div
      className="w-48 h-64 bg-white rounded-sm shadow-lg border border-slate-200 overflow-hidden grid grid-cols-12 text-[6px] select-none"
      style={{ borderTop: `4px solid ${color}` }}
    >
      <div className="col-span-4 p-2 space-y-2 border-r border-slate-100" style={{ backgroundColor: `${color}12` }}>
        <div
          className="w-8 h-8 rounded-full mx-auto flex items-center justify-center text-white font-bold text-[8px]"
          style={{ backgroundColor: color }}
        >
          {initials}
        </div>
        <div className="space-y-0.5 text-[4.5px] text-slate-600">
          <div className="font-extrabold uppercase text-[4.8px]" style={{ color }}>Liên hệ</div>
          <div className="truncate">{c.phone}</div>
          <div className="truncate">{c.districtHanoi}</div>
        </div>
        <div className="space-y-1">
          <div className="font-extrabold uppercase text-[4.8px]" style={{ color }}>Kỹ năng</div>
          <div className="flex flex-wrap gap-0.5">
            {skills.map((sk) => (
              <span key={sk} className="px-1 py-0.5 rounded bg-white border border-slate-200 text-[4.2px] text-slate-700 font-medium">
                {sk}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="col-span-8 p-2.5 space-y-2">
        <div>
          <div className="font-extrabold text-[8.5px] truncate" style={{ color }}>{c.fullName}</div>
          <div className="text-[5.2px] text-slate-500 truncate">{c.headline}</div>
        </div>
        <div className="space-y-0.5">
          <div className="text-[5px] font-extrabold uppercase border-b pb-0.5" style={{ color, borderColor: `${color}35` }}>
            Mục tiêu
          </div>
          <p className="text-[4.6px] text-slate-600 line-clamp-2 leading-snug">{c.objective}</p>
        </div>
        <div className="space-y-0.5">
          <div className="text-[5px] font-extrabold uppercase border-b pb-0.5" style={{ color, borderColor: `${color}35` }}>
            Kinh nghiệm
          </div>
          <div className="text-[5px] font-bold text-slate-900 truncate">{exp?.role}</div>
          <div className="text-[4.4px] text-slate-500 truncate">{exp?.company}</div>
          <p className="text-[4.5px] text-slate-600 line-clamp-3 leading-snug">{exp?.description}</p>
        </div>
        <div className="space-y-0.5">
          <div className="text-[5px] font-extrabold uppercase border-b pb-0.5" style={{ color, borderColor: `${color}35` }}>
            Học vấn
          </div>
          <div className="text-[4.6px] font-bold text-slate-800 truncate">{edu?.school}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Bản xem trước A4 đầy đủ khớp chính xác với 1 trong 8 bố cục trên.
 */
export function CVTemplateFullPreview({
  code,
  style,
  themeColorHex,
  fontFamily = "Roboto",
  defaultSections,
  defaultContent,
}: CVTemplateVisualProps) {
  const color = themeColorHex || "#00b14f";
  const layout = resolveCVLayout(code, style);
  const sections =
    defaultSections && defaultSections.length > 0
      ? defaultSections
      : ["personal_info", "objective", "experience", "education", "skills", "certificates"];
  const has = (sec: string) => sections.includes(sec);

  const c: CVTemplateContentData = {
    ...FALLBACK_CV_CONTENT,
    ...(defaultContent || {}),
  };
  const skillList = (c.skills || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const initials = getInitials(c.fullName);

  const fontStyle =
    layout === "harvard_serif"
      ? "Georgia, 'Times New Roman', serif"
      : `${fontFamily}, ui-sans-serif, system-ui, sans-serif`;

  const renderExperience = (accentColor: string) =>
    has("experience") && (c.experience || []).length > 0 ? (
      <div className="space-y-2">
        {(c.experience || []).map((exp, i) => (
          <div key={i} className="text-[11px]">
            <div className="flex justify-between font-bold text-slate-900">
              <span>{exp.company}</span>
              <span className="font-normal text-slate-500 shrink-0 ml-2">{exp.period}</span>
            </div>
            <div className="font-semibold" style={{ color: accentColor }}>{exp.role}</div>
            <p className="text-slate-600 leading-relaxed mt-0.5">{exp.description}</p>
          </div>
        ))}
      </div>
    ) : null;

  const renderEducation = () =>
    has("education") && (c.education || []).length > 0 ? (
      <div className="space-y-2">
        {(c.education || []).map((edu, i) => (
          <div key={i} className="text-[11px]">
            <div className="flex justify-between font-bold text-slate-900">
              <span>{edu.school}</span>
              <span className="font-normal text-slate-500 shrink-0 ml-2">{edu.period}</span>
            </div>
            <div className="text-slate-700">
              {edu.degree}
              {edu.gpa ? ` • GPA: ${edu.gpa}` : ""}
            </div>
            {edu.description && <p className="text-slate-600 mt-0.5">{edu.description}</p>}
          </div>
        ))}
      </div>
    ) : null;

  const renderCerts = () =>
    has("certificates") && (c.certificates || []).length > 0 ? (
      <ul className="space-y-1 text-[11px] text-slate-700">
        {(c.certificates || []).map((cert, i) => (
          <li key={i} className="flex justify-between gap-2">
            <span>• {cert.name}</span>
            <span className="text-slate-400 shrink-0">{cert.time}</span>
          </li>
        ))}
      </ul>
    ) : null;

  // 1. SIDEBAR DARK
  if (layout === "sidebar_dark") {
    return (
      <div
        className="w-full max-w-[600px] bg-white rounded-lg shadow-xl border border-slate-200 overflow-hidden grid grid-cols-12 text-xs"
        style={{ fontFamily: fontStyle }}
      >
        <div
          className="col-span-4 p-5 text-white space-y-5"
          style={{ background: `linear-gradient(180deg, #0f172a 0%, ${color} 165%)` }}
        >
          <div className="text-center space-y-2">
            <div
              className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center font-extrabold text-xl border border-white/25"
              style={{ backgroundColor: `${color}cc` }}
            >
              {initials}
            </div>
            <h1 className="text-base font-extrabold leading-tight">{c.fullName}</h1>
            <p className="text-[11px] text-white/80">{c.headline}</p>
          </div>
          {has("personal_info") && (
            <div className="space-y-1.5 text-[10.5px] text-white/85 border-t border-white/15 pt-3">
              <div className="flex items-center gap-1.5"><Phone className="w-3 h-3 shrink-0" /><span>{c.phone}</span></div>
              <div className="flex items-center gap-1.5"><Mail className="w-3 h-3 shrink-0" /><span className="truncate">{c.email}</span></div>
              <div className="flex items-center gap-1.5"><MapPin className="w-3 h-3 shrink-0" /><span>{c.districtHanoi}</span></div>
              {c.website && <div className="flex items-center gap-1.5"><Globe className="w-3 h-3 shrink-0" /><span className="truncate">{c.website}</span></div>}
            </div>
          )}
          {has("skills") && skillList.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-white/75">Kỹ năng</h4>
              <div className="flex flex-wrap gap-1">
                {skillList.map((sk) => (
                  <span key={sk} className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-medium">{sk}</span>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="col-span-8 p-6 space-y-4">
          {has("objective") && (
            <div>
              <h4 className="font-bold uppercase tracking-wider text-[11px] border-b pb-1 mb-1.5" style={{ color, borderColor: `${color}40` }}>Mục tiêu nghề nghiệp</h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">{c.objective}</p>
            </div>
          )}
          <div>
            <h4 className="font-bold uppercase tracking-wider text-[11px] border-b pb-1 mb-1.5" style={{ color, borderColor: `${color}40` }}>Kinh nghiệm làm việc</h4>
            {renderExperience(color)}
          </div>
          <div>
            <h4 className="font-bold uppercase tracking-wider text-[11px] border-b pb-1 mb-1.5" style={{ color, borderColor: `${color}40` }}>Học vấn</h4>
            {renderEducation()}
          </div>
          {has("certificates") && (c.certificates || []).length > 0 && (
            <div>
              <h4 className="font-bold uppercase tracking-wider text-[11px] border-b pb-1 mb-1.5" style={{ color, borderColor: `${color}40` }}>Chứng chỉ</h4>
              {renderCerts()}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 2. BANNER HERO
  if (layout === "banner_hero") {
    return (
      <div
        className="w-full max-w-[600px] bg-white rounded-lg shadow-xl border border-slate-200 overflow-hidden text-xs"
        style={{ fontFamily: fontStyle }}
      >
        <div className="p-6 text-white flex items-center gap-4" style={{ backgroundColor: color }}>
          <div className="w-16 h-16 rounded-full bg-white/20 border-2 border-white/70 flex items-center justify-center font-extrabold text-xl shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight">{c.fullName}</h1>
            <p className="text-xs text-white/90 font-medium">{c.headline}</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-white/80 mt-2">
              <span>{c.phone}</span>
              <span>• {c.email}</span>
              <span>• {c.districtHanoi}</span>
            </div>
          </div>
        </div>
        <div className="p-6 grid grid-cols-12 gap-5">
          <div className="col-span-8 space-y-4">
            {has("objective") && (
              <div>
                <h4 className="font-bold uppercase tracking-wider text-[11px] mb-1" style={{ color }}>Giới thiệu bản thân</h4>
                <p className="text-[11px] text-slate-600 leading-relaxed">{c.objective}</p>
              </div>
            )}
            <div>
              <h4 className="font-bold uppercase tracking-wider text-[11px] mb-1.5" style={{ color }}>Kinh nghiệm làm việc</h4>
              {renderExperience(color)}
            </div>
          </div>
          <div className="col-span-4 bg-slate-50 rounded-xl p-4 space-y-4 border border-slate-100">
            {has("skills") && (
              <div>
                <h4 className="font-bold uppercase tracking-wider text-[10.5px] mb-2" style={{ color }}>Kỹ năng</h4>
                <div className="flex flex-wrap gap-1.5">
                  {skillList.map((sk) => (
                    <span key={sk} className="px-2 py-0.5 rounded-full text-[10px] font-semibold" style={{ backgroundColor: `${color}18`, color }}>{sk}</span>
                  ))}
                </div>
              </div>
            )}
            <div>
              <h4 className="font-bold uppercase tracking-wider text-[10.5px] mb-1.5" style={{ color }}>Học vấn</h4>
              {renderEducation()}
            </div>
            {has("certificates") && (c.certificates || []).length > 0 && (
              <div>
                <h4 className="font-bold uppercase tracking-wider text-[10.5px] mb-1.5" style={{ color }}>Chứng chỉ</h4>
                {renderCerts()}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. HARVARD SERIF
  if (layout === "harvard_serif") {
    return (
      <div
        className="w-full max-w-[580px] bg-white rounded-md shadow-xl border border-slate-300 p-7 text-slate-900 space-y-4 text-xs"
        style={{ fontFamily: fontStyle }}
      >
        <div className="text-center border-b-2 border-slate-900 pb-3">
          <h1 className="text-xl font-bold uppercase tracking-wider text-slate-900">{c.fullName}</h1>
          <p className="text-xs font-semibold text-slate-700 mt-0.5">{c.headline}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-2 text-[11px] text-slate-600 mt-1.5">
            <span>{c.districtHanoi}</span>
            <span>|</span>
            <span>{c.phone}</span>
            <span>|</span>
            <span>{c.email}</span>
          </div>
        </div>
        {has("objective") && (
          <div>
            <h4 className="font-bold uppercase text-[11px] border-b border-slate-500 pb-0.5 mb-1.5">Summary</h4>
            <p className="text-[11px] text-slate-700 leading-relaxed">{c.objective}</p>
          </div>
        )}
        <div>
          <h4 className="font-bold uppercase text-[11px] border-b border-slate-500 pb-0.5 mb-1.5">Education</h4>
          {renderEducation()}
        </div>
        <div>
          <h4 className="font-bold uppercase text-[11px] border-b border-slate-500 pb-0.5 mb-1.5">Experience</h4>
          {renderExperience("#1e293b")}
        </div>
        {has("skills") && (
          <div>
            <h4 className="font-bold uppercase text-[11px] border-b border-slate-500 pb-0.5 mb-1.5">Technical Skills</h4>
            <p className="text-[11px] text-slate-700 leading-relaxed">{c.skills}</p>
          </div>
        )}
        {has("certificates") && (c.certificates || []).length > 0 && (
          <div>
            <h4 className="font-bold uppercase text-[11px] border-b border-slate-500 pb-0.5 mb-1.5">Certifications</h4>
            {renderCerts()}
          </div>
        )}
      </div>
    );
  }

  // 4. EXECUTIVE CLEAN
  if (layout === "executive_clean") {
    return (
      <div
        className="w-full max-w-[580px] bg-white rounded-md shadow-xl border border-slate-200 p-7 space-y-4 text-xs"
        style={{ fontFamily: fontStyle, borderLeft: `6px solid ${color}` }}
      >
        <div className="flex flex-wrap justify-between items-start gap-3 border-b border-slate-200 pb-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">{c.fullName}</h1>
            <p className="text-xs font-semibold mt-0.5" style={{ color }}>{c.headline}</p>
          </div>
          <div className="text-[11px] text-slate-500 text-right space-y-0.5">
            <div>{c.phone}</div>
            <div>{c.email}</div>
            <div>{c.districtHanoi}</div>
          </div>
        </div>
        {has("objective") && (
          <div className="pl-3 border-l-2" style={{ borderColor: color }}>
            <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-900 mb-1">Tóm tắt năng lực</h4>
            <p className="text-[11px] text-slate-600 leading-relaxed">{c.objective}</p>
          </div>
        )}
        <div className="pl-3 border-l-2" style={{ borderColor: color }}>
          <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-900 mb-1.5">Kinh nghiệm làm việc</h4>
          {renderExperience(color)}
        </div>
        <div className="pl-3 border-l-2" style={{ borderColor: color }}>
          <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-900 mb-1.5">Học vấn</h4>
          {renderEducation()}
        </div>
        {has("skills") && (
          <div className="pl-3 border-l-2" style={{ borderColor: color }}>
            <h4 className="font-bold uppercase tracking-wider text-[11px] text-slate-900 mb-1.5">Kỹ năng chuyên môn</h4>
            <div className="flex flex-wrap gap-1.5">
              {skillList.map((sk) => (
                <span key={sk} className="px-2 py-0.5 rounded border text-[10.5px] font-semibold" style={{ borderColor: `${color}50`, color, backgroundColor: `${color}0a` }}>{sk}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // 5. TIMELINE DOT
  if (layout === "timeline_dot") {
    return (
      <div
        className="w-full max-w-[580px] bg-white rounded-md shadow-xl border border-slate-200 p-7 space-y-5 text-xs"
        style={{ fontFamily: fontStyle, borderTop: `6px solid ${color}` }}
      >
        <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-extrabold text-base shrink-0" style={{ backgroundColor: color }}>
            {initials}
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">{c.fullName}</h1>
            <p className="text-xs font-medium text-slate-600">{c.headline}</p>
            <p className="text-[10.5px] text-slate-400 mt-0.5">{c.districtHanoi} • {c.phone} • {c.email}</p>
          </div>
        </div>
        <div className="relative pl-6 border-l-2 space-y-5" style={{ borderColor: `${color}40` }}>
          {has("objective") && (
            <div className="relative">
              <span className="absolute -left-[31px] top-1 w-3 h-3 rounded-full border-2 border-white shadow-xs" style={{ backgroundColor: color }} />
              <h4 className="font-bold uppercase text-[11px] mb-1" style={{ color }}>Mục tiêu nghề nghiệp</h4>
              <p className="text-[11px] text-slate-600 leading-relaxed">{c.objective}</p>
            </div>
          )}
          <div className="relative">
            <span className="absolute -left-[31px] top-1 w-3 h-3 rounded-full border-2 border-white shadow-xs" style={{ backgroundColor: color }} />
            <h4 className="font-bold uppercase text-[11px] mb-1.5" style={{ color }}>Kinh nghiệm & Dự án</h4>
            {renderExperience(color)}
          </div>
          <div className="relative">
            <span className="absolute -left-[31px] top-1 w-3 h-3 rounded-full border-2 border-white shadow-xs" style={{ backgroundColor: color }} />
            <h4 className="font-bold uppercase text-[11px] mb-1.5" style={{ color }}>Học vấn</h4>
            {renderEducation()}
          </div>
          {has("skills") && (
            <div className="relative">
              <span className="absolute -left-[31px] top-1 w-3 h-3 rounded-full border-2 border-white shadow-xs" style={{ backgroundColor: color }} />
              <h4 className="font-bold uppercase text-[11px] mb-1.5" style={{ color }}>Kỹ năng</h4>
              <div className="flex flex-wrap gap-1.5">
                {skillList.map((sk) => (
                  <span key={sk} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10.5px] font-medium">{sk}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 6. SPLIT HEADER GRID
  if (layout === "split_header_grid") {
    return (
      <div
        className="w-full max-w-[600px] bg-white rounded-md shadow-xl border border-slate-200 p-6 space-y-4 text-xs"
        style={{ fontFamily: fontStyle }}
      >
        <div className="grid grid-cols-12 gap-3 pb-3 border-b-2" style={{ borderColor: color }}>
          <div className="col-span-7">
            <h1 className="text-xl font-black uppercase tracking-tight" style={{ color }}>{c.fullName}</h1>
            <p className="text-xs font-semibold text-slate-700 mt-0.5">{c.headline}</p>
          </div>
          <div className="col-span-5 rounded-md border p-2.5 text-[10.5px] text-slate-600 space-y-0.5" style={{ borderColor: `${color}50`, backgroundColor: `${color}08` }}>
            <div>{c.phone}</div>
            <div className="truncate">{c.email}</div>
            <div>{c.districtHanoi}</div>
          </div>
        </div>
        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-7 space-y-4">
            <div>
              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white mb-1.5" style={{ backgroundColor: color }}>Kinh nghiệm</span>
              {renderExperience(color)}
            </div>
            {has("objective") && (
              <div>
                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white mb-1.5" style={{ backgroundColor: color }}>Mục tiêu</span>
                <p className="text-[11px] text-slate-600 leading-relaxed">{c.objective}</p>
              </div>
            )}
          </div>
          <div className="col-span-5 border-l border-slate-200 pl-4 space-y-4">
            {has("skills") && (
              <div>
                <h4 className="font-extrabold uppercase text-[11px] mb-2" style={{ color }}>Kỹ năng</h4>
                <div className="space-y-2">
                  {skillList.slice(0, 6).map((sk, idx) => (
                    <div key={sk}>
                      <div className="text-[10.5px] font-semibold text-slate-700">{sk}</div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mt-0.5">
                        <div className="h-full rounded-full" style={{ backgroundColor: color, width: `${Math.max(55, 92 - idx * 6)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div>
              <h4 className="font-extrabold uppercase text-[11px] mb-1.5" style={{ color }}>Học vấn</h4>
              {renderEducation()}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 7. SIDEBAR RIGHT & 8. SIDEBAR LEFT
  const isRight = layout === "sidebar_right";
  const sidebarEl = (
    <div className={`col-span-4 p-5 space-y-4 ${isRight ? "border-l" : "border-r"} border-slate-100`} style={{ backgroundColor: `${color}12` }}>
      <div className="w-16 h-16 rounded-full mx-auto flex items-center justify-center font-extrabold text-xl text-white" style={{ backgroundColor: color }}>
        {initials}
      </div>
      <div className="space-y-1 text-[10.5px] text-slate-600">
        <h4 className="font-extrabold uppercase text-[10.5px] mb-1" style={{ color }}>Liên hệ</h4>
        <div className="flex items-center gap-1.5"><Phone className="w-3 h-3 shrink-0" /><span>{c.phone}</span></div>
        <div className="flex items-center gap-1.5"><Mail className="w-3 h-3 shrink-0" /><span className="truncate">{c.email}</span></div>
        <div className="flex items-center gap-1.5"><MapPin className="w-3 h-3 shrink-0" /><span>{c.districtHanoi}</span></div>
      </div>
      {has("skills") && (
        <div className="space-y-1.5">
          <h4 className="font-extrabold uppercase text-[10.5px]" style={{ color }}>Kỹ năng</h4>
          <div className="flex flex-wrap gap-1">
            {skillList.map((sk) => (
              <span key={sk} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-medium text-slate-700">{sk}</span>
            ))}
          </div>
        </div>
      )}
      {has("certificates") && (c.certificates || []).length > 0 && (
        <div>
          <h4 className="font-extrabold uppercase text-[10.5px] mb-1" style={{ color }}>Chứng chỉ</h4>
          {renderCerts()}
        </div>
      )}
    </div>
  );
  const mainEl = (
    <div className="col-span-8 p-6 space-y-4">
      <div className="border-b-2 pb-2" style={{ borderColor: color }}>
        <h1 className="text-xl font-extrabold" style={{ color }}>{c.fullName}</h1>
        <p className="text-xs text-slate-600 font-medium">{c.headline}</p>
      </div>
      {has("objective") && (
        <div>
          <h4 className="font-bold uppercase tracking-wider text-[11px] mb-1" style={{ color }}>Mục tiêu nghề nghiệp</h4>
          <p className="text-[11px] text-slate-600 leading-relaxed">{c.objective}</p>
        </div>
      )}
      <div>
        <h4 className="font-bold uppercase tracking-wider text-[11px] mb-1.5" style={{ color }}>Kinh nghiệm làm việc</h4>
        {renderExperience(color)}
      </div>
      <div>
        <h4 className="font-bold uppercase tracking-wider text-[11px] mb-1.5" style={{ color }}>Học vấn</h4>
        {renderEducation()}
      </div>
    </div>
  );

  return (
    <div
      className="w-full max-w-[600px] bg-white rounded-lg shadow-xl border border-slate-200 overflow-hidden grid grid-cols-12 text-xs"
      style={{ fontFamily: fontStyle, borderTop: `5px solid ${color}` }}
    >
      {isRight ? (
        <>
          {mainEl}
          {sidebarEl}
        </>
      ) : (
        <>
          {sidebarEl}
          {mainEl}
        </>
      )}
    </div>
  );
}
