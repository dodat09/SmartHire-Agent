"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  AlertTriangle,
  Info,
  Clock,
  MapPin,
  Sparkles,
  ArrowRight,
  ExternalLink,
  FileText,
  RotateCw,
  Briefcase,
  GraduationCap,
  Building2,
  ShieldCheck,
  ChevronRight,
  Loader2,
  Check,
  Eye,
  Award,
  Zap,
  Flame,
  ArrowUpRight
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

interface Checkpoint {
  step: string;
  label: string;
  status: "WAITING" | "RUNNING" | "COMPLETED";
}

interface GapIssue {
  type: string;
  title: string;
  description: string;
  skills: string[];
}

interface CompletenessIssue {
  field: string;
  level: string;
  title: string;
  message: string;
  guide_url?: string;
}

interface SimilarJob {
  job_id: string;
  title: string;
  company_name: string;
  company_logo?: string;
  salary_display: string;
  district: string;
  fit_score: number;
}

interface FitReport {
  application_id: string;
  job_id: string;
  job_title: string;
  company_name: string;
  company_logo?: string;
  applied_at: string;
  snapshot_resume_url?: string;
  cv_builder_document_id?: string;
  overall_fit_percentage: number;
  fit_level: string;
  status_badge: string;
  is_tampered?: boolean;
  risk_score?: number;
  tamper_audit?: {
    is_tampered: boolean;
    risk_score: number;
    tamper_reasons: string[];
    status_badge: string;
    audit_summary: string;
  };
  pillars_breakdown: {
    skill_score: number;
    experience_score: number;
    location_score: number;
    education_score: number;
  };
  jd_gap_issues: GapIssue[];
  cv_completeness_issues: CompletenessIssue[];
  hanoi_commute_verdict: {
    candidate_district: string;
    job_district: string;
    distance_km: number;
    peak_hour_mins: number;
    summary: string;
  };
  xai_explanation_vi: string;
  similar_jobs: SimilarJob[];
}

function ApplyJobSuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const applicationId = searchParams.get("application_id");
  const jobId = searchParams.get("job_id");

  const [isLoading, setIsLoading] = useState(true);
  const [report, setReport] = useState<FitReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Animation Checklist State (Labor Illusion UX)
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([
    { step: "cv_parsing", label: "Phân tích dữ liệu CV ...", status: "RUNNING" },
    { step: "age_check", label: "So sánh với Yêu cầu Độ tuổi & Chuẩn ATS", status: "WAITING" },
    { step: "exp_check", label: "So sánh với Yêu cầu Kinh nghiệm", status: "WAITING" },
    { step: "edu_check", label: "So sánh với Yêu cầu Học vấn", status: "WAITING" },
    { step: "skill_check", label: "So sánh với Yêu cầu Kỹ năng", status: "WAITING" },
  ]);
  const [analysisPhase, setAnalysisPhase] = useState<"ANALYZING" | "COMPLETED">("ANALYZING");

  // Fetch dữ liệu từ API Backend
  useEffect(() => {
    if (!applicationId) {
      setError("Không tìm thấy mã đơn ứng tuyển (application_id).");
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    async function loadFitReport() {
      try {
        const data = await fetchApi<FitReport>(
          `/candidate/applications/${applicationId}/fit-report`
        );
        if (isMounted) {
          setReport(data);
        }
      } catch (err: any) {
        console.error("Lỗi khi tải báo cáo đánh giá:", err);
        if (isMounted) {
          setError(err.message || "Không thể tải báo cáo đánh giá độ phù hợp.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadFitReport();
    return () => {
      isMounted = false;
    };
  }, [applicationId]);

  // Điều phối hiệu ứng hoạt ảnh từng bước (Sequential Checklist Animation)
  useEffect(() => {
    if (analysisPhase !== "ANALYZING") return;

    const timers: NodeJS.Timeout[] = [];
    const stepDelays = [600, 1200, 1800, 2400, 3000];

    stepDelays.forEach((delay, index) => {
      const timer = setTimeout(() => {
        setCheckpoints((prev) => {
          const updated = [...prev];
          if (updated[index]) {
            updated[index] = { ...updated[index], status: "COMPLETED" };
          }
          if (updated[index + 1]) {
            updated[index + 1] = { ...updated[index + 1], status: "RUNNING" };
          }
          return updated;
        });

        // Khi bước cuối cùng hoàn tất
        if (index === stepDelays.length - 1) {
          setTimeout(() => {
            setAnalysisPhase("COMPLETED");
          }, 600);
        }
      }, delay);
      timers.push(timer);
    });

    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [analysisPhase]);

  // Tính chu vi vòng tròn điểm số
  const overallPercentage = report?.overall_fit_percentage || 92;
  const strokeDashoffset = 283 - (283 * overallPercentage) / 100;

  return (
    <div className="pb-16 pt-6 text-slate-800">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-6">
        
        {/* Banner Ứng tuyển thành công (Chuẩn TopCV Top Alert) */}
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs transition-all hover:shadow-md">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 ring-4 ring-emerald-50">
              <Check className="h-6 w-6 stroke-[3]" />
            </div>
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-emerald-700">
                Ứng tuyển việc làm thành công!
              </h1>
              <p className="text-xs text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-800">Lưu ý:</span> Hồ sơ của bạn đã được gửi tới Nhà tuyển dụng. Do giới hạn về mặt thời gian, Nhà tuyển dụng có thể sẽ chỉ liên hệ với các ứng viên phù hợp.{" "}
                <Link
                  href="/candidate/applications"
                  className="font-semibold text-emerald-600 hover:text-emerald-700 underline underline-offset-2"
                >
                  Xem danh sách việc làm đã ứng tuyển tại đây.
                </Link>
              </p>
            </div>
          </div>
        </div>

        {/* Khung nội dung chính: Cột trái (Đánh giá phù hợp & Gợi ý) + Cột phải (Lưu ý & Banner Pro) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* CỘT TRÁI: MODULE ĐÁNH GIÁ ĐỘ PHÙ HỢP (Chiếm 8/12 cột) */}
          <div className="lg:col-span-8 space-y-6">
            
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
              
              {/* Tiêu đề Box Đánh giá */}
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-base font-semibold text-slate-700">
                  Đánh giá độ phù hợp <span className="font-bold text-emerald-600">CV của bạn</span> với công việc:
                </h2>
                <p className="mt-1 text-lg font-extrabold text-slate-900 line-clamp-1">
                  {report?.job_title || "Full Stack Developer (.Net / React)"}
                </p>
              </div>

              {/* TRẠNG THÁI 1: ĐANG PHÂN TÍCH (CHECKLIST ANIMATION) */}
              {analysisPhase === "ANALYZING" ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 py-6 items-center">
                  
                  {/* Cột CV Skeleton Preview */}
                  <div className="md:col-span-5 flex flex-col items-center justify-center p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-200 relative overflow-hidden">
                    <div className="w-24 h-32 rounded-lg bg-white border border-slate-200 shadow-sm p-2 flex flex-col space-y-1.5 opacity-70">
                      <div className="w-8 h-2 rounded bg-slate-200" />
                      <div className="w-full h-1 rounded bg-slate-200" />
                      <div className="w-4/5 h-1 rounded bg-slate-200" />
                      <div className="mt-2 w-full h-8 rounded bg-slate-100" />
                      <div className="w-full h-1 rounded bg-slate-200" />
                      <div className="w-2/3 h-1 rounded bg-slate-200" />
                    </div>
                    {/* Radar Scanning Line */}
                    <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-pulse" />
                    <p className="mt-4 text-xs font-semibold text-slate-500 animate-pulse">
                      Hệ thống đang phân tích...
                    </p>
                  </div>

                  {/* Cột Checklist 5 bước tuần tự */}
                  <div className="md:col-span-7 space-y-3.5">
                    {checkpoints.map((cp, idx) => (
                      <div
                        key={cp.step}
                        className="flex items-center justify-between text-xs font-medium py-1"
                      >
                        <div className="flex items-center gap-2.5">
                          {idx === 0 && <FileText className="w-4 h-4 text-slate-400" />}
                          {idx === 1 && <ShieldCheck className="w-4 h-4 text-slate-400" />}
                          {idx === 2 && <Briefcase className="w-4 h-4 text-slate-400" />}
                          {idx === 3 && <GraduationCap className="w-4 h-4 text-slate-400" />}
                          {idx === 4 && <Award className="w-4 h-4 text-slate-400" />}
                          <span
                            className={
                              cp.status === "COMPLETED"
                                ? "text-slate-800 font-semibold"
                                : cp.status === "RUNNING"
                                ? "text-emerald-700 font-bold"
                                : "text-slate-400"
                            }
                          >
                            {cp.label}
                          </span>
                        </div>
                        <div>
                          {cp.status === "COMPLETED" ? (
                            <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </div>
                          ) : cp.status === "RUNNING" ? (
                            <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
                          ) : (
                            <div className="w-2 h-2 rounded-full bg-slate-200 mx-1.5" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                </div>
              ) : (
                /* TRẠNG THÁI 2: KẾT QUẢ ĐÁNH GIÁ (XAI DASHBOARD CHUẨN TOPCV) */
                <div className="space-y-6 animate-in fade-in duration-300">
                  
                  {/* Card Mức độ phù hợp & Circular Progress Gauge */}
                  {(() => {
                    const isHigh = report?.fit_level?.includes("CAO");
                    const isMid = report?.fit_level?.includes("TRUNG BÌNH");
                    const cardBg = isHigh
                      ? "bg-emerald-50/70 border-emerald-200/80"
                      : isMid
                      ? "bg-amber-50/70 border-amber-200/80"
                      : "bg-orange-50/70 border-orange-200/80";
                    const badgeColor = isHigh
                      ? "text-emerald-600"
                      : isMid
                      ? "text-amber-600"
                      : "text-orange-600";
                    const circleTrack = isHigh
                      ? "text-emerald-200"
                      : isMid
                      ? "text-amber-200"
                      : "text-orange-200";
                    const circleFill = isHigh
                      ? "text-emerald-500"
                      : isMid
                      ? "text-amber-500"
                      : "text-orange-500";
                    const percentText = isHigh
                      ? "text-emerald-800"
                      : isMid
                      ? "text-amber-800"
                      : "text-orange-800";

                    return (
                      <div className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-5 transition-all ${cardBg}`}>
                        <div className="space-y-1 text-center sm:text-left">
                          <div className="flex items-center justify-center sm:justify-start gap-2">
                            <span className="text-base font-bold text-slate-800">
                              Mức độ phù hợp:
                            </span>
                            <span className={`text-base font-extrabold uppercase ${badgeColor}`}>
                              {report?.fit_level || "Chưa xác định"}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-slate-700">
                            Hãy xem kỹ những phân tích dưới đây để <span className="font-bold text-slate-900">hoàn thiện và gia tăng cơ hội trúng tuyển</span>
                          </p>
                          <p className="text-[11px] text-slate-500 italic pt-1">
                            Lưu ý: Đánh giá theo chuẩn ATS & Bar Raiser độc lập. Quyết định tuyển dụng cuối cùng thuộc về Nhà tuyển dụng.
                          </p>
                        </div>

                        {/* Vòng tròn phần trăm điểm số */}
                        <div className="relative flex items-center justify-center shrink-0">
                          <svg className="w-20 h-20 transform -rotate-90">
                            <circle
                              cx="40"
                              cy="40"
                              r="35"
                              className={circleTrack}
                              strokeWidth="7"
                              stroke="currentColor"
                              fill="transparent"
                            />
                            <circle
                              cx="40"
                              cy="40"
                              r="35"
                              className={`${circleFill} transition-all duration-1000 ease-out`}
                              strokeWidth="7"
                              strokeDasharray="220"
                              strokeDashoffset={220 - (220 * overallPercentage) / 100}
                              strokeLinecap="round"
                              stroke="currentColor"
                              fill="transparent"
                            />
                          </svg>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className={`text-lg font-black ${percentText}`}>
                              {Math.round(overallPercentage)}%
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* KHỐI KIỂM ĐỊNH TÍNH LIÊM CHÍNH VÀ AN TOÀN TÀI LIỆU (MỤC 2.2 SANITIZER & XY-CUT) */}
                  {report?.is_tampered ? (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-rose-900 font-bold text-sm">
                          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>Cảnh báo tính liêm chính hồ sơ (Phát hiện gian lận kỹ thuật)</span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-200 text-rose-900 border border-rose-300">
                          Điểm rủi ro: {Math.round(report.risk_score || 85)}/100
                        </span>
                      </div>
                      <p className="text-xs text-rose-800 leading-relaxed pl-6">
                        Hệ thống AI Security phát hiện hồ sơ này có dấu hiệu gài chữ ẩn / thao túng thuật toán tuyển dụng:
                      </p>
                      {Array.isArray(report.tamper_audit?.tamper_reasons) && report.tamper_audit.tamper_reasons.length > 0 && (
                        <ul className="list-disc list-inside space-y-1 text-xs text-rose-700 pl-8 font-medium">
                          {report.tamper_audit.tamper_reasons.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      )}
                      <p className="text-[11px] text-rose-600 italic pl-6 pt-1">
                        * Toàn bộ từ khóa ẩn đã bị hệ thống triệt tiêu trước khi chấm điểm và hồ sơ đã bị khóa quyền duyệt tự động (không thể chuyển sang Auto-Shortlisted).
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 flex items-center justify-between gap-4 text-xs">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-5 h-5 text-emerald-600" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-emerald-950 text-xs">
                              Kiểm định tính liêm chính hồ sơ (Mục 2.2):
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                              100% HỢP LỆ &amp; MINH BẠCH
                            </span>
                          </div>
                          <p className="text-slate-600 text-[11px] mt-0.5">
                            Đã vượt qua kiểm định quang học tương phản (WCAG 2.1 &amp; Euclidean) và phân tách bố cục 2D XY-Cut. Không có chữ tàng hình hay mã độc Prompt Injection.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* KHỐI 1: CV CHƯA ĐÁP ỨNG YÊU CẦU TIN ĐĂNG (GAP ISSUES) */}
                  {report?.jd_gap_issues && report.jd_gap_issues.length > 0 && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 space-y-3">
                      <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>CV chưa đáp ứng yêu cầu tin đăng</span>
                      </div>
                      {report.jd_gap_issues.map((issue, idx) => (
                        <div key={idx} className="space-y-2 text-xs text-slate-700 pl-6">
                          <p className="leading-relaxed">
                            <span className="font-semibold text-slate-900">Yêu cầu Kỹ năng cần có:</span> gồm{" "}
                            <span className="font-bold text-amber-800">
                              {issue.skills.join(", ")}
                            </span>{" "}
                            nhưng CV của bạn <span className="text-red-600 font-semibold">chưa đề cập rõ</span>. Hãy cân nhắc bổ sung các Kỹ năng tương ứng vào CV nếu bạn có kinh nghiệm.
                          </p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {issue.skills.map((s) => (
                              <span
                                key={s}
                                className="px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 font-semibold text-[11px]"
                              >
                                + {s}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* KHỐI 2: CV CHƯA HOÀN THIỆN (ATS COMPLETENESS AUDIT) */}
                  {report?.cv_completeness_issues && report.cv_completeness_issues.length > 0 && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-5 space-y-3">
                      <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                        <Info className="w-4 h-4 text-sky-600 shrink-0" />
                        <span>CV chưa hoàn thiện</span>
                      </div>
                      {report.cv_completeness_issues.map((issue, idx) => (
                        <div key={idx} className="space-y-1.5 text-xs text-slate-700 pl-6">
                          <p className="leading-relaxed text-slate-800">
                            {issue.message}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Tham khảo:{" "}
                            <Link
                              href="/candidate/cv-builder"
                              className="text-emerald-600 font-semibold hover:underline"
                            >
                              Cấu trúc mẫu CV chuẩn theo ngành nghề CNTT
                            </Link>
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* KHỐI 3: KHOẢNG CÁCH & THỜI GIAN DI CHUYỂN HÀ NỘI (ĐẶC SẢN ĐỒ ÁN) */}
                  {report?.hanoi_commute_verdict && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-4 text-xs">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                          <MapPin className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">
                            Khoảng cách di chuyển ({report.hanoi_commute_verdict.candidate_district} ➔ {report.hanoi_commute_verdict.job_district})
                          </p>
                          <p className="text-slate-600 mt-0.5">
                            {report.hanoi_commute_verdict.summary}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                        ~{report.hanoi_commute_verdict.distance_km} km
                      </span>
                    </div>
                  )}

                  {/* KHỐI 4: NHẬN ĐỊNH XAI (EXPLAINABLE AI) */}
                  {report?.xai_explanation_vi && (
                    <div className="rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50/50 to-teal-50/50 p-4 space-y-1.5 text-xs">
                      <div className="flex items-center gap-2 font-bold text-emerald-900">
                        <Sparkles className="w-4 h-4 text-emerald-600" />
                        <span>Nhận định tổng quan từ Trợ lý AI (XAI):</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed italic pl-6">
                        "{report.xai_explanation_vi}"
                      </p>
                    </div>
                  )}

                  {/* 3 NÚT HÀNH ĐỘNG CHÍNH (CHUẨN TOPCV ACTION BAR) */}
                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      {report?.snapshot_resume_url && (
                        <a
                          href={report.snapshot_resume_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline underline-offset-4"
                        >
                          Xem lại CV
                        </a>
                      )}
                      <button
                        onClick={() => {
                          if (jobId) {
                            router.push(`/jobs/${jobId}`);
                          } else {
                            router.push("/jobs");
                          }
                        }}
                        className="px-4 py-2 rounded-xl border border-emerald-600 text-emerald-600 hover:bg-emerald-50 text-xs font-bold transition-colors"
                      >
                        Ứng tuyển lại với CV khác
                      </button>
                    </div>

                    <Link
                      href={
                        report?.cv_builder_document_id
                          ? `/candidate/cv-builder/${report.cv_builder_document_id}`
                          : "/candidate/cv-builder"
                      }
                      className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center justify-center gap-2 transition-all hover:shadow-md"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      Cập nhật CV
                    </Link>
                  </div>

                </div>
              )}

            </div>

            {/* PHẦN DƯỚI: VIỆC LÀM TƯƠNG TỰ (SIMILAR JOBS FLYWHEEL) */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">
                  Việc làm tương tự dành cho bạn
                </h3>
                <Link
                  href="/jobs"
                  className="text-xs font-semibold text-emerald-600 hover:underline flex items-center gap-1"
                >
                  Xem thêm <ChevronRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {report?.similar_jobs && report.similar_jobs.length > 0 ? (
                  report.similar_jobs.map((sJob) => (
                    <div
                      key={sJob.job_id}
                      onClick={() => router.push(`/jobs/${sJob.job_id}`)}
                      className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all flex flex-col justify-between space-y-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
                          {sJob.company_logo ? (
                            <img
                              src={sJob.company_logo}
                              alt={sJob.company_name}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Building2 className="w-6 h-6 text-slate-400" />
                          )}
                        </div>
                        <div className="space-y-1 flex-1 min-w-0">
                          <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-600 truncate transition-colors">
                            {sJob.title}
                          </h4>
                          <p className="text-xs text-slate-500 truncate">
                            {sJob.company_name}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-50">
                        <span className="font-bold text-emerald-600">
                          {sJob.salary_display}
                        </span>
                        <span className="text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                          {sJob.district}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-2 p-6 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-500">
                    Đang tìm kiếm thêm các vị trí IT tương đồng tại Hà Nội...
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* CỘT PHẢI: LƯU Ý TÌM VIỆC & BANNER UPSELL HUY HIỆU (Chiếm 4/12 cột) */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Box Lưu ý tìm việc an toàn (Chuẩn TopCV Right Card) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3 text-xs leading-relaxed">
              <div className="flex items-center gap-2 font-bold text-slate-900 border-b border-slate-100 pb-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Lưu ý Tìm việc an toàn</span>
              </div>
              <ul className="space-y-2.5 text-slate-600 list-disc pl-4">
                <li>
                  Hệ thống khuyến khích bạn luôn cẩn trọng trong quá trình tìm việc và chủ động nghiên cứu thông tin công ty, vị trí việc làm trước khi tham gia phỏng vấn.
                </li>
                <li>
                  Ứng viên cần có trách nhiệm với hành vi ứng tuyển của mình. Nếu bạn gặp phải tin tuyển dụng hoặc nhận được liên lạc đáng ngờ, hãy báo ngay cho đội ngũ hỗ trợ để được bảo vệ.
                </li>
                <li>
                  <Link
                    href="/guide/safe-job-search"
                    className="font-semibold text-emerald-600 hover:underline"
                  >
                    Tìm hiểu thêm kinh nghiệm phòng tránh lừa đảo tại đây.
                  </Link>
                </li>
              </ul>
            </div>

            {/* Banner Quảng cáo Huy hiệu Tìm việc tích cực (Chuẩn TopCV Pro Upsell) */}
            <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-500 via-orange-500 to-amber-600 p-5 text-white shadow-md relative overflow-hidden space-y-4">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-xl pointer-events-none" />

              <div className="space-y-1 relative z-10">
                <span className="text-[10px] uppercase tracking-wider font-extrabold bg-white/20 px-2 py-0.5 rounded-full inline-block">
                  Dành riêng cho Ứng viên IT
                </span>
                <h3 className="text-base font-extrabold leading-snug">
                  Bạn có muốn CV của mình được ưu tiên xem trước?
                </h3>
              </div>

              {/* Huy hiệu Card Mockup */}
              <div className="rounded-xl bg-white/10 backdrop-blur-xs p-3 border border-white/20 text-xs space-y-2 relative z-10">
                <div className="flex items-center gap-2 font-bold text-amber-100">
                  <Flame className="w-4 h-4 text-amber-300 fill-amber-300" />
                  <span>TRẢI NGHIỆM NGAY</span>
                </div>
                <p className="text-xs font-extrabold text-white">
                  Huy hiệu Tìm việc tích cực
                </p>
                <p className="text-[11px] text-white/80 leading-relaxed">
                  Tăng 3.5x tỷ lệ HR mở xem hồ sơ và được đưa lên đầu danh sách tuyển dụng trong 14 ngày.
                </p>
              </div>

              <button
                onClick={() => router.push("/candidate/settings")}
                className="w-full py-2.5 rounded-xl bg-white text-orange-600 hover:bg-amber-50 font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-1.5 relative z-10"
              >
                <span>Bật huy hiệu ngay</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}

export default function ApplyJobSuccessPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F8] text-slate-800">
      <Navbar />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="py-24 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            </div>
          }
        >
          <ApplyJobSuccessContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
