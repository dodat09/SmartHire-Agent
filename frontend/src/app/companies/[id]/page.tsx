"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { fetchApi } from "@/lib/api";
import {
  Building2,
  MapPin,
  Users,
  ShieldCheck,
  Briefcase,
  Calendar,
  Clock,
  ChevronRight,
  Search,
  ExternalLink,
  Share2,
  Check,
  Layers,
  Award,
  ArrowLeft,
  Sparkles,
  FileText,
} from "lucide-react";

interface CompanyJobItem {
  id: string;
  title: string;
  level: string;
  work_mode: string;
  district_hanoi: string;
  work_address_detail?: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  is_salary_negotiable?: boolean;
  min_experience_years?: number | null;
  must_have_skills: string[];
  nice_to_have_skills: string[];
  deadline?: string | null;
  deadline_at?: string | null;
  category?: string | null;
  employment_type?: string | null;
  target_hires?: number | null;
  created_at?: string | null;
}

interface CompanyDetailData {
  id: string;
  name: string;
  company_type?: string | null;
  size_range?: string | null;
  district_hanoi: string;
  address_detail?: string | null;
  tech_stack: string[];
  description?: string | null;
  logo_url?: string | null;
  tax_code?: string | null;
  is_verified: boolean;
  created_at?: string | null;
  active_jobs_count: number;
  jobs: CompanyJobItem[];
}

const COMPANY_TYPE_LABELS: Record<string, string> = {
  PRODUCT: "Công ty Sản phẩm (Product)",
  OUTSOURCING: "Công ty Gia công phần mềm (Outsourcing)",
  HYBRID: "Product & Outsourcing",
  STARTUP: "Startup Công nghệ",
};

const WORK_MODE_LABELS: Record<string, string> = {
  ONSITE: "Làm việc tại văn phòng",
  HYBRID: "Linh hoạt (Hybrid)",
  REMOTE: "Làm việc từ xa (Remote)",
};

function formatSalary(job: CompanyJobItem): string {
  if (job.is_salary_negotiable || (!job.salary_min && !job.salary_max)) {
    return "Thỏa thuận";
  }
  if (job.salary_min && job.salary_max) {
    return `${job.salary_min} - ${job.salary_max} triệu`;
  }
  if (job.salary_max) {
    return `Tới ${job.salary_max} triệu`;
  }
  return `Từ ${job.salary_min} triệu`;
}

