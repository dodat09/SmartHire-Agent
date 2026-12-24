"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import InterviewReportModal from "@/components/InterviewReportModal";
import { fetchApi } from "@/lib/api";
import {
  ArrowLeft,
  Users,
  Eye,
  EyeOff,
  Sparkles,
  AlertTriangle,
  MoveRight,
  ShieldCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck2,
  MessageCircle
} from "lucide-react";

interface KanbanCard {
  id: string;
  job_id: string;
  candidate_id: string;
  resume_id?: string;
  candidate_name: string;
  avatar_url?: string;
  email?: string;
  phone?: string;
  district_hanoi?: string;
  status: string;
  xai_total_score?: number;
  is_tampered: boolean;
  tamper_reasons?: string[];
  risk_score?: number;
  applied_at: string;
  is_blind_mode: boolean;
  interview_session_id?: string | null;
  interview_status?: string | null;
  interview_score_10?: number | null;
  interview_recommendation?: string | null;
  hr_score_10?: number | null;
  hr_decision?: string | null;
  proctoring_risk_score?: number;
  integrity_status?: string;
  proctoring_violations_count?: number;
}

const STAGES = [
  { key: "APPLIED_SCREENED", label: "Mới nộp & Đã chấm XAI", color: "border-blue-500 bg-blue-50 text-blue-800" },
  { key: "AUTO_SHORTLISTED", label: "Đạt chuẩn mời AI", color: "border-emerald-500 bg-emerald-50 text-emerald-800" },
  { key: "INTERVIEW_COMPLETED", label: "Phỏng vấn AI xong (STAR)", color: "border-purple-500 bg-purple-50 text-purple-800" },
  { key: "HR_INTERVIEW", label: "Phỏng vấn trực tiếp", color: "border-amber-500 bg-amber-50 text-amber-800" },
  { key: "OFFER_SENT", label: "Đã gửi Offer", color: "border-teal-500 bg-teal-50 text-teal-800" },
  { key: "REJECTED", label: "Từ chối", color: "border-rose-500 bg-rose-50 text-rose-800" },
];

