"use client";

import React, { useState } from "react";
import { resolveBackendUrl, getBackendBaseUrl } from "@/lib/api";
import {
  X,
  Mail,
  Phone,
  MapPin,
  Globe,
  Briefcase,
  GraduationCap,
  Award,
  Sparkles,
  Printer,
  CheckCircle2,
  FileText,
  Eye,
  User as UserIcon,
  Users,
  Calendar,
  Heart,
  ExternalLink,
  AlertTriangle,
  ShieldAlert
} from "lucide-react";

export interface CVData {
  id: string;
  title: string;
  type: string;
  updatedAt: string;
  isRecent?: boolean;
  applicationId?: string;
  cvBuilderDocumentId?: string;
  resumeId?: string;
  sourceType?: string;
  fileUrl?: string;
  candidate_name?: string;
  candidate_title?: string;
  avatar_url?: string;
  theme_color_hex?: string;
  font_family?: string;
  is_tampered?: boolean;
  tamper_reasons?: string[];
  risk_score?: number;
  content_json?: Record<string, any>;
  content?: Record<string, any>;
}

interface CVPreviewModalProps {
  cv: CVData | null;
  isOpen: boolean;
  onClose: () => void;
  onSelectAndApply?: (cv: CVData) => void;
}

export default function CVPreviewModal({
  cv,
  isOpen,
  onClose,
  onSelectAndApply
}: CVPreviewModalProps) {
  // Xác định xem đây có phải là bản CV tải lên (PDF gốc) hay không
  const isUploadedCv = Boolean(
    cv?.sourceType === "RESUME" ||
    cv?.type?.toLowerCase().includes("tải lên") ||
    cv?.type?.toLowerCase().includes("upload") ||
    (cv?.resumeId && !cv?.cvBuilderDocumentId) ||
    (cv?.title?.toLowerCase().endsWith(".pdf") && !cv?.cvBuilderDocumentId)
  );

  const isBuilderCv = !isUploadedCv && Boolean(
    cv?.cvBuilderDocumentId ||
    cv?.sourceType === "CV_BUILDER"
  );

  // Chuẩn hóa đường dẫn PDF (ưu tiên endpoint xem trực tiếp của backend để không bị 404)
  let pdfUrl = "";
  if (cv?.fileUrl?.startsWith("blob:") || cv?.fileUrl?.startsWith("data:")) {
    pdfUrl = cv.fileUrl;
  } else if (cv?.resumeId) {
    pdfUrl = `${getBackendBaseUrl()}/api/v1/cv-builder/resumes/${cv.resumeId}/view`;
  } else if (cv?.fileUrl) {
    pdfUrl = resolveBackendUrl(cv.fileUrl);
  }

  const [activeTab, setActiveTab] = useState<"topcv" | "pdf">(
    isUploadedCv ? "pdf" : "topcv"
  );

  React.useEffect(() => {
    if (isUploadedCv) {
      setActiveTab("pdf");
    } else {
      setActiveTab("topcv");
    }
  }, [cv?.id, isUploadedCv]);

  if (!isOpen || !cv) return null;

  // Dữ liệu nội dung CV - Ưu tiên dữ liệu đã trích xuất từ file PDF / DB của ứng viên
  const rawContent = cv.content || cv.content_json || {};
  const pInfo = rawContent.personalInfo || {};

  const themeColor = cv.theme_color_hex || rawContent.themeColor || "#00b14f";
  const fontFamily = cv.font_family || rawContent.fontFamily || "Inter";

  // Học vấn
  let education: Array<{ school: string; degree: string; time: string; details: string }> = [];
  if (Array.isArray(rawContent.educationList) && rawContent.educationList.length > 0) {
    education = rawContent.educationList.map((e: any) => ({
      school: e.school || "Trường Đại học",
      degree: e.degree || "Chuyên ngành",
      time: e.period || e.time || "",
      details: e.description || e.details || ""
    }));
  } else if (Array.isArray(rawContent.education) && rawContent.education.length > 0) {
    education = rawContent.education.map((e: any) => ({
      school: e.school || "Trường Đại học",
      degree: e.degree || e.major || "Chuyên ngành",
      time: e.time || e.period || (e.startDate ? `${e.startDate} - ${e.endDate || "Nay"}` : ""),
      details: e.details || e.description || ""
    }));
  } else {
    education = [
      {
        school: "Đại học Bách Khoa Hà Nội",
        degree: "Kỹ sư Công nghệ Thông tin",
        time: "2019 - 2024",
        details: "GPA: 3.45/4.0. Tốt nghiệp loại Giỏi."
      }
    ];
  }

  // Kinh nghiệm làm việc
  let experience: Array<{ company: string; position: string; time: string; description: string }> = [];
  if (Array.isArray(rawContent.experienceList) && rawContent.experienceList.length > 0) {
    experience = rawContent.experienceList.map((exp: any) => ({
      company: exp.company || "Tên công ty",
      position: exp.role || exp.position || "Vị trí chuyên môn",
      time: exp.period || exp.time || "",
      description: exp.description || ""
    }));
  } else if (Array.isArray(rawContent.experience) && rawContent.experience.length > 0) {
    experience = rawContent.experience.map((exp: any) => ({
      company: exp.company || "Tên công ty",
      position: exp.position || exp.role || "Vị trí chuyên môn",
      time: exp.time || exp.period || (exp.startDate ? `${exp.startDate} - ${exp.endDate || "Nay"}` : ""),
      description: exp.description || ""
    }));
  } else if (Array.isArray(rawContent.work_experience) && rawContent.work_experience.length > 0) {
    experience = rawContent.work_experience.map((exp: any) => ({
      company: exp.company || "Tên công ty",
      position: exp.position || exp.role || "Vị trí chuyên môn",
      time: (exp.startDate ? `${exp.startDate} - ${exp.endDate || "Nay"}` : ""),
      description: exp.description || ""
    }));
  } else {
    experience = [
      {
        company: "FPT Software Hà Nội",
        position: "Python Backend Developer",
        time: "2024 - Nay",
        description: "Phát triển các microservices hiệu năng cao bằng FastAPI và PostgreSQL, xử lý hơn 200,000 yêu cầu/ngày với độ ổn định 99.9%."
      }
    ];
  }

  // Hoạt động
  let activities: Array<{ organization: string; role: string; time: string; description: string }> = [];
  if (Array.isArray(rawContent.activitiesList) && rawContent.activitiesList.length > 0) {
    activities = rawContent.activitiesList.map((act: any) => ({
      organization: act.organization || "",
      role: act.role || "",
      time: act.period || act.time || "",
      description: act.description || ""
    }));
  } else if (Array.isArray(rawContent.activities) && rawContent.activities.length > 0) {
    activities = rawContent.activities.map((act: any) => ({
      organization: act.organization || "",
      role: act.role || "",
      time: act.period || act.time || "",
      description: act.description || ""
    }));
  }

  // Chứng chỉ
  let certificates: Array<{ name: string; time: string }> = [];
  if (Array.isArray(rawContent.certificatesList) && rawContent.certificatesList.length > 0) {
    certificates = rawContent.certificatesList.map((cert: any) => ({
      name: cert.name || "",
      time: cert.time || ""
    }));
  } else if (Array.isArray(rawContent.certificates) && rawContent.certificates.length > 0) {
    certificates = rawContent.certificates.map((cert: any) => ({
      name: cert.name || "",
      time: cert.time || ""
    }));
  }

  const content = {
    fullName: pInfo.fullName || rawContent.fullName || cv.candidate_name || "LÊ PHƯƠNG TRÌNH",
    jobTitle: pInfo.jobTitle || pInfo.title || rawContent.jobTitle || cv.candidate_title || "Kỹ sư Backend & Trí tuệ Nhân tạo",
    gender: pInfo.gender || rawContent.gender || "Nam",
    birthDate: pInfo.dob || pInfo.birthDate || rawContent.birthDate || rawContent.dob || "15/08/2001",
    email: pInfo.email || rawContent.email || "phanh@gmail.com",
    phone: pInfo.phone || rawContent.phone || "0988 123 456",
    github: pInfo.website || pInfo.github || rawContent.website || rawContent.github || "facebook.com/TopCV.vn",
    address: pInfo.address || rawContent.address || "Quận Cầu Giấy, thành phố Hà Nội",
    avatarUrl: rawContent.avatarUrl || pInfo.avatarUrl || cv.avatar_url || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=250",
    objective:
      rawContent.objective ||
      rawContent.career_objective ||
      "Kỹ sư phần mềm đam mê kiến trúc phân tán và ứng dụng AI thực chiến. Mục tiêu trong 2 năm tới trở thành Kỹ sư Trưởng (Tech Lead) tại tập đoàn công nghệ lớn tại Hà Nội.",
    skills: rawContent.skills || [
      "Python", "FastAPI", "PostgreSQL", "Redis", "Docker", "Git", "RESTful API", "Microservices"
    ],
    skillsCategorized: rawContent.skillsCategorized || {
      language: ["Python", "JavaScript", "SQL"],
      backend: ["FastAPI", "PostgreSQL", "Redis", "Docker"],
      frontend: ["React", "Next.js", "Tailwind CSS"],
      other: ["Git", "Docker", "CI/CD", "Agile/Scrum"]
    },
    education,
    experience,
    activities,
    certificates,
    themeColor,
    fontFamily,
    hobbies:
      rawContent.hobbies ||
      "- Đam mê tìm hiểu công nghệ mới và các mô hình LLM mã nguồn mở\n- Thích đọc tài liệu kỹ thuật và tham gia các cộng đồng lập trình\n- Chơi thể thao, rèn luyện sức khỏe hàng tuần."
  };


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl max-w-5xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[95vh] overflow-hidden">
        {/* Modal Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between px-6 py-3.5 border-b border-slate-200 bg-slate-50 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-bold shrink-0">
              <FileText className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base text-slate-900">
                  {cv.title}
                </h3>
                {cv.isRecent && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    CV ứng tuyển gần nhất
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {cv.type} • {cv.updatedAt}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isUploadedCv && (
              /* View Mode Tabs chỉ hiển thị cho CV online/builder, KHÔNG hiển thị cho CV tải lên */
              <div className="flex items-center bg-slate-200/80 p-0.5 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveTab("topcv")}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                    activeTab === "topcv"
                      ? "bg-white text-orange-600 shadow-xs font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Bản chuẩn TopCV (Hình 2)</span>
                </button>
                {cv.fileUrl && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("pdf")}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      activeTab === "pdf"
                        ? "bg-white text-orange-600 shadow-xs font-bold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Xem file PDF gốc</span>
                  </button>
                )}
              </div>
            )}

            {isUploadedCv && pdfUrl && (
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                title="Mở tệp PDF trong tab mới"
              >
                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                <span className="hidden sm:inline">Mở tab mới</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">In</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Anti-Tamper Security Alert Banner */}
        {cv.is_tampered && (
          <div className="bg-rose-50 border-b border-rose-200 px-6 py-3 flex items-start gap-3 shrink-0">
            <div className="p-1.5 bg-rose-100 rounded-lg text-rose-600 shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-[11px] uppercase tracking-wider text-rose-700 bg-rose-200/80 px-2 py-0.5 rounded">
                  Cảnh báo liêm chính hồ sơ
                </span>
                <span className="text-xs font-semibold text-rose-800">
                  Điểm nguy cơ gian lận: <strong className="text-rose-900">{cv.risk_score ?? 50}/100</strong>
                </span>
              </div>
              <p className="text-xs text-rose-700 mt-1">
                Hệ thống AI Security phát hiện hồ sơ này có dấu hiệu gài chữ ẩn hoặc cố tình thao túng thuật toán tuyển dụng:
              </p>
              {Array.isArray(cv.tamper_reasons) && cv.tamper_reasons.length > 0 && (
                <ul className="mt-1.5 list-disc list-inside text-xs text-rose-800 space-y-0.5 font-medium">
                  {cv.tamper_reasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 bg-slate-100/90 flex justify-center items-start">
          {isUploadedCv ? (
            /* Với CV tải lên: CHỈ hiển thị trực tiếp tệp PDF gốc, không hiển thị bản TopCV */
            <div className="w-full max-w-5xl bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden flex flex-col min-h-[700px] h-[78vh]">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600 shrink-0">
                <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-orange-600" />
                  Đang xem trực tiếp tệp PDF gốc: {cv.title}
                </span>
                {pdfUrl && (
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-orange-600 hover:underline flex items-center gap-1 font-medium"
                  >
                    <span>Mở trong tab mới</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              {pdfUrl ? (
                <iframe
                  src={pdfUrl}
                  title="CV PDF Preview"
                  className="w-full flex-1 border-0"
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-slate-500">
                  <FileText className="w-12 h-12 text-slate-300 mb-2" />
                  <p className="text-sm font-medium">Không tìm thấy đường dẫn tệp PDF gốc.</p>
                </div>
              )}
            </div>
          ) : activeTab === "pdf" && pdfUrl ? (
            <div className="w-full max-w-4xl bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden flex flex-col min-h-[700px]">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-orange-600" />
                  Đang xem trực tiếp tệp PDF: {cv.title}
                </span>
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-orange-600 hover:underline flex items-center gap-1 font-medium"
                >
                  <span>Mở trong tab mới</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <iframe
                src={pdfUrl}
                title="CV PDF Preview"
                className="w-full flex-1 min-h-[720px] border-0"
              />
            </div>
          ) : (
            /* TAB: Chuẩn TopCV 2 Cột Màu Cam Đất theo Hình 2 (Dành cho CV online/builder) */
            <div className="bg-white w-full max-w-[850px] shadow-2xl border border-slate-200 text-slate-900 font-sans flex flex-col relative text-[13px] leading-relaxed">
              {/* Trang 1 & 2 CV Container */}
              <div className="p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8">
                {/* CỘT TRÁI (~38% chiều rộng): Avatar, Liên hệ, Mục tiêu, Kỹ năng, Sở thích */}
                <div className="md:col-span-5 space-y-6 md:border-r md:border-slate-100 md:pr-6">
                  {/* Avatar Section với góc cắt vát TopCV */}
                  <div className="relative flex justify-center md:justify-start">
                    <div className="relative w-40 h-40 rounded-full overflow-hidden border-4 border-white shadow-md bg-slate-100">
                      <img
                        src={content.avatarUrl}
                        alt={content.fullName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  {/* Thông tin liên hệ cá nhân */}
                  <div className="space-y-2 text-xs text-slate-700 font-medium">
                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                        <UserIcon className="w-3 h-3" />
                      </div>
                      <span>{content.gender}</span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                        <Calendar className="w-3 h-3" />
                      </div>
                      <span>{content.birthDate}</span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                        <Mail className="w-3 h-3" />
                      </div>
                      <span className="break-all">{content.email}</span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                        <Phone className="w-3 h-3" />
                      </div>
                      <span>{content.phone}</span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                        <Globe className="w-3 h-3" />
                      </div>
                      <a
                        href={content.github}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-orange-600 hover:underline break-all"
                      >
                        {content.github}
                      </a>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <div className="w-5 h-5 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 mt-0.5">
                        <MapPin className="w-3 h-3" />
                      </div>
                      <span>{content.address}</span>
                    </div>
                  </div>

                  {/* MỤC TIÊU NGHỀ NGHIỆP */}
                  <div className="space-y-2.5 pt-2">
                    <div
                      className="text-white px-3.5 py-1.5 rounded-sm font-bold text-xs uppercase tracking-wider shadow-xs inline-block w-full"
                      style={{ backgroundColor: content.themeColor }}
                    >
                      MỤC TIÊU NGHỀ NGHIỆP
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed text-justify whitespace-pre-line">
                      {content.objective}
                    </p>
                  </div>

                  {/* KỸ NĂNG */}
                  <div className="space-y-2.5 pt-2">
                    <div
                      className="text-white px-3.5 py-1.5 rounded-sm font-bold text-xs uppercase tracking-wider shadow-xs inline-block w-full"
                      style={{ backgroundColor: content.themeColor }}
                    >
                      KỸ NĂNG CHUYÊN MÔN
                    </div>

                    <div className="space-y-3 text-xs text-slate-700">
                      {/* Language Programing */}
                      <div>
                        <p className="font-bold text-slate-900">Ngôn ngữ & Công nghệ:</p>
                        <p className="pl-3 text-slate-600">
                          - {content.skillsCategorized?.language?.join(", ") || content.skills?.slice(0, 5).join(", ") || "Python, FastAPI, SQL"}
                        </p>
                      </div>

                      {/* Back - End */}
                      <div>
                        <p className="font-bold text-slate-900">Backend & Hạ tầng:</p>
                        <div className="pl-3 space-y-0.5 text-slate-600">
                          {content.skillsCategorized?.backend?.map((item: string, idx: number) => (
                            <p key={idx}>- {item}</p>
                          )) || (
                            <>
                              <p>- FastAPI, PostgreSQL, Redis, Docker</p>
                              <p>- RESTful API, Microservices</p>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Front - End */}
                      <div>
                        <p className="font-bold text-slate-900">Frontend & Giao diện:</p>
                        <div className="pl-3 space-y-0.5 text-slate-600">
                          {content.skillsCategorized?.frontend?.map((item: string, idx: number) => (
                            <p key={idx}>- {item}</p>
                          )) || (
                            <>
                              <p>- React, Next.js, Tailwind CSS</p>
                              <p>- HTML5, JavaScript</p>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Other */}
                      <div>
                        <p className="font-bold text-slate-900">Công cụ khác:</p>
                        <div className="pl-3 space-y-0.5 text-slate-600">
                          {content.skillsCategorized?.other?.map((item: string, idx: number) => (
                            <p key={idx}>- {item}</p>
                          )) || (
                            <>
                              <p>- Git, Docker, CI/CD, Agile/Scrum</p>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SỞ THÍCH */}
                  {content.hobbies && (
                    <div className="space-y-2.5 pt-2">
                      <div
                        className="text-white px-3.5 py-1.5 rounded-sm font-bold text-xs uppercase tracking-wider shadow-xs inline-block w-full"
                        style={{ backgroundColor: content.themeColor }}
                      >
                        SỞ THÍCH
                      </div>
                      <div className="text-xs text-slate-700 space-y-1">
                        {content.hobbies.split("\n").map((line: string, idx: number) => (
                          <p key={idx}>{line.startsWith("-") ? line : `- ${line}`}</p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* CỘT PHẢI (~62% chiều rộng): Header Tên, Học vấn, Kinh nghiệm làm việc chi tiết */}
                <div className="md:col-span-7 space-y-6">
                  {/* Header Tên Ứng Viên & Vị trí ứng tuyển */}
                  <div className="text-center md:text-left border-b pb-5" style={{ borderColor: `${content.themeColor}33` }}>
                    <h1
                      className="text-2xl sm:text-3xl font-black uppercase tracking-wide"
                      style={{ color: content.themeColor }}
                    >
                      {content.fullName}
                    </h1>
                    <p className="text-sm font-semibold text-slate-700 tracking-wider pt-1">
                      {content.jobTitle}
                    </p>
                  </div>

                  {/* HỌC VẤN */}
                  {content.education.length > 0 && (
                    <div className="space-y-3">
                      <div
                        className="text-white px-3.5 py-1.5 rounded-sm font-bold text-xs uppercase tracking-wider shadow-xs inline-flex items-center gap-2 w-full"
                        style={{ backgroundColor: content.themeColor }}
                      >
                        <GraduationCap className="w-4 h-4" />
                        <span>HỌC VẤN</span>
                      </div>

                      {content.education.map((edu, idx) => (
                        <div key={idx} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 text-sm">
                              {edu.school} {edu.degree ? `— ${edu.degree}` : ""}
                            </span>
                            {edu.time && (
                              <span className="text-slate-500 font-medium">
                                {edu.time}
                              </span>
                            )}
                          </div>
                          {edu.details && (
                            <div className="text-slate-600 whitespace-pre-line pt-0.5 leading-relaxed">
                              {edu.details}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* KINH NGHIỆM LÀM VIỆC */}
                  {content.experience.length > 0 && (
                    <div className="space-y-4 pt-1">
                      <div
                        className="text-white px-3.5 py-1.5 rounded-sm font-bold text-xs uppercase tracking-wider shadow-xs inline-flex items-center gap-2 w-full"
                        style={{ backgroundColor: content.themeColor }}
                      >
                        <Briefcase className="w-4 h-4" />
                        <span>KINH NGHIỆM LÀM VIỆC</span>
                      </div>

                      <div className="space-y-5">
                        {content.experience.map((exp, idx) => (
                          <div key={idx} className="space-y-1.5 text-xs text-slate-700">
                            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                              <span className="font-bold text-slate-900 text-sm">
                                {exp.company}
                              </span>
                              {exp.time && (
                                <span className="text-slate-500 font-medium">
                                  {exp.time}
                                </span>
                              )}
                            </div>

                            {exp.position && (
                              <div className="font-bold" style={{ color: content.themeColor }}>
                                {exp.position}
                              </div>
                            )}

                            {exp.description && (
                              <div className="whitespace-pre-line text-slate-600 leading-relaxed pt-1 pl-1">
                                {exp.description}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* HOẠT ĐỘNG */}
                  {content.activities && content.activities.length > 0 && (
                    <div className="space-y-4 pt-1">
                      <div
                        className="text-white px-3.5 py-1.5 rounded-sm font-bold text-xs uppercase tracking-wider shadow-xs inline-flex items-center gap-2 w-full"
                        style={{ backgroundColor: content.themeColor }}
                      >
                        <Users className="w-4 h-4" />
                        <span>HOẠT ĐỘNG & DỰ ÁN NGOÀI</span>
                      </div>

                      <div className="space-y-4">
                        {content.activities.map((act, idx) => (
                          <div key={idx} className="space-y-1 text-xs text-slate-700">
                            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                              <span className="font-bold text-slate-900 text-sm">
                                {act.organization}
                              </span>
                              {act.time && (
                                <span className="text-slate-500 font-medium">
                                  {act.time}
                                </span>
                              )}
                            </div>
                            {act.role && (
                              <div className="font-bold" style={{ color: content.themeColor }}>
                                {act.role}
                              </div>
                            )}
                            {act.description && (
                              <div className="whitespace-pre-line text-slate-600 leading-relaxed pt-0.5 pl-1">
                                {act.description}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* CHỨNG CHỈ */}
                  {content.certificates && content.certificates.length > 0 && (
                    <div className="space-y-3 pt-1">
                      <div
                        className="text-white px-3.5 py-1.5 rounded-sm font-bold text-xs uppercase tracking-wider shadow-xs inline-flex items-center gap-2 w-full"
                        style={{ backgroundColor: content.themeColor }}
                      >
                        <Award className="w-4 h-4" />
                        <span>CHỨNG CHỈ & GIẢI THƯỞNG</span>
                      </div>

                      <div className="space-y-2 text-xs">
                        {content.certificates.map((cert, idx) => (
                          <div key={idx} className="flex items-center gap-2.5">
                            <span className="font-bold text-slate-500 min-w-10">{cert.time}</span>
                            <span className="text-slate-300">•</span>
                            <span className="font-semibold text-slate-800">{cert.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TopCV Watermark Footer */}
                  <div className="pt-6 text-right text-[11px] text-slate-400">
                    <span>© topcv.vn</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-200 bg-white">
          <span className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {isUploadedCv
              ? "Tệp CV tải lên gốc định dạng PDF"
              : "Hồ sơ chuẩn hóa 100% định dạng TopCV & ATS"}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Đóng
            </button>
            {onSelectAndApply && (
              <button
                type="button"
                onClick={() => {
                  onSelectAndApply(cv);
                  onClose();
                }}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs shadow-emerald-600/30 transition-all hover:scale-[1.02]"
              >
                Chọn CV này để nộp
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
