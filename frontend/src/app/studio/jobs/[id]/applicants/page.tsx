"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import CVPreviewModal, { CVData } from "@/components/CVPreviewModal";
import InterviewReportModal from "@/components/InterviewReportModal";
import { fetchApi, getApiBaseUrl } from "@/lib/api";
import {
  ArrowLeft,
  Users,
  Search,
  Filter,
  Eye,
  Mail,
  Phone,
  Clock,
  Sparkles,
  Building2,
  MapPin,
  Calendar,
  DollarSign,
  Briefcase,
  FileText,
  FileCheck2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  AlertTriangle,
  ShieldAlert,
  Loader2,
  ExternalLink,
  ChevronDown,
  UserCheck,
  MessageCircle,
  Award,
  Send,
  RefreshCw
} from "lucide-react";

interface JobInfo {
  id: string;
  title: string;
  category?: string;
  district_hanoi?: string;
  experience_level?: string;
  workplace_type?: string;
  employment_type?: string;
  salary_min?: number;
  salary_max?: number;
  is_salary_negotiable?: boolean;
  target_hires?: number;
  deadline?: string;
  campaign_id?: string | null;
  status?: string;
  applicants_count?: number;
  must_have_skills?: string[];
  nice_to_have_skills?: string[];
}

interface ApplicantItem {
  id: string;
  job_id: string;
  job_title: string;
  candidate_id: string;
  candidate_name: string;
  email: string;
  phone?: string;
  district_hanoi?: string;
  avatar_url?: string;
  headline_title?: string;
  current_level?: string;
  status: string;
  applied_at: string;
  snapshot_resume_url?: string;
  cv_title: string;
  xai_total_score: number;
  is_tampered?: boolean;
  tamper_reasons?: string[];
  risk_score?: number;
  tamper_audit?: Record<string, any>;
  interview_session_id?: string | null;
  interview_status?: string | null;
  interview_score_10?: number | null;
  interview_recommendation?: string | null;
  report_status?: string | null;
  hr_score_10?: number | null;
  hr_decision?: string | null;
  proctoring_risk_score?: number;
  integrity_status?: string;
  proctoring_violations_count?: number;
}