function CompanyDetailContent() {
  const params = useParams();
  const companyId = typeof params?.id === "string" ? params.id : Array.isArray(params?.id) ? params.id[0] : "";

  const [company, setCompany] = useState<CompanyDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("ALL");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!companyId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchApi(`/companies/${companyId}`)
      .then((res) => {
        if (cancelled) return;
        const payload = res?.data || res;
        if (payload && payload.id) {
          setCompany(payload);
        } else {
          setError("Không tìm thấy thông tin doanh nghiệp.");
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || "Không thể tải thông tin trang công ty.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [companyId]);

  const availableLevels = useMemo(() => {
    if (!company?.jobs) return [];
    const set = new Set<string>();
    for (const j of company.jobs) {
      if (j.level) set.add(j.level.toUpperCase());
    }
    return Array.from(set);
  }, [company]);

  const filteredJobs = useMemo(() => {
    if (!company?.jobs) return [];
    const kw = keyword.trim().toLowerCase();
    return company.jobs.filter((j) => {
      if (selectedLevel !== "ALL" && (j.level || "").toUpperCase() !== selectedLevel) {
        return false;
      }
      if (!kw) return true;
      const inTitle = (j.title || "").toLowerCase().includes(kw);
      const inSkills = (j.must_have_skills || []).some((s) => s.toLowerCase().includes(kw));
      const inDistrict = (j.district_hanoi || "").toLowerCase().includes(kw);
      return inTitle || inSkills || inDistrict;
    });
  }, [company, keyword, selectedLevel]);

  const workModeStats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const j of company?.jobs || []) {
      const m = (j.work_mode || "ONSITE").toUpperCase();
      counts[m] = (counts[m] || 0) + 1;
    }
    return counts;
  }, [company]);

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f5f7]">
      <Navbar />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {loading ? (
          <div className="bg-white rounded-2xl p-12 border border-slate-200/80 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-3 border-[#00b14f] border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-slate-500 font-medium">Đang tải hồ sơ doanh nghiệp...</p>
          </div>
        ) : error || !company ? (
          <div className="bg-white rounded-2xl p-12 border border-slate-200/80 text-center space-y-4">
            <Building2 className="w-12 h-12 text-slate-300 mx-auto" />
            <h1 className="text-lg font-bold text-slate-800">{error || "Không tìm thấy công ty"}</h1>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00b14f] text-white text-sm font-semibold hover:bg-[#009b44] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Quay lại danh sách việc làm
            </Link>
          </div>
        ) : (
          <>
            {/* Breadcrumb */}
            <nav className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <Link href="/" className="hover:text-[#00b14f] font-medium">
                Trang chủ
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <Link href="/" className="hover:text-[#00b14f] font-medium">
                Việc làm IT Hà Nội
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-800 font-semibold truncate max-w-[320px]">{company.name}</span>
            </nav>

            {/* Company Hero Banner */}
            <section className="rounded-2xl overflow-hidden bg-white border border-slate-200/80 shadow-xs">
              <div className="h-32 sm:h-40 bg-gradient-to-r from-[#064e3b] via-[#047857] to-[#00b14f] relative">
                <div className="absolute inset-0 opacity-15 bg-[radial-gradient(circle_at_20%_50%,white_1px,transparent_1px)] [background-size:20px_20px]" />
                <div className="absolute top-4 right-4">
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-xs text-white text-xs font-semibold transition-colors"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    {copied ? "Đã sao chép link" : "Chia sẻ trang công ty"}
                  </button>
                </div>
              </div>

              <div className="px-6 pb-6">
                <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-12 relative z-10">
                  <div className="w-24 h-24 rounded-2xl bg-white border-2 border-white shadow-md flex items-center justify-center overflow-hidden shrink-0">
                    {company.logo_url ? (
                      <img
                        src={company.logo_url}
                        alt={company.name}
                        className="w-full h-full object-contain p-2"
                      />
                    ) : (
                      <div className="w-full h-full bg-emerald-50 flex items-center justify-center text-3xl font-extrabold text-[#00b14f]">
                        {company.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 pt-2 sm:pt-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                        {company.name}
                      </h1>
                      {company.is_verified && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Đã xác thực E-KYC
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 text-[#00b14f]" />
                        {COMPANY_TYPE_LABELS[(company.company_type || "").toUpperCase()] ||
                          company.company_type ||
                          "Doanh nghiệp CNTT"}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-[#00b14f]" />
                        Quy mô: <strong>{company.size_range || "100-500"} nhân viên</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[#00b14f]" />
                        <strong>{company.district_hanoi}, Hà Nội</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
                        <Briefcase className="w-4 h-4" />
                        {company.active_jobs_count} vị trí đang tuyển
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Main 2-column content */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left column (8 cols): About + Tech Stack + Open Jobs */}
              <div className="lg:col-span-8 space-y-6">
                {/* Giới thiệu công ty */}
                <section className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
                  <div className="flex items-center gap-2 border-l-4 border-[#00b14f] pl-3">
                    <h2 className="text-base font-extrabold text-slate-900">Giới thiệu công ty</h2>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {company.description ||
                      `${company.name} là doanh nghiệp công nghệ thông tin đang hoạt động và mở rộng đội ngũ kỹ sư phần mềm, AI & dữ liệu tại khu vực ${company.district_hanoi}, Hà Nội.`}
                  </p>

                  {company.tech_stack && company.tech_stack.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <Sparkles className="w-4 h-4 text-[#00b14f]" />
                        <span>Công nghệ & Tech Stack chủ đạo</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {company.tech_stack.map((tech) => (
                          <span
                            key={tech}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-200/70"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                {/* Tuyển dụng */}
                <section className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 border-l-4 border-[#00b14f] pl-3">
                      <h2 className="text-base font-extrabold text-slate-900">
                        Tuyển dụng ({filteredJobs.length} việc làm)
                      </h2>
                    </div>
                  </div>

                  {/* Bộ lọc nội bộ công ty */}
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                        placeholder="Tìm theo tên vị trí hoặc kỹ năng (VD: Python, AI, React...)"
                        className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 focus:outline-none focus:border-[#00b14f]"
                      />
                    </div>
                    {availableLevels.length > 1 && (
                      <select
                        value={selectedLevel}
                        onChange={(e) => setSelectedLevel(e.target.value)}
                        className="px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-white text-slate-700 font-medium focus:outline-none focus:border-[#00b14f]"
                      >
                        <option value="ALL">Tất cả cấp bậc</option>
                        {availableLevels.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Danh sách việc làm của công ty */}
                  {filteredJobs.length === 0 ? (
                    <div className="py-10 text-center text-sm text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                      {company.jobs.length === 0
                        ? "Hiện công ty chưa có tin tuyển dụng nào đang mở."
                        : "Không tìm thấy vị trí phù hợp với từ khóa lọc."}
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {filteredJobs.map((job) => (
                        <div
                          key={job.id}
                          className="p-4 rounded-xl border border-slate-200 hover:border-[#00b14f] hover:shadow-sm transition-all bg-white space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div className="space-y-1">
                              <Link
                                href={`/jobs/${job.id}`}
                                className="text-sm sm:text-base font-bold text-slate-900 hover:text-[#00b14f] transition-colors line-clamp-2"
                              >
                                {job.title}
                              </Link>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                  {job.district_hanoi}, Hà Nội
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Award className="w-3.5 h-3.5 text-slate-400" />
                                  {job.level}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Layers className="w-3.5 h-3.5 text-slate-400" />
                                  {job.work_mode}
                                </span>
                                {job.min_experience_years !== null && job.min_experience_years !== undefined && (
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                                    {job.min_experience_years === 0
                                      ? "Không yêu cầu KN"
                                      : `${job.min_experience_years} năm KN`}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="shrink-0 text-left sm:text-right">
                              <div className="text-sm font-extrabold text-[#00b14f]">
                                {formatSalary(job)}
                              </div>
                              {job.deadline && (
                                <div className="inline-flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                                  <Calendar className="w-3 h-3" />
                                  Hạn nộp: {job.deadline}
                                </div>
                              )}
                            </div>
                          </div>

                          {job.must_have_skills && job.must_have_skills.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {job.must_have_skills.slice(0, 6).map((sk) => (
                                <span
                                  key={sk}
                                  className="px-2 py-0.5 rounded-md bg-emerald-50/70 text-emerald-800 text-[11px] font-medium border border-emerald-100"
                                >
                                  {sk}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <Link
                              href={`/jobs/${job.id}`}
                              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:border-[#00b14f] hover:text-[#00b14f] text-xs font-semibold transition-colors"
                            >
                              Xem chi tiết
                            </Link>
                            <Link
                              href={`/jobs/${job.id}`}
                              className="px-4 py-1.5 rounded-lg bg-[#00b14f] hover:bg-[#009b44] text-white text-xs font-bold transition-colors"
                            >
                              Ứng tuyển ngay
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Right column (4 cols): Contact & Location + Recruitment Summary */}
              <aside className="lg:col-span-4 space-y-5">
                <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
                  <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-100 pb-2.5">
                    Thông tin liên hệ & Trụ sở
                  </h3>

                  <div className="space-y-3 text-xs text-slate-700">
                    <div className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-[#00b14f] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] text-slate-400">Địa chỉ văn phòng</div>
                        <div className="font-semibold text-slate-800 mt-0.5">
                          {company.address_detail || `Quận ${company.district_hanoi}, Hà Nội`}
                        </div>
                      </div>
                    </div>

                    {company.tax_code && (
                      <div className="flex items-start gap-2.5">
                        <FileText className="w-4 h-4 text-[#00b14f] shrink-0 mt-0.5" />
                        <div>
                          <div className="text-[11px] text-slate-400">Mã số thuế doanh nghiệp</div>
                          <div className="font-semibold text-slate-800 mt-0.5">{company.tax_code}</div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-2.5">
                      <Users className="w-4 h-4 text-[#00b14f] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] text-slate-400">Quy mô nhân sự</div>
                        <div className="font-semibold text-slate-800 mt-0.5">
                          {company.size_range || "100-500"} nhân viên
                        </div>
                      </div>
                    </div>
                  </div>

                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${company.name} ${company.address_detail || company.district_hanoi} Hà Nội`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 rounded-xl border border-[#00b14f] text-[#00b14f] hover:bg-emerald-50 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Xem bản đồ Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {/* Tổng quan hình thức làm việc */}
                {company.jobs.length > 0 && (
                  <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-3">
                    <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-100 pb-2.5">
                      Tổng quan tuyển dụng
                    </h3>
                    <div className="space-y-2 text-xs text-slate-700">
                      {Object.entries(workModeStats).map(([mode, count]) => (
                        <div key={mode} className="flex items-center justify-between py-1">
                          <span className="text-slate-600">{WORK_MODE_LABELS[mode] || mode}</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                            {count} vị trí
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </aside>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default function CompanyDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
          <Navbar />
          <main className="flex-1 flex items-center justify-center">
            <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          </main>
          <Footer />
        </div>
      }
    >
      <CompanyDetailContent />
    </Suspense>
  );
}