function KanbanContent() {
  const routerParams = useParams();
  const idFromParams = typeof routerParams?.id === "string" ? routerParams.id : "demo";
  const [campaignId, setCampaignId] = useState<string>(idFromParams);
  const [campaignName, setCampaignName] = useState<string>("Chiến dịch Tuyển dụng Python & AI Q4/2026");
  const [blindMode, setBlindMode] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [reportAppId, setReportAppId] = useState<string | null>(null);
  const [columns, setColumns] = useState<Record<string, KanbanCard[]>>({
    APPLIED_SCREENED: [],
    AUTO_SHORTLISTED: [],
    INTERVIEW_COMPLETED: [],
    HR_INTERVIEW: [],
    OFFER_SENT: [],
    REJECTED: [],
  });

  const loadKanbanData = async () => {
    setLoading(true);
    try {
      const res = await fetchApi(`/studio/campaigns/${campaignId}/kanban?blind_mode=${blindMode}`);
      if (res && res.columns) {
        setColumns(res.columns);
        if (res.campaign_name) setCampaignName(res.campaign_name);
      }
    } catch (err) {
      // Demo fallback data if campaign not found in local DB yet
      setColumns({
        APPLIED_SCREENED: [
          {
            id: "app-1",
            job_id: "job-1",
            candidate_id: "c-1",
            candidate_name: blindMode ? "Ứng viên #SH-9281" : "Nguyễn Minh Đức",
            district_hanoi: blindMode ? undefined : "Cầu Giấy",
            status: "APPLIED_SCREENED",
            xai_total_score: 84.5,
            is_tampered: false,
            applied_at: new Date().toISOString(),
            is_blind_mode: blindMode,
          },
        ],
        AUTO_SHORTLISTED: [
          {
            id: "app-2",
            job_id: "job-1",
            candidate_id: "c-2",
            candidate_name: blindMode ? "Ứng viên #SH-4421" : "Trần Thu Hà",
            district_hanoi: blindMode ? undefined : "Nam Từ Liêm",
            status: "AUTO_SHORTLISTED",
            xai_total_score: 91.0,
            is_tampered: false,
            applied_at: new Date().toISOString(),
            is_blind_mode: blindMode,
          },
        ],
        INTERVIEW_COMPLETED: [
          {
            id: "app-3",
            job_id: "job-1",
            candidate_id: "c-3",
            candidate_name: blindMode ? "Ứng viên #SH-1903" : "Lê Hoàng Nam",
            district_hanoi: blindMode ? undefined : "Hòa Lạc",
            status: "INTERVIEW_COMPLETED",
            xai_total_score: 88.0,
            is_tampered: false,
            applied_at: new Date().toISOString(),
            is_blind_mode: blindMode,
          },
        ],
        HR_INTERVIEW: [],
        OFFER_SENT: [],
        REJECTED: [],
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKanbanData();
  }, [blindMode]);

  const handleMoveStage = async (cardId: string, currentStage: string, nextStage: string) => {
    // Optimistic UI update
    setColumns((prev) => {
      const sourceList = [...(prev[currentStage] || [])];
      const targetCard = sourceList.find((c) => c.id === cardId);
      if (!targetCard) return prev;

      const filteredSource = sourceList.filter((c) => c.id !== cardId);
      const targetList = [...(prev[nextStage] || []), { ...targetCard, status: nextStage }];

      return {
        ...prev,
        [currentStage]: filteredSource,
        [nextStage]: targetList,
      };
    });

    try {
      await fetchApi(`/studio/applications/${cardId}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStage }),
      });
    } catch (err) {
      console.warn("Chuyển trạng thái lưu cục bộ:", err);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100">
      <Navbar />

      {/* Kanban Subheader */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 shadow-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/studio/campaigns"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase font-bold text-emerald-600 tracking-wider">
                  SmartHire Studio ATS
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                  Kanban Pipeline
                </span>
              </div>
              <h1 className="text-xl font-bold text-slate-900 mt-0.5">{campaignName}</h1>
            </div>
          </div>

          {/* Blind Hiring Mode Switch */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setBlindMode(!blindMode)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
                blindMode
                  ? "bg-purple-600 text-white shadow-purple-500/30"
                  : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {blindMode ? <EyeOff className="w-4 h-4 text-purple-200" /> : <Eye className="w-4 h-4 text-slate-500" />}
              <span>Tuyển Dụng Ẩn Danh (Blind Hiring): {blindMode ? "BẬT" : "TẮT"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Kanban Board Canvas */}
      <main className="flex-1 p-6 overflow-x-auto">
        <div className="flex gap-4 items-start min-w-[1300px]">
          {STAGES.map((stage, idx) => {
            const cards = columns[stage.key] || [];
            return (
              <div
                key={stage.key}
                className="w-80 shrink-0 bg-slate-200/60 rounded-2xl p-3 border border-slate-300/60 flex flex-col max-h-[calc(100vh-180px)]"
              >
                {/* Stage Header */}
                <div className="flex items-center justify-between px-2 py-1.5 mb-2">
                  <span className="font-bold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                    {stage.label}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white text-slate-700 shadow-2xs">
                    {cards.length}
                  </span>
                </div>

                {/* Cards List */}
                <div className="space-y-3 overflow-y-auto flex-1 pr-1">
                  {cards.map((card) => (
                    <div
                      key={card.id}
                      className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3"
                    >
                      {/* Name & Badge */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-sm text-slate-900">{card.candidate_name}</h4>
                          {card.district_hanoi && (
                            <span className="text-[11px] text-slate-500 block">{card.district_hanoi}</span>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          {card.xai_total_score !== undefined && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-1">
                              <Sparkles className="w-3 h-3" />
                              XAI: {card.xai_total_score}%
                            </span>
                          )}
                          {card.interview_score_10 != null && (
                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold flex items-center gap-1">
                              <FileCheck2 className="w-3 h-3" />
                              PV: {card.interview_score_10.toFixed(1)}/10
                            </span>
                          )}
                          {(card.proctoring_risk_score ?? 0) >= 15 && (
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                (card.proctoring_risk_score ?? 0) >= 40
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              PV Risk: {card.proctoring_risk_score}/100
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Warnings if tampered */}
                      {card.is_tampered && (
                        <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold space-y-1">
                          <div className="flex items-center gap-1.5 text-rose-800">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            <span>Cảnh báo gian lận ({card.risk_score ?? 50}/100)</span>
                          </div>
                          {Array.isArray(card.tamper_reasons) && card.tamper_reasons.length > 0 && (
                            <ul className="list-disc list-inside text-[10px] text-rose-600 space-y-0.5 font-normal pl-0.5">
                              {card.tamper_reasons.slice(0, 2).map((r, i) => (
                                <li key={i}>{r}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                      {/* Applied Time */}
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Nộp đơn: {new Date(card.applied_at).toLocaleDateString("vi-VN")}
                      </div>

                      {/* Quick Actions: Nhắn tin, Xem báo cáo PV AI & Chuyển bước */}
                      <div className="border-t border-slate-100 pt-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await fetchApi("/messages/conversations/start", {
                                  method: "POST",
                                  body: JSON.stringify({
                                    candidate_id: card.candidate_id,
                                    job_id: card.job_id,
                                    application_id: card.id,
                                  }),
                                });
                                const convId = res?.data?.conversation?.id;
                                window.location.href = convId ? `/messages?conversation=${convId}` : "/messages";
                              } catch (err: any) {
                                alert(err?.message || "Không thể mở khung chat với ứng viên.");
                              }
                            }}
                            className="text-[11px] font-bold text-[#00b14f] hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Nhắn tin</span>
                          </button>

                          {(card.interview_session_id || stage.key === "INTERVIEW_COMPLETED" || stage.key === "HR_INTERVIEW") && (
                            <button
                              type="button"
                              onClick={() => setReportAppId(card.id)}
                              className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" />
                              <span>Báo cáo PV AI</span>
                            </button>
                          )}
                        </div>
                        {idx < STAGES.length - 1 && (
                          <button
                            onClick={() => handleMoveStage(card.id, stage.key, STAGES[idx + 1].key)}
                            className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
                          >
                            Chuyển bước
                            <MoveRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      <InterviewReportModal
        applicationId={reportAppId}
        onClose={() => setReportAppId(null)}
        onReviewSaved={() => {
          loadKanbanData();
        }}
      />
    </div>
  );
}

export default function KanbanPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-slate-300">Đang tải bảng ứng viên Kanban...</span>
          </div>
        </div>
      }
    >
      <KanbanContent />
    </React.Suspense>
  );
}
