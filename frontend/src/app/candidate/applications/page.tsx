"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import RequireAuthGuard from "@/components/RequireAuthGuard";
import { getApiBaseUrl, fetchApi } from "@/lib/api";
import {
  Briefcase,
  Building2,
  MapPin,
  Calendar,
  DollarSign,
  Sparkles,
  ArrowRight,
  Clock,
  CheckCircle2,
  AlertCircle,
  Radio,
  FileText,
  Loader2,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

interface ApplicationItem {
  id: string;
  job_id: string;
  job_title: string;
  company_name: string;
  company_logo?: string;
  district_hanoi: string;
  salary_min?: number;
  salary_max?: number;
  status: string;
  xai_total_score?: number;
  applied_at: string;
}

function CandidateApplicationsContent() {
  const router = useRouter();
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [startingAppId, setStartingAppId] = useState<string | null>(null);

  useEffect(() => {
    async function loadApplications() {
      try {
        setIsLoading(true);
        const data = await fetchApi<ApplicationItem[]>("/candidate/applications");
        setApplications(data || []);
      } catch (err: any) {
        console.error("Lỗi nạp đơn ứng tuyển:", err);
        setErrorMsg("Không thể tải danh sách đơn ứng tuyển. Bạn vui lòng đăng nhập tài khoản Ứng viên.");
      } finally {
        setIsLoading(false);
      }
    }
    loadApplications();
  }, []);

  const handleStartInterview = async (applicationId: string) => {
    try {
      setStartingAppId(applicationId);
      const baseUrl = getApiBaseUrl();
      const res = await fetch(`${baseUrl}/interviews/sessions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("smarthire_access_token") || ""}`,
        },
        body: JSON.stringify({ application_id: applicationId }),
      });
      const data = await res.json();
      if (data.session_id) {
        router.push(`/interview/${data.session_id}`);
      } else {
        alert("Không thể khởi tạo phòng phỏng vấn: " + (data.detail || "Lỗi không xác định"));
      }
    } catch (err) {
      alert("Lỗi kết nối máy chủ phỏng vấn: " + err);
    } finally {
      setStartingAppId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "INTERVIEW_INVITED":
        return {
          label: "Mời Phỏng Vấn AI",
          className: "bg-indigo-50 text-indigo-700 border-indigo-200 animate-pulse font-bold",
          canInterview: true,
        };
      case "AUTO_SHORTLISTED":
        return {
          label: "Hồ sơ Phù hợp (Shortlisted)",
          className: "bg-purple-50 text-purple-700 border-purple-200 font-semibold",
          canInterview: true,
        };
      case "INTERVIEW_COMPLETED":
        return {
          label: "Đã hoàn thành Phỏng vấn AI",
          className: "bg-emerald-50 text-emerald-700 border-emerald-200 font-bold",
          canInterview: false,
        };
      case "HR_INTERVIEW":
        return {
          label: "Mời Phỏng vấn trực tiếp (HR)",
          className: "bg-cyan-50 text-cyan-800 border-cyan-200 font-bold",
          canInterview: false,
        };
      case "CV_SCREENED":
        return {
          label: "Đã duyệt CV",
          className: "bg-blue-50 text-blue-700 border-blue-200",
          canInterview: false,
        };
      case "OFFER_EXTENDED":
        return {
          label: "Nhận đề nghị Offer",
          className: "bg-teal-50 text-teal-700 border-teal-200 font-bold",
          canInterview: false,
        };
      case "REJECTED":
        return {
          label: "Chưa phù hợp",
          className: "bg-rose-50 text-rose-700 border-rose-200",
          canInterview: false,
        };
      default:
        return {
          label: "Đang chờ duyệt",
          className: "bg-amber-50 text-amber-700 border-amber-200",
          canInterview: false,
        };
    }
  };

  const formatSalary = (min?: number, max?: number) => {
    if (min && max) return `${min} - ${max} triệu`;
    if (min) return `Từ ${min} triệu`;
    if (max) return `Tới ${max} triệu`;
    return "Thỏa thuận";
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-emerald-600" />
              <span>Việc làm đã ứng tuyển của bạn</span>
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Theo dõi trạng thái xét duyệt CV và tham gia các vòng Phỏng vấn Trực tuyến với Trợ lý AI Socratic.
            </p>
          </div>

          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
          >
            <span>Tìm thêm việc làm IT</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* DANH SÁCH ĐƠN ỨNG TUYỂN */}
        {isLoading ? (
          <div className="py-20 text-center space-y-3 bg-white rounded-2xl border border-slate-200">
            <Loader2 className="w-8 h-8 mx-auto text-emerald-600 animate-spin" />
            <p className="text-xs text-slate-500">Đang tải danh sách việc làm đã ứng tuyển...</p>
          </div>
        ) : errorMsg ? (
          <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-sm font-semibold text-rose-700">{errorMsg}</p>
            <Link
              href="/login"
              className="inline-block px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition"
            >
              Đăng nhập ngay
            </Link>
          </div>
        ) : applications.length === 0 ? (
          <div className="py-16 text-center space-y-3 bg-white rounded-2xl border border-slate-200 p-8">
            <Briefcase className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="font-bold text-slate-700 text-base">Bạn chưa nộp đơn ứng tuyển công việc nào</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Hãy khám phá các cơ hội việc làm IT chất lượng cao tại Hà Nội và ứng tuyển để kích hoạt Trợ lý Phỏng vấn AI.
            </p>
            <Link
              href="/jobs"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-700 shadow-sm transition"
            >
              <span>Xem danh sách việc làm IT Hà Nội</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {applications.map((app) => {
              const badge = getStatusBadge(app.status);
              const isStarting = startingAppId === app.id;

              return (
                <div
                  key={app.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:border-slate-300 transition-all space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <Link
                          href={`/jobs/${app.job_id}`}
                          className="font-bold text-base text-slate-900 hover:text-emerald-700 transition"
                        >
                          {app.job_title}
                        </Link>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {app.xai_total_score !== undefined && app.xai_total_score !== null && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-amber-500" />
                            <span>{Math.round(app.xai_total_score)}% XAI Match</span>
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="flex items-center gap-1 font-medium text-slate-700">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          {app.company_name}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {app.district_hanoi}
                        </span>
                        <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                          <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                          {formatSalary(app.salary_min, app.salary_max)}
                        </span>
                        <span className="flex items-center gap-1 text-slate-400">
                          <Calendar className="w-3.5 h-3.5" />
                          Nộp ngày: {new Date(app.applied_at).toLocaleDateString("vi-VN")}
                        </span>
                      </div>
                    </div>

                    {/* ACTION BUTTONS */}
                    <div className="flex items-center gap-2 shrink-0">
                      {badge.canInterview ? (
                        <button
                          type="button"
                          onClick={() => handleStartInterview(app.id)}
                          disabled={isStarting}
                          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-xs flex items-center gap-2 shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
                        >
                          {isStarting ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Đang vào phòng...</span>
                            </>
                          ) : (
                            <>
                              <Radio className="w-4 h-4 text-white animate-pulse" />
                              <span>Vào phòng Phỏng vấn AI ngay</span>
                              <ArrowRight className="w-4 h-4" />
                            </>
                          )}
                        </button>
                      ) : app.status === "INTERVIEW_COMPLETED" ? (
                        <button
                          type="button"
                          onClick={() => handleStartInterview(app.id)}
                          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs flex items-center gap-1.5 transition"
                        >
                          <FileText className="w-3.5 h-3.5 text-slate-500" />
                          <span>Xem lại phòng phỏng vấn</span>
                        </button>
                      ) : (
                        <Link
                          href={`/jobs/${app.job_id}`}
                          className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold flex items-center gap-1 transition"
                        >
                          <span>Xem tin tuyển dụng</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* BANNER HƯỚNG DẪN KHI ĐƯỢC MỜI PV */}
                  {badge.canInterview && (
                    <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100 flex items-start gap-3 text-xs text-indigo-900 leading-relaxed">
                      <Radio className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Nhà tuyển dụng đã mời bạn tham gia vòng Phỏng vấn Trực tuyến AI</p>
                        <p className="text-[11px] text-indigo-700 mt-0.5">
                          Bạn sẽ trả lời 4 câu hỏi chuyên môn bằng giọng nói trực tiếp qua Micro. Hệ thống tự động đo năng lượng âm thanh VAD và không giới hạn lượt thi lại. Hãy chuẩn bị tai nghe và không gian yên tĩnh nhé!
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default function CandidateApplicationsPage() {
  return (
    <RequireAuthGuard
      actionTitle="xem danh sách việc làm đã ứng tuyển"
      description="Vui lòng đăng nhập tài khoản Ứng viên để theo dõi trạng thái hồ sơ đã nộp và tham gia phỏng vấn AI."
    >
      <CandidateApplicationsContent />
    </RequireAuthGuard>
  );
}

