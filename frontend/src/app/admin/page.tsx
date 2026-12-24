"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { fetchApi } from "@/lib/api";
import {
  Users,
  Building2,
  Briefcase,
  FileText,
  Sparkles,
  ShieldAlert,
  Activity,
  CheckCircle2,
  Loader2,
  ArrowRight,
  MessageSquare,
} from "lucide-react";

interface OverviewData {
  kpis: {
    total_users: number;
    candidates_count: number;
    recruiters_count: number;
    locked_users_count: number;
    total_companies: number;
    verified_companies: number;
    pending_companies: number;
    total_jobs: number;
    published_jobs: number;
    total_applications: number;
    tampered_applications: number;
    total_interviews: number;
    completed_interviews: number;
    high_risk_interviews: number;
    warning_interviews: number;
    total_templates: number;
    total_chat_sessions: number;
    total_chat_messages: number;
  };
  ai_benchmarks: {
    avg_stt_latency_ms: number;
    avg_llm_latency_ms: number;
    avg_tts_latency_ms: number;
    avg_interview_score_10: number;
  };
  application_funnel: Record<string, number>;
  pending_verifications: Array<{
    id: string;
    name: string;
    tax_code?: string;
    district_hanoi: string;
    recruiter_email: string;
  }>;
  recent_proctoring_alerts: Array<{
    session_id: string;
    application_id: string;
    candidate_name: string;
    job_title: string;
    risk_score: number;
    integrity_status: string;
    events_count: number;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchApi("/admin/dashboard/overview");
      setData(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể tải dữ liệu tổng quan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleQuickVerify = async (companyId: string) => {
    try {
      await fetchApi(`/admin/companies/${companyId}/verify`, {
        method: "PATCH",
        body: JSON.stringify({ is_verified: true, note: "Duyệt nhanh từ Admin Dashboard" }),
      });
      loadOverview();
    } catch (err) {
      alert("Lỗi khi duyệt công ty: " + err);
    }
  };

  if (loading) {
    return (
      <div className="py-24 flex items-center justify-center gap-2 text-slate-500 text-sm">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
        <span>Đang tổng hợp số liệu toàn hệ thống...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
        {error || "Không có dữ liệu"}
      </div>
    );
  }

  const { kpis, ai_benchmarks } = data;

  const cards = [
    {
      label: "Tổng Người dùng",
      value: kpis.total_users,
      sub: `${kpis.candidates_count} Ứng viên • ${kpis.recruiters_count} HR • ${kpis.locked_users_count} Khóa`,
      icon: Users,
      color: "bg-blue-50 text-blue-700 border-blue-200",
      href: "/admin/users",
    },
    {
      label: "Doanh nghiệp & E-KYC",
      value: kpis.total_companies,
      sub: `${kpis.verified_companies} Đã duyệt • ${kpis.pending_companies} Chờ duyệt`,
      icon: Building2,
      color: "bg-emerald-50 text-emerald-700 border-emerald-200",
      href: "/admin/companies",
    },
    {
      label: "Tin tuyển dụng",
      value: kpis.total_jobs,
      sub: `${kpis.published_jobs} Đang mở tuyển`,
      icon: Briefcase,
      color: "bg-indigo-50 text-indigo-700 border-indigo-200",
      href: "/admin/jobs",
    },
    {
      label: "Đơn ứng tuyển & CV",
      value: kpis.total_applications,
      sub: `${kpis.tampered_applications} Hồ sơ nghi vấn giả mạo CV`,
      icon: FileText,
      color: "bg-amber-50 text-amber-800 border-amber-200",
      href: "/admin/applications",
    },
    {
      label: "Phỏng vấn AI Socratic",
      value: kpis.total_interviews,
      sub: `${kpis.completed_interviews} Hoàn tất • Điểm TB ${ai_benchmarks.avg_interview_score_10}/10`,
      icon: Sparkles,
      color: "bg-purple-50 text-purple-700 border-purple-200",
      href: "/admin/interviews",
    },
    {
      label: "Cảnh báo Gian lận PV",
      value: kpis.high_risk_interviews + kpis.warning_interviews,
      sub: `${kpis.high_risk_interviews} HIGH_RISK • ${kpis.warning_interviews} WARNING`,
      icon: ShieldAlert,
      color: "bg-rose-50 text-rose-700 border-rose-200",
      href: "/admin/interviews?integrity_status=HIGH_RISK",
    },
    {
      label: "Kho Mẫu CV",
      value: kpis.total_templates,
      sub: "Đang quản lý trong Catalog",
      icon: FileText,
      color: "bg-teal-50 text-teal-700 border-teal-200",
      href: "/admin/catalog",
    },
    {
      label: "AI Career Chatbot",
      value: kpis.total_chat_sessions,
      sub: `${kpis.total_chat_messages} Tin nhắn trao đổi`,
      icon: MessageSquare,
      color: "bg-cyan-50 text-cyan-700 border-cyan-200",
      href: "/admin/logs",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Tổng quan Hệ thống SmartHire</h1>
          <p className="text-xs text-slate-500 mt-1">
            Theo dõi toàn bộ hoạt động tuyển dụng, hiệu năng AI và cảnh báo liêm chính theo thời gian thực.
          </p>
        </div>
        <button
          onClick={loadOverview}
          className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-2xs cursor-pointer"
        >
          Làm mới số liệu
        </button>
      </div>

      {/* KPI GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">{c.label}</span>
                <span className={`p-2 rounded-xl border ${c.color}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div>
                <div className="text-2xl font-extrabold text-slate-900">{c.value}</div>
                <div className="text-[11px] text-slate-500 mt-1">{c.sub}</div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* AI BENCHMARKS & FUNNEL */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-600" />
            <span>Hiệu năng Pipeline Phỏng vấn AI (Độ trễ trung bình)</span>
          </h2>
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[11px] text-slate-500 font-semibold">STT (Groq/Gemini)</div>
              <div className="text-lg font-extrabold text-slate-900 mt-1">{ai_benchmarks.avg_stt_latency_ms} ms</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[11px] text-slate-500 font-semibold">LLM FSM Đánh giá</div>
              <div className="text-lg font-extrabold text-slate-900 mt-1">{ai_benchmarks.avg_llm_latency_ms} ms</div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[11px] text-slate-500 font-semibold">TTS Tổng hợp giọng</div>
              <div className="text-lg font-extrabold text-slate-900 mt-1">{ai_benchmarks.avg_tts_latency_ms} ms</div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-3">
          <h2 className="text-sm font-extrabold text-slate-900">Phân bổ Trạng thái Đơn ứng tuyển</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {Object.entries(data.application_funnel).map(([st, cnt]) => (
              <div key={st} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600 truncate">{st}</span>
                <span className="text-sm font-extrabold text-indigo-700">{cnt}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ACTION QUEUES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CÔNG TY CHỜ DUYỆT E-KYC */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">Doanh nghiệp chờ duyệt E-KYC</h2>
            <Link href="/admin/companies" className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1">
              Xem tất cả <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {data.pending_verifications.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-4">Không có công ty nào đang chờ duyệt.</p>
          ) : (
            <div className="space-y-2.5">
              {data.pending_verifications.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{c.name}</div>
                    <div className="text-[11px] text-slate-500">
                      MST: {c.tax_code || "Chưa có"} • {c.recruiter_email}
                    </div>
                  </div>
                  <button
                    onClick={() => handleQuickVerify(c.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* CẢNH BÁO GIAN LẬN PROCTORING */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900">Cảnh báo Liêm chính Phỏng vấn AI</h2>
            <Link href="/admin/interviews" className="text-xs font-bold text-indigo-600 hover:underline flex items-center gap-1">
              Kiểm tra <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {data.recent_proctoring_alerts.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-4">Chưa ghi nhận phiên phỏng vấn nào có rủi ro gian lận.</p>
          ) : (
            <div className="space-y-2.5">
              {data.recent_proctoring_alerts.map((a) => (
                <div key={a.session_id} className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900">{a.candidate_name}</div>
                    <div className="text-[11px] text-slate-600">
                      {a.job_title} • {a.events_count} vi phạm
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-bold shrink-0">
                    Risk {a.risk_score}/100
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