const STAGES = [
  { key: "ALL", label: "Tất cả hồ sơ" },
  { key: "PENDING", label: "Chờ duyệt hồ sơ", color: "bg-amber-50 text-amber-800 border-amber-300" },
  { key: "CV_SCREENED", label: "Đã duyệt CV", color: "bg-blue-50 text-blue-800 border-blue-300" },
  { key: "AUTO_SHORTLISTED", label: "Hồ sơ phù hợp", color: "bg-purple-50 text-purple-800 border-purple-300" },
  { key: "INTERVIEW_INVITED", label: "Mời phỏng vấn", color: "bg-indigo-50 text-indigo-800 border-indigo-300" },
  { key: "INTERVIEW_COMPLETED", label: "Đã PV AI xong", color: "bg-violet-50 text-violet-800 border-violet-300" },
  { key: "HR_INTERVIEW", label: "Phỏng vấn trực tiếp", color: "bg-cyan-50 text-cyan-800 border-cyan-300" },
  { key: "OFFER_EXTENDED", label: "Gửi đề nghị Offer", color: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  { key: "REJECTED", label: "Từ chối hồ sơ", color: "bg-rose-50 text-rose-800 border-rose-300" },
];

function JobApplicantsContent() {
  const routerParams = useParams();
  const router = useRouter();
  const jobId = typeof routerParams?.id === "string" ? routerParams.id : "";

  const [job, setJob] = useState<JobInfo | null>(null);
  const [applicants, setApplicants] = useState<ApplicantItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedStage, setSelectedStage] = useState<string>("ALL");
  const [sortBy, setSortBy] = useState<string>("NEWEST"); // NEWEST, SCORE_DESC, SCORE_ASC

  // CV Preview & Báo cáo Phỏng vấn AI
  const [previewingCv, setPreviewingCv] = useState<CVData | null>(null);
  const [reportAppId, setReportAppId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = async (isRefresh = false) => {
    if (!jobId) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await fetchApi(`/studio/jobs/${jobId}/applications`);
      if (res && res.applications) {
        setApplicants(res.applications);
        if (res.job) setJob(res.job);
      } else if (Array.isArray(res)) {
        setApplicants(res);
      }
    } catch (err: any) {
      setError(err.message || "Không thể tải danh sách ứng viên");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [jobId]);

  // Cập nhật trạng thái ứng viên
  const handleUpdateStage = async (appId: string, newStage: string, candidateName?: string) => {
    try {
      await fetchApi(`/studio/applications/${appId}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStage })
      });

      setApplicants((prev) =>
        prev.map((app) => (app.id === appId ? { ...app, status: newStage } : app))
      );

      const stageObj = STAGES.find((s) => s.key === newStage);
      showToast(
        `Đã cập nhật trạng thái của ${candidateName || "ứng viên"} sang "${stageObj?.label || newStage}". Ứng viên sẽ thấy tiến trình này!`
      );
    } catch (err: any) {
      showToast("Lỗi khi cập nhật trạng thái: " + (err.message || "Thao tác thất bại"));
    }
  };

  // Mở CV để xem trước
  const handleViewCv = (app: ApplicantItem) => {
    let fileUrl = app.snapshot_resume_url || "";
    if (fileUrl && !fileUrl.startsWith("http://") && !fileUrl.startsWith("https://")) {
      const baseUrl = getApiBaseUrl().replace(/\/api\/v1$/, "");
      fileUrl = `${baseUrl}${fileUrl.startsWith("/") ? "" : "/"}${fileUrl}`;
    }

    const cvData: CVData = {
      id: app.id,
      title: app.cv_title || `CV - ${app.candidate_name}`,
      type: "CV tải lên",
      updatedAt: app.applied_at || "Vừa nộp",
      sourceType: "RESUME",
      fileUrl: fileUrl,
      is_tampered: app.is_tampered,
      tamper_reasons: app.tamper_reasons,
      risk_score: app.risk_score,
      content: {
        fullName: app.candidate_name,
        email: app.email,
        phone: app.phone || "",
        jobTitle: app.headline_title || "Ứng viên CNTT",
        address: app.district_hanoi || "Hà Nội"
      }
    };

    setPreviewingCv(cvData);
  };

  // Lọc và sắp xếp ứng viên
  const filteredApplicants = useMemo(() => {
    return applicants
      .filter((app) => {
        // Lọc theo trạng thái
        if (selectedStage !== "ALL" && app.status !== selectedStage) {
          return false;
        }
        // Tìm kiếm theo tên, email, sđt, vị trí
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchName = app.candidate_name?.toLowerCase().includes(q);
          const matchEmail = app.email?.toLowerCase().includes(q);
          const matchPhone = app.phone?.toLowerCase().includes(q);
          const matchHeadline = app.headline_title?.toLowerCase().includes(q);
          if (!matchName && !matchEmail && !matchPhone && !matchHeadline) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "SCORE_DESC") {
          return (b.xai_total_score || 0) - (a.xai_total_score || 0);
        }
        if (sortBy === "SCORE_ASC") {
          return (a.xai_total_score || 0) - (b.xai_total_score || 0);
        }
        // Mặc định: NEWEST
        return 0;
      });
  }, [applicants, selectedStage, searchQuery, sortBy]);

  // Thống kê nhanh
  const stats = useMemo(() => {
    const total = applicants.length;
    const pending = applicants.filter((a) => a.status === "PENDING").length;
    const shortlisted = applicants.filter(
      (a) => a.status === "AUTO_SHORTLISTED" || a.status === "CV_SCREENED"
    ).length;
    const interview = applicants.filter(
      (a) => a.status === "INTERVIEW_INVITED" || a.status === "OFFER_EXTENDED"
    ).length;
    const avgScore = total
      ? Math.round(
          applicants.reduce((sum, a) => sum + (a.xai_total_score || 80), 0) / total
        )
      : 0;

    return { total, pending, shortlisted, interview, avgScore };
  }, [applicants]);

  const formatSalary = (min?: number, max?: number, isNeg?: boolean) => {
    if (isNeg) return "Thỏa thuận";
    if (min && max) return `${min} - ${max} triệu VNĐ`;
    if (min) return `Từ ${min} triệu VNĐ`;
    if (max) return `Đến ${max} triệu VNĐ`;
    return "Thỏa thuận";
  };

  const handleOpenInterview = async (appId: string) => {
    try {
      const baseUrl = getApiBaseUrl();
      const res = await fetch(`${baseUrl}/interviews/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ application_id: appId }),
      });
      const data = await res.json();
      if (data.session_id) {
        window.open(`/interview/${data.session_id}`, "_blank");
      } else {
        alert("Không thể mở phòng phỏng vấn: " + (data.detail || "Lỗi không xác định"));
      }
    } catch (err) {
      alert("Lỗi kết nối tới máy chủ phỏng vấn: " + err);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-800">
      <Navbar />

      {/* TOAST MESSAGE */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-700 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-3 duration-200">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* BREADCRUMB & BACK BUTTON */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-slate-500 font-medium">
            <Link
              href="/studio/campaigns?tab=jobs"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 hover:text-slate-800 transition-colors shadow-2xs font-bold text-slate-700"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại Tin tuyển dụng</span>
            </Link>
            <span className="text-slate-300">/</span>
            <span>SmartHire Studio ATS</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-900 font-bold">Quản lý Ứng viên</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => loadData(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-emerald-600" : ""}`} />
              <span>Làm mới</span>
            </button>

            {job?.id && (
              <Link
                href={`/jobs/${job.id}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-xs font-bold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Xem tin TopCV</span>
              </Link>
            )}

            {job?.campaign_id && (
              <Link
                href={`/studio/campaigns/${job.campaign_id}/kanban`}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 text-xs font-bold transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Bảng Kanban</span>
              </Link>
            )}
          </div>
        </div>

        {/* HERO JOB HEADER */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200 shadow-xs relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-emerald-100/40 via-teal-50/20 to-transparent rounded-full blur-3xl pointer-events-none" />

          {loading && !job ? (
            <div className="py-6 flex items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              <span className="text-sm font-semibold">Đang tải thông tin vị trí...</span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wide bg-emerald-100 text-emerald-800">
                  {job?.status === "PUBLISHED" ? "Đang nhận hồ sơ" : job?.status || "Đang tuyển"}
                </span>
                {job?.experience_level && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    {job.experience_level}
                  </span>
                )}
                {job?.workplace_type && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                    {job.workplace_type}
                  </span>
                )}
                {job?.target_hires && (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                    Tuyển {job.target_hires} người
                  </span>
                )}
              </div>

              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  {job?.title || "Chi tiết hồ sơ ứng viên"}
                </h1>
                <p className="text-xs text-slate-500 font-medium mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                  {job?.category && (
                    <span className="flex items-center gap-1">
                      <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                      {job.category}
                    </span>
                  )}
                  {job?.district_hanoi && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {job.district_hanoi}, Hà Nội
                    </span>
                  )}
                  <span className="flex items-center gap-1 font-bold text-emerald-600">
                    <DollarSign className="w-3.5 h-3.5" />
                    {formatSalary(job?.salary_min, job?.salary_max, job?.is_salary_negotiable)}
                  </span>
                  {job?.deadline && (
                    <span className="flex items-center gap-1 text-slate-400">
                      <Calendar className="w-3.5 h-3.5" />
                      Hạn nộp: {job.deadline}
                    </span>
                  )}
                </p>
              </div>

              {/* Skills Tags */}
              {job?.must_have_skills && job.must_have_skills.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-slate-400 font-semibold mr-1">Kỹ năng:</span>
                  {job.must_have_skills.map((skill, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                    >
                      {skill}
                    </span>
                  ))}
                  {job?.nice_to_have_skills?.map((skill, idx) => (
                    <span
                      key={`nice-${idx}`}
                      className="px-2.5 py-0.5 rounded-lg bg-slate-50 text-slate-500 text-xs font-normal border border-slate-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4 STATS CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Tổng ứng viên</p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{stats.total}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Hồ sơ đã nộp vào job này</p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Chờ duyệt hồ sơ</p>
              <h3 className="text-2xl font-black text-amber-600 mt-1">{stats.pending}</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Cần sàng lọc duyệt ban đầu</p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Phù hợp / Phỏng vấn</p>
              <h3 className="text-2xl font-black text-indigo-600 mt-1">
                {stats.shortlisted + stats.interview}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Đã qua vòng lọc sơ tuyển</p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Điểm XAI Match</p>
              <h3 className="text-2xl font-black text-emerald-600 mt-1">
                {stats.avgScore > 0 ? `${stats.avgScore}%` : "--"}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Mức độ tương thích trung bình</p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* SEARCH & FILTERS BAR */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Box */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo họ tên, email, số điện thoại..."
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Sort & Quick info */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="font-medium">Sắp xếp:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs font-bold rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="NEWEST">Mới nộp nhất</option>
                  <option value="SCORE_DESC">Điểm AI cao nhất</option>
                  <option value="SCORE_ASC">Điểm AI thấp nhất</option>
                </select>
              </div>

              <div className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl">
                Hiển thị: {filteredApplicants.length} / {applicants.length} ứng viên
              </div>
            </div>
          </div>

          {/* Stage Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 no-scrollbar">
            {STAGES.map((st) => {
              const count =
                st.key === "ALL"
                  ? applicants.length
                  : applicants.filter((a) => a.status === st.key).length;
              const isActive = selectedStage === st.key;

              return (
                <button
                  key={st.key}
                  onClick={() => setSelectedStage(st.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60"
                  }`}
                >
                  <span>{st.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                      isActive ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* APPLICANT LIST */}
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white rounded-3xl p-16 border border-slate-200 text-center flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
              <p className="text-xs font-bold text-slate-600">Đang tải danh sách hồ sơ ứng viên...</p>
            </div>
          ) : error ? (
            <div className="bg-rose-50 border border-rose-200 rounded-3xl p-8 text-center text-rose-800 space-y-2">
              <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
              <h4 className="font-bold text-sm">Đã có lỗi xảy ra</h4>
              <p className="text-xs text-rose-600">{error}</p>
              <button
                onClick={() => loadData()}
                className="mt-3 px-4 py-2 bg-rose-600 text-white text-xs font-bold rounded-xl hover:bg-rose-700 transition-colors"
              >
                Thử lại
              </button>
            </div>
          ) : filteredApplicants.length === 0 ? (
            <div className="bg-white rounded-3xl p-14 border border-dashed border-slate-200 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Users className="w-7 h-7" />
              </div>
              <h4 className="text-base font-bold text-slate-800">
                {applicants.length === 0
                  ? "Chưa có ứng viên nào ứng tuyển vào vị trí này"
                  : "Không tìm thấy ứng viên phù hợp với bộ lọc"}
              </h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {applicants.length === 0
                  ? "Khi ứng viên nộp hồ sơ, danh sách sẽ hiển thị ngay tại đây kèm phân tích điểm AI và CV để bạn duyệt trực tiếp."
                  : "Hãy thử xóa từ khóa tìm kiếm hoặc chọn bộ lọc trạng thái khác để xem hồ sơ."}
              </p>
              {applicants.length > 0 && (
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedStage("ALL");
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  Xóa bộ lọc
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredApplicants.map((app) => {
                const currentStageObj = STAGES.find((s) => s.key === app.status);

                return (
                  <div
                    key={app.id}
                    className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-slate-300 shadow-2xs hover:shadow-xs transition-all space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Cột trái: Avatar + Tên + Thông tin */}
                      <div className="flex items-start gap-4 flex-1 min-w-0">
                        {/* Avatar */}
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white font-black text-base flex items-center justify-center shrink-0 shadow-2xs">
                          {app.candidate_name
                            ? app.candidate_name
                                .split(" ")
                                .map((n) => n[0])
                                .slice(-2)
                                .join("")
                                .toUpperCase()
                            : "UV"}
                        </div>

                        {/* Chi tiết liên hệ */}
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-black text-base text-slate-900 line-clamp-1">
                              {app.candidate_name}
                            </h3>

                            {/* Badge Điểm AI XAI */}
                            {app.xai_total_score && (
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-black inline-flex items-center gap-1 ${
                                  app.xai_total_score >= 85
                                    ? "bg-emerald-100 text-emerald-800"
                                    : app.xai_total_score >= 70
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                <Sparkles className="w-3 h-3" />
                                {app.xai_total_score}% XAI Match
                              </span>
                            )}

                            {/* Badge Điểm Phỏng vấn AI & HR Review */}
                            {app.interview_score_10 != null && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 bg-indigo-100 text-indigo-800 border border-indigo-200">
                                <FileCheck2 className="w-3 h-3 text-indigo-600" />
                                PV AI: {app.interview_score_10.toFixed(1)}/10
                              </span>
                            )}
                            {app.hr_score_10 != null && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 border border-emerald-200">
                                HR: {app.hr_score_10.toFixed(1)}/10
                              </span>
                            )}
                            {(app.proctoring_risk_score ?? 0) >= 15 && (
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-black inline-flex items-center gap-1 border ${
                                  (app.proctoring_risk_score ?? 0) >= 40
                                    ? "bg-rose-100 text-rose-800 border-rose-300"
                                    : "bg-amber-100 text-amber-800 border-amber-300"
                                }`}
                              >
                                <ShieldAlert className="w-3 h-3" />
                                Cảnh báo PV ({app.proctoring_risk_score}/100)
                              </span>
                            )}

                            {/* Badge Cảnh báo gian lận */}
                            {app.is_tampered && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black inline-flex items-center gap-1 bg-rose-100 text-rose-800 border border-rose-200">
                                <AlertTriangle className="w-3 h-3 text-rose-600" />
                                Cảnh báo gian lận ({app.risk_score ?? 50}/100)
                              </span>
                            )}

                            {app.current_level && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                                {app.current_level}
                              </span>
                            )}
                          </div>

                          {app.headline_title && (
                            <p className="text-xs text-slate-600 font-semibold line-clamp-1">
                              {app.headline_title}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                            {app.email && (
                              <a
                                href={`mailto:${app.email}`}
                                className="flex items-center gap-1 hover:text-emerald-700 transition-colors"
                              >
                                <Mail className="w-3.5 h-3.5 text-slate-400" />
                                <span>{app.email}</span>
                              </a>
                            )}
                            {app.phone && (
                              <a
                                href={`tel:${app.phone}`}
                                className="flex items-center gap-1 hover:text-emerald-700 transition-colors"
                              >
                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                                <span>{app.phone}</span>
                              </a>
                            )}
                            {app.district_hanoi && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                <span>{app.district_hanoi}</span>
                              </span>
                            )}
                            <span className="flex items-center gap-1 text-[11px] text-slate-400">
                              <Clock className="w-3.5 h-3.5" />
                              Nộp: {app.applied_at || "Vừa nộp"}
                            </span>
                          </div>

                          {/* CV Title */}
                          <div className="pt-0.5 flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                            <FileText className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                            <span className="line-clamp-1">{app.cv_title}</span>
                          </div>

                          {/* Chi tiết cảnh báo gian lận */}
                          {app.is_tampered && (
                            <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                              <div className="font-bold flex items-center gap-1.5 text-rose-900">
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <span>Phát hiện dấu hiệu thao túng / chữ ẩn trong CV:</span>
                              </div>
                              {Array.isArray(app.tamper_reasons) && app.tamper_reasons.length > 0 && (
                                <ul className="mt-1 list-disc list-inside space-y-0.5 font-medium pl-1 text-[11px] text-rose-700">
                                  {app.tamper_reasons.map((reason, idx) => (
                                    <li key={idx}>{reason}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Cột phải: Thao tác & Bộ chọn trạng thái */}
                      <div className="flex flex-wrap items-center gap-3 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                        {/* Nút Nhắn tin trực tiếp với Ứng viên */}
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await fetchApi("/messages/conversations/start", {
                                method: "POST",
                                body: JSON.stringify({
                                  candidate_id: app.candidate_id,
                                  job_id: jobId,
                                  application_id: app.id,
                                }),
                              });
                              const convId = res?.data?.conversation?.id;
                              router.push(convId ? `/messages?conversation=${convId}` : "/messages");
                            } catch (err: any) {
                              alert(err?.message || "Không thể mở khung chat với ứng viên.");
                            }
                          }}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-2xs transition-colors cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Nhắn tin</span>
                        </button>

                        {/* Nút Xem CV PDF */}
                        <button
                          type="button"
                          onClick={() => handleViewCv(app)}
                          className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-2 shadow-2xs transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4 text-emerald-600" />
                          <span>Xem CV PDF</span>
                        </button>

                        {/* Bộ chọn trạng thái */}
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400 font-semibold hidden sm:inline">
                            Trạng thái:
                          </span>
                          <select
                            value={app.status}
                            onChange={(e) =>
                              handleUpdateStage(app.id, e.target.value, app.candidate_name)
                            }
                            className={`text-xs font-extrabold rounded-xl px-3 py-2 border transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs ${
                              app.status === "PENDING"
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : app.status === "CV_SCREENED"
                                ? "bg-blue-50 text-blue-800 border-blue-300"
                                : app.status === "AUTO_SHORTLISTED"
                                ? "bg-purple-50 text-purple-800 border-purple-300"
                                : app.status === "INTERVIEW_INVITED"
                                ? "bg-indigo-50 text-indigo-800 border-indigo-300"
                                : app.status === "INTERVIEW_COMPLETED"
                                ? "bg-violet-50 text-violet-800 border-violet-300"
                                : app.status === "HR_INTERVIEW"
                                ? "bg-cyan-50 text-cyan-800 border-cyan-300"
                                : app.status === "OFFER_EXTENDED"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                : app.status === "REJECTED"
                                ? "bg-rose-50 text-rose-800 border-rose-300"
                                : "bg-slate-50 text-slate-800 border-slate-300"
                            }`}
                          >
                            <option value="PENDING">Chờ duyệt hồ sơ</option>
                            <option value="CV_SCREENED">Đã duyệt CV</option>
                            <option value="AUTO_SHORTLISTED">Hồ sơ phù hợp</option>
                            <option value="INTERVIEW_INVITED">Mời phỏng vấn</option>
                            <option value="INTERVIEW_COMPLETED">Đã PV AI xong</option>
                            <option value="HR_INTERVIEW">Phỏng vấn trực tiếp</option>
                            <option value="OFFER_EXTENDED">Gửi đề nghị Offer</option>
                            <option value="REJECTED">Từ chối hồ sơ</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Quick stage action buttons */}
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Ứng viên sẽ thấy ngay trạng thái này trên hệ thống
                      </span>

                      <div className="flex items-center gap-1.5">
                        {(app.interview_session_id || app.status === "INTERVIEW_COMPLETED" || app.status === "HR_INTERVIEW") && (
                          <button
                            type="button"
                            onClick={() => setReportAppId(app.id)}
                            className="px-3 py-1 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-[11px] font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1"
                          >
                            <FileCheck2 className="w-3.5 h-3.5 text-amber-200" />
                            <span>Xem Báo cáo PV AI</span>
                          </button>
                        )}
                        {app.status !== "INTERVIEW_INVITED" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStage(app.id, "INTERVIEW_INVITED", app.candidate_name)
                            }
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            Mời PV
                          </button>
                        )}
                        {app.status !== "OFFER_EXTENDED" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStage(app.id, "OFFER_EXTENDED", app.candidate_name)
                            }
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            Gửi Offer
                          </button>
                        )}
                        {app.status !== "REJECTED" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStage(app.id, "REJECTED", app.candidate_name)
                            }
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            Từ chối
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* CV PREVIEW MODAL DÙNG CHUNG ĐỂ XEM FILE PDF TRỰC TIẾP */}
      <CVPreviewModal
        isOpen={Boolean(previewingCv)}
        onClose={() => setPreviewingCv(null)}
        cv={previewingCv}
      />

      {/* BÁO CÁO PHỎNG VẤN AI & CHẤM ĐIỂM HR */}
      <InterviewReportModal
        applicationId={reportAppId}
        onClose={() => setReportAppId(null)}
        onReviewSaved={(appId, newStatus, hrScore, hrDecision) => {
          setApplicants((prev) =>
            prev.map((a) =>
              a.id === appId
                ? {
                    ...a,
                    status: newStatus,
                    hr_score_10: hrScore ?? a.hr_score_10,
                    hr_decision: hrDecision ?? a.hr_decision,
                  }
                : a
            )
          );
        }}
      />
    </div>
  );
}

export default function JobApplicantsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Đang tải thông tin hồ sơ ứng viên...</span>
          </div>
        </div>
      }
    >
      <JobApplicantsContent />
    </Suspense>
  );
}

