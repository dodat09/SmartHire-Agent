"use client";

import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  User,
  Phone,
  Mail,
  Globe,
  MapPin,
  Target,
  GraduationCap,
  Briefcase,
  Users,
  Award,
  Code2,
} from "lucide-react";

export interface CVCardThumbnailProps {
  candidateName?: string;
  candidateTitle?: string;
  avatarUrl?: string;
  themeColor?: string;
  sectionOrder?: string[];
  contentJson?: any;
  atsScore: number;
  viewsCount: number;
}

const VIRTUAL_PAPER_WIDTH = 660;

const CVCardThumbnail = memo(function CVCardThumbnail({
  candidateName,
  candidateTitle,
  avatarUrl,
  themeColor,
  sectionOrder,
  contentJson,
  atsScore,
  viewsCount,
}: CVCardThumbnailProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.42);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScale(w / VIRTUAL_PAPER_WIDTH);
      }
    };
    updateScale();
    if (typeof ResizeObserver !== "undefined") {
      const obs = new ResizeObserver(updateScale);
      obs.observe(el);
      return () => obs.disconnect();
    }
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);

  const parsed = useMemo(() => {
    const raw = contentJson && typeof contentJson === "object" ? contentJson : {};
    const pInfo = raw.personalInfo && typeof raw.personalInfo === "object" ? raw.personalInfo : {};

    const fullName =
      pInfo.fullName || raw.fullName || raw.full_name || candidateName || "Ứng viên SmartHire";
    const jobTitle =
      pInfo.jobTitle ||
      pInfo.title ||
      raw.jobTitle ||
      raw.position_title ||
      candidateTitle ||
      "Lập trình viên";
    const avatar = raw.avatarUrl || pInfo.avatarUrl || avatarUrl || "";
    const color = raw.themeColor || themeColor || "#00b14f";

    const dob = pInfo.dob || pInfo.birthDate || raw.dob || raw.birthDate || "";
    const gender = pInfo.gender || raw.gender || "";
    const phone = pInfo.phone || raw.phone || "";
    const email = pInfo.email || raw.email || "";
    const website = pInfo.website || pInfo.github || raw.website || raw.github || "";
    const address = pInfo.address || raw.address || raw.current_location || "";

    const objective = raw.objective || raw.career_objective || "";

    // Education (ưu tiên educationList -> education)
    let eduList: Array<{ school: string; degree: string; period: string; description: string }> = [];
    const eduSource =
      Array.isArray(raw.educationList) && raw.educationList.length > 0
        ? raw.educationList
        : Array.isArray(raw.education)
        ? raw.education
        : [];
    eduList = eduSource.map((e: any) => ({
      school: e?.school || e?.institution || "",
      degree: e?.degree || e?.major || "",
      period: e?.period || e?.time || "",
      description: e?.description || e?.details || "",
    })).filter((e: any) => e.school || e.degree || e.description);

    // Experience (ưu tiên experienceList -> work_experience -> experience)
    let expList: Array<{ company: string; role: string; period: string; description: string }> = [];
    const expSource =
      Array.isArray(raw.experienceList) && raw.experienceList.length > 0
        ? raw.experienceList
        : Array.isArray(raw.work_experience) && raw.work_experience.length > 0
        ? raw.work_experience
        : Array.isArray(raw.experience)
        ? raw.experience
        : [];
    expList = expSource.map((ex: any) => ({
      company: ex?.company || ex?.company_name || "",
      role: ex?.role || ex?.position || ex?.position_title || "",
      period: ex?.period || ex?.time || "",
      description:
        ex?.description ||
        (Array.isArray(ex?.key_achievements) ? ex.key_achievements.join("\n• ") : ""),
    })).filter((ex: any) => ex.company || ex.role || ex.description);

    // Activities
    const actSource =
      Array.isArray(raw.activitiesList) && raw.activitiesList.length > 0
        ? raw.activitiesList
        : Array.isArray(raw.activities)
        ? raw.activities
        : [];
    const activitiesList: Array<{
      organization: string;
      role: string;
      period: string;
      description: string;
    }> = actSource
      .map((a: any) => ({
        organization: a?.organization || a?.name || "",
        role: a?.role || "",
        period: a?.period || a?.time || "",
        description: a?.description || "",
      }))
      .filter((a: any) => a.organization || a.role || a.description);

    // Certificates
    const certSource =
      Array.isArray(raw.certificatesList) && raw.certificatesList.length > 0
        ? raw.certificatesList
        : Array.isArray(raw.certificates) && raw.certificates.length > 0
        ? raw.certificates
        : Array.isArray(raw.certifications_awards)
        ? raw.certifications_awards
        : [];
    const certificatesList: Array<{ name: string; time: string }> = certSource
      .map((c: any) =>
        typeof c === "string"
          ? { name: c, time: "" }
          : { name: c?.name || c?.title || "", time: c?.time || c?.year || "" }
      )
      .filter((c: any) => c.name);

    // Skills
    const rawSkills = raw.skills || raw.technical_skills || [];
    const skills: string[] = Array.isArray(rawSkills)
      ? rawSkills
          .map((s: any) => (typeof s === "string" ? s : s?.name || ""))
          .filter(Boolean)
      : [];

    const visible = raw.visibleSections && typeof raw.visibleSections === "object" ? raw.visibleSections : {};
    const defaultOrder = ["objective", "education", "experience", "activities", "certificates"];
    const orderSource =
      Array.isArray(raw.sectionOrder) && raw.sectionOrder.length > 0
        ? raw.sectionOrder
        : Array.isArray(sectionOrder) && sectionOrder.length > 0
        ? sectionOrder
        : defaultOrder;
    const normalizedOrder: string[] = orderSource
      .map((s: string) => {
        if (s === "work_experience") return "experience";
        if (s === "career_objective") return "objective";
        if (s === "certifications_awards" || s === "certifications") return "certificates";
        return s;
      })
      .filter((s: string) => defaultOrder.includes(s));
    for (const s of defaultOrder) {
      if (!normalizedOrder.includes(s)) normalizedOrder.push(s);
    }

    return {
      fullName,
      jobTitle,
      avatar,
      color,
      dob,
      gender,
      phone,
      email,
      website,
      address,
      objective,
      eduList,
      expList,
      activitiesList,
      certificatesList,
      skills,
      visible,
      order: normalizedOrder,
    };
  }, [avatarUrl, candidateName, candidateTitle, contentJson, sectionOrder, themeColor]);

  return (
    <div
      ref={containerRef}
      className="relative w-full aspect-[1/1.32] bg-white rounded-xl shadow-xs border border-slate-200/90 overflow-hidden select-none"
    >
      {/* Khung giấy A4 ảo khổ 660px thu nhỏ chính xác bằng CSS transform scale */}
      <div
        className="origin-top-left bg-white text-slate-800 pointer-events-none"
        style={{
          width: `${VIRTUAL_PAPER_WIDTH}px`,
          minHeight: `${Math.round(VIRTUAL_PAPER_WIDTH * 1.32)}px`,
          transform: `scale(${scale})`,
          padding: "28px 34px 44px 34px",
        }}
      >
        {/* 1. HEADER CV (Khớp 100% thiết kế CV Builder) */}
        <div className="flex items-start gap-6 pb-5 border-b border-slate-200">
          {parsed.avatar ? (
            <img
              src={parsed.avatar}
              alt={parsed.fullName}
              className="w-[104px] h-[126px] object-cover rounded-lg border border-slate-200 shrink-0 shadow-2xs"
            />
          ) : (
            <div
              className="w-[104px] h-[126px] rounded-lg flex items-center justify-center text-white font-black text-3xl shrink-0"
              style={{ backgroundColor: parsed.color }}
            >
              {parsed.fullName.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <h3
              className="text-[24px] font-black uppercase tracking-tight leading-tight"
              style={{ color: parsed.color }}
            >
              {parsed.fullName}
            </h3>
            <p className="text-[14px] font-semibold text-slate-600 mt-1">{parsed.jobTitle}</p>

            <div className="grid grid-cols-2 gap-x-5 gap-y-1.5 mt-3 text-[11.5px] text-slate-600">
              {parsed.dob && (
                <div className="flex items-center gap-1.5 truncate">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Ngày sinh: {parsed.dob}</span>
                </div>
              )}
              {parsed.gender && (
                <div className="flex items-center gap-1.5 truncate">
                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Giới tính: {parsed.gender}</span>
                </div>
              )}
              {parsed.phone && (
                <div className="flex items-center gap-1.5 truncate">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Điện thoại: {parsed.phone}</span>
                </div>
              )}
              {parsed.email && (
                <div className="flex items-center gap-1.5 truncate">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Email: {parsed.email}</span>
                </div>
              )}
              {parsed.website && (
                <div className="flex items-center gap-1.5 truncate">
                  <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{parsed.website}</span>
                </div>
              )}
              {parsed.address && (
                <div className="flex items-center gap-1.5 truncate">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{parsed.address}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2. CÁC MỤC NỘI DUNG THEO ĐÚNG THỨ TỰ THẬT CỦA CV */}
        <div className="mt-5 space-y-5">
          {parsed.order.map((sec) => {
            if (parsed.visible[sec] === false) return null;

            if (sec === "objective" && parsed.objective) {
              return (
                <div key="objective" className="space-y-1.5">
                  <div
                    className="flex items-center gap-2 pb-1 border-b-2 text-[13px] font-extrabold uppercase tracking-wide"
                    style={{ borderColor: parsed.color, color: parsed.color }}
                  >
                    <Target className="w-3.5 h-3.5 shrink-0" />
                    <span>Mục tiêu nghề nghiệp</span>
                  </div>
                  <p className="text-[12px] text-slate-700 leading-relaxed whitespace-pre-line">
                    {parsed.objective}
                  </p>
                </div>
              );
            }

            if (sec === "education" && parsed.eduList.length > 0) {
              return (
                <div key="education" className="space-y-2">
                  <div
                    className="flex items-center gap-2 pb-1 border-b-2 text-[13px] font-extrabold uppercase tracking-wide"
                    style={{ borderColor: parsed.color, color: parsed.color }}
                  >
                    <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                    <span>Học vấn</span>
                  </div>
                  <div className="space-y-2">
                    {parsed.eduList.map((ed, idx) => (
                      <div key={idx} className="space-y-0.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[12.5px] font-bold text-slate-900">{ed.school}</span>
                          {ed.period && (
                            <span className="text-[11px] font-medium text-slate-500 shrink-0">
                              {ed.period}
                            </span>
                          )}
                        </div>
                        {ed.degree && (
                          <p className="text-[12px] font-semibold italic text-slate-700">{ed.degree}</p>
                        )}
                        {ed.description && (
                          <p className="text-[11.5px] text-slate-600 leading-relaxed whitespace-pre-line">
                            {ed.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            if (sec === "experience" && parsed.expList.length > 0) {
              return (
                <div key="experience" className="space-y-2.5">
                  <div
                    className="flex items-center gap-2 pb-1 border-b-2 text-[13px] font-extrabold uppercase tracking-wide"
                    style={{ borderColor: parsed.color, color: parsed.color }}
                  >
                    <Briefcase className="w-3.5 h-3.5 shrink-0" />
                    <span>Kinh nghiệm làm việc</span>
                  </div>
                  <div className="space-y-3">
                    {parsed.expList.map((ex, idx) => (
                      <div key={idx} className="space-y-0.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[12.5px] font-bold text-slate-900">{ex.company}</span>
                          {ex.period && (
                            <span className="text-[11px] font-medium text-slate-500 shrink-0">
                              {ex.period}
                            </span>
                          )}
                        </div>
                        {ex.role && (
                          <p className="text-[12px] font-semibold text-emerald-700">{ex.role}</p>
                        )}
                        {ex.description && (
                          <p className="text-[11.5px] text-slate-700 leading-relaxed whitespace-pre-line">
                            {ex.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            if (sec === "activities" && parsed.activitiesList.length > 0) {
              return (
                <div key="activities" className="space-y-2">
                  <div
                    className="flex items-center gap-2 pb-1 border-b-2 text-[13px] font-extrabold uppercase tracking-wide"
                    style={{ borderColor: parsed.color, color: parsed.color }}
                  >
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>Hoạt động</span>
                  </div>
                  <div className="space-y-2">
                    {parsed.activitiesList.map((act, idx) => (
                      <div key={idx} className="space-y-0.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[12.5px] font-bold text-slate-900">
                            {act.organization}
                          </span>
                          {act.period && (
                            <span className="text-[11px] font-medium text-slate-500 shrink-0">
                              {act.period}
                            </span>
                          )}
                        </div>
                        {act.role && (
                          <p className="text-[12px] font-semibold text-slate-700">{act.role}</p>
                        )}
                        {act.description && (
                          <p className="text-[11.5px] text-slate-600 leading-relaxed whitespace-pre-line">
                            {act.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            if (sec === "certificates" && parsed.certificatesList.length > 0) {
              return (
                <div key="certificates" className="space-y-1.5">
                  <div
                    className="flex items-center gap-2 pb-1 border-b-2 text-[13px] font-extrabold uppercase tracking-wide"
                    style={{ borderColor: parsed.color, color: parsed.color }}
                  >
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>Chứng chỉ</span>
                  </div>
                  <div className="space-y-1">
                    {parsed.certificatesList.map((cert, idx) => (
                      <div key={idx} className="flex items-baseline justify-between gap-2 text-[12px]">
                        <span className="font-medium text-slate-800">• {cert.name}</span>
                        {cert.time && (
                          <span className="text-[11px] text-slate-500 shrink-0">{cert.time}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            }

            return null;
          })}

          {parsed.skills.length > 0 && (
            <div className="space-y-1.5">
              <div
                className="flex items-center gap-2 pb-1 border-b-2 text-[13px] font-extrabold uppercase tracking-wide"
                style={{ borderColor: parsed.color, color: parsed.color }}
              >
                <Code2 className="w-3.5 h-3.5 shrink-0" />
                <span>Kỹ năng chuyên môn</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {parsed.skills.slice(0, 14).map((sk) => (
                  <span
                    key={sk}
                    className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-semibold"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lớp mờ nhẹ dưới đáy + Thanh thông tin ATS & lượt xem luôn rõ ràng */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white via-white/90 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 px-3 py-2 border-t border-slate-100 bg-white/95 flex items-center justify-between text-[10px] text-slate-500">
        <span>
          Điểm ATS: <b className="text-emerald-600 font-bold">{atsScore}/100</b>
        </span>
        <span>{viewsCount} lượt xem</span>
      </div>
    </div>
  );
});

export default CVCardThumbnail;
