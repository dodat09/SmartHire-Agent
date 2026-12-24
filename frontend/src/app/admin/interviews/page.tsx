"use client";

import React, { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import {
  Sparkles,
  Search,
  ShieldAlert,
  Eye,
  Loader2,
  X,
  Camera,
  Ban,
} from "lucide-react";

interface AdminInterviewItem {
  id: string;
  application_id: string;
  candidate_name: string;
  candidate_email: string;
  job_title: string;
  company_name: string;
  status: string;
  overall_score_10?: number | null;
  recommendation?: string | null;
  proctoring_risk_score: number;
  integrity_status: string;
  proctoring_events_count: number;
  avg_stt_latency_ms: number;
  avg_llm_latency_ms: number;
  avg_tts_latency_ms: number;
}

interface AdminInterviewDetail {
  session_id: string;
  status: string;
  candidate_name: string;
  job_title: string;
  overall_score_10?: number | null;
  evaluation_report?: {
    executive_summary?: string;
    question_breakdown?: Array<{
      question_index: number;
      question_text: string;
      score_10: number | null;
      dialogue: Array<{ speaker: string; text: string }>;
    }>;
  };
  proctoring: {
    risk_score: number;
    integrity_status: string;
    total_events: number;
    events: Array<{
      event_code: string;
      label: string;
      severity: string;
      points: number;
      detail: string;
      question_idx: number;
      timestamp: string;
      evidence_image?: string | null;
    }>;
  };
}

export default function AdminInterviewsPage() {
  const [items, setItems] = useState<AdminInterviewItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [integrityFilter, setIntegrityFilter] = useState("ALL");

  const [detailModal, setDetailModal] = useState<AdminInterviewDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadInterviews = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: "1", page_size: "50" });
      if (search.trim()) qs.set("search", search.trim());
      if (integrityFilter !== "ALL") qs.set("integrity_status", integrityFilter);
      const res = await fetchApi(`/admin/interviews?${qs.toString()}`);
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err) {
      alert("Lỗi tải danh sách phỏng vấn AI: " + err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInterviews();
  }, [integrityFilter]);

  const handleOpenDetail = async (sessionId: string) => {
    setLoadingDetail(true);
    try {
      const res = await fetchApi(`/admin/interviews/${sessionId}/report`);
      setDetailModal(res);
    } catch (err) {
      alert("Không thể tải chi tiết phiên phỏng vấn: " + err);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleMarkCheating = async (sessionId: string) => {
    try {
      await fetchApi(`/admin/interviews/${sessionId}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "ABORTED_CHEATING",
          note: "Admin xác nhận vi phạm liêm chính từ nhật ký Proctoring",
        }),
      });
      setDetailModal(null);
      loadInterviews();
    } catch (err) {
      alert("Lỗi cập nhật trạng thái phiên: " + err);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-600" />
          <span>Giám sát Phỏng vấn AI &amp; Liêm chính Proctoring ({total})</span>
        </h1>
        <p className="text-xs text-slate-500">Theo dõi kết quả phỏng vấn AI, độ trễ hệ thống và xử lý các phiên gian lận.</p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadInterviews()}
            placeholder="Tìm theo ứng viên, vị trí, công ty..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
        </div>
        <select value={integrityFilter} onChange={(e) => setIntegrityFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="ALL">Tất cả mức độ liêm chính</option>
          <option value="HIGH_RISK">Rủi ro cao (HIGH_RISK)</option>
          <option value="WARNING">Cảnh báo (WARNING)</option>
          <option value="CLEAN">Trong sạch (CLEAN)</option>
        </select>
        <button onClick={loadInterviews} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
          Tìm kiếm
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Ứng viên &amp; Vị trí</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Điểm PV AI</th>
                  <th className="py-3 px-4">Liêm chính Proctoring</th>
                  <th className="py-3 px-4">Độ trễ TB (ms)</th>
                  <th className="py-3 px-4 text-right">Kiểm tra</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{s.candidate_name}</div>
                      <div className="text-[11px] text-slate-500">
                        {s.job_title} • {s.company_name}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          s.status === "ABORTED_CHEATING"
                            ? "bg-rose-100 text-rose-800"
                            : s.status === "COMPLETED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-extrabold text-indigo-700">
                      {s.overall_score_10 != null ? `${s.overall_score_10.toFixed(1)}/10` : "--"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          s.integrity_status === "HIGH_RISK"
                            ? "bg-rose-100 text-rose-800"
                            : s.integrity_status === "WARNING"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        <ShieldAlert className="w-3 h-3" />
                        {s.integrity_status} ({s.proctoring_risk_score}/100)
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-500 font-mono">
                      STT {s.avg_stt_latency_ms} / LLM {s.avg_llm_latency_ms}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleOpenDetail(s.id)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Chi tiết
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL CHI TIẾT CHO ADMIN */}
      {(loadingDetail || detailModal) && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white max-w-4xl w-full rounded-3xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="font-bold text-sm">
                Thanh tra Phiên Phỏng vấn AI — {detailModal?.candidate_name || "..."}
              </div>
              <button onClick={() => setDetailModal(null)} className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50">
              {loadingDetail || !detailModal ? (
                <div className="py-12 flex justify-center">
                  <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
                </div>
              ) : (
                <>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs space-y-1">
                      <div className="font-bold text-slate-900">{detailModal.job_title}</div>
                      <div className="text-slate-600">{detailModal.evaluation_report?.executive_summary}</div>
                    </div>
                    <button
                      onClick={() => handleMarkCheating(detailModal.session_id)}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Ban className="w-4 h-4" /> Đánh dấu ABORTED_CHEATING
                    </button>
                  </div>

                  {/* PROCTORING TIMELINE */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3">
                    <h4 className="text-xs font-extrabold uppercase text-slate-600">
                      Nhật ký Giám sát Liêm chính ({detailModal.proctoring.total_events} sự kiện • Risk {detailModal.proctoring.risk_score}/100)
                    </h4>
                    {detailModal.proctoring.events.length === 0 ? (
                      <p className="text-xs text-emerald-700">Không có vi phạm nào.</p>
                    ) : (
                      <div className="space-y-2">
                        {detailModal.proctoring.events.map((ev, i) => (
                          <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs">
                            <div>
                              <div className="font-bold text-slate-900">
                                [{ev.severity} +{ev.points}đ] {ev.label} (Câu #{ev.question_idx + 1})
                              </div>
                              <div className="text-slate-600">{ev.detail}</div>
                            </div>
                            {ev.evidence_image && (
                              <div className="shrink-0 text-center">
                                <img src={ev.evidence_image} alt={ev.label} className="w-24 h-14 object-cover rounded-lg border" />
                                <span className="text-[9px] text-slate-400 flex items-center justify-center gap-0.5 mt-0.5">
                                  <Camera className="w-2.5 h-2.5" /> Snapshot
                                </span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* TRANSCRIPT */}
                  <div className="space-y-2.5">
                    {(detailModal.evaluation_report?.question_breakdown || []).map((q) => (
                      <div key={q.question_index} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2 text-xs">
                        <div className="font-bold text-slate-900">
                          Câu {q.question_index + 1}: {q.question_text} ({q.score_10 ?? "--"}/10)
                        </div>
                        {q.dialogue.map((d, idx) => (
                          <div key={idx} className={`p-2 rounded-lg ${d.speaker === "AI" ? "bg-slate-50" : "bg-indigo-50"}`}>
                            <span className="font-bold">{d.speaker}: </span>
                            {d.text}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
