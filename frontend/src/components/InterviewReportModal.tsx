"use client";

import React, { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import {
  X,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  Award,
  Loader2,
  UserCheck,
  XCircle,
  Send,
  FileCheck2,
  ShieldCheck,
  ShieldAlert,
  Camera,
} from "lucide-react";

interface ProctoringEventItem {
  event_code: string;
  label: string;
  severity: string;
  points: number;
  duration_ms: number;
  question_idx: number;
  detail: string;
  timestamp: string;
  evidence_image?: string | null;
}

interface QuestionDialogueItem {
  speaker: string;
  text: string;
  is_follow_up?: boolean;
  answer_quality?: string | null;
  rubric_score_10?: number | null;
}

interface QuestionBreakdownItem {
  question_index: number;
  question_id: string;
  category: string;
  question_text: string;
  expected_key_points: string[];
  score_10: number | null;
  final_quality?: string | null;
  matched_key_points: string[];
  missing_key_points: string[];
  evaluator_notes: string[];
  dialogue: QuestionDialogueItem[];
}

interface InterviewReportResponse {
  has_interview: boolean;
  application_id: string;
  application_status: string;
  candidate_name: string;
  candidate_email?: string;
  job_title: string;
  xai_total_score?: number | null;
  session?: {
    id: string;
    status: string;
    report_status: string;
    overall_score_10?: number | null;
    recommendation?: string | null;
    total_core_questions: number;
    started_at?: string | null;
    completed_at?: string | null;
  } | null;
  evaluation_report?: {
    executive_summary: string;
    strengths: string[];
    weaknesses_and_risks: string[];
    star_scores?: Record<string, number> | null;
    cv_interview_consistency: string;
    recommendation: string;
    recommendation_reason: string;
    overall_score_10: number;
    question_breakdown: QuestionBreakdownItem[];
  } | null;
  hr_review?: {
    hr_score_10?: number | null;
    hr_notes?: string | null;
    hr_decision?: string | null;
    hr_reviewed_at?: string | null;
  } | null;
  proctoring?: {
    risk_score: number;
    integrity_status: string;
    total_events: number;
    events: ProctoringEventItem[];
  } | null;
}

interface InterviewReportModalProps {
  applicationId: string | null;
  onClose: () => void;
  onReviewSaved?: (
    applicationId: string,
    newStatus: string,
    hrScore?: number | null,
    hrDecision?: string | null
  ) => void;
}

const RECOMMENDATION_BADGES: Record<string, { label: string; className: string }> = {
  STRONG_HIRE: {
    label: "Ưu tiên tuyển ngay (Strong Hire)",
    className: "bg-emerald-100 text-emerald-800 border-emerald-300",
  },
  PROCEED_HR_INTERVIEW: {
    label: "Nên mời PV trực tiếp",
    className: "bg-indigo-100 text-indigo-800 border-indigo-300",
  },
  CONSIDER: {
    label: "Cân nhắc thêm",
    className: "bg-amber-100 text-amber-800 border-amber-300",
  },
  REJECT: {
    label: "Chưa đạt yêu cầu",
    className: "bg-rose-100 text-rose-800 border-rose-300",
  },
};

const STAR_LABELS: Record<string, string> = {
  situation: "Bối cảnh (S)",
  task: "Nhiệm vụ (T)",
  action: "Hành động (A)",
  result: "Kết quả (R)",
  technical_depth: "Chiều sâu KT",
  communication: "Diễn đạt",
};

export default function InterviewReportModal({
  applicationId,
  onClose,
  onReviewSaved,
}: InterviewReportModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<InterviewReportResponse | null>(null);

  const [hrScoreInput, setHrScoreInput] = useState<string>("");
  const [hrNotesInput, setHrNotesInput] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [zoomedEvidence, setZoomedEvidence] = useState<string | null>(null);

  useEffect(() => {
    if (!applicationId) return;
    let active = true;
    async function loadReport() {
      setLoading(true);
      setError(null);
      setSaveMessage(null);
      try {
        const res: InterviewReportResponse = await fetchApi(
          `/studio/applications/${applicationId}/interview-report`
        );
        if (!active) return;
        setData(res);
        const existingHrScore = res.hr_review?.hr_score_10;
        const aiScore = res.evaluation_report?.overall_score_10 ?? res.session?.overall_score_10;
        setHrScoreInput(
          existingHrScore !== null && existingHrScore !== undefined
            ? String(existingHrScore)
            : aiScore !== null && aiScore !== undefined
            ? String(aiScore)
            : ""
        );
        setHrNotesInput(res.hr_review?.hr_notes || "");
      } catch (err: unknown) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Không thể tải báo cáo phỏng vấn AI.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadReport();
    return () => {
      active = false;
    };
  }, [applicationId]);

  if (!applicationId) return null;

  const handleSaveReview = async (decision: string | null, updateStage: boolean) => {
    if (!applicationId) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const parsedScore = hrScoreInput.trim() === "" ? null : Number(hrScoreInput);
      const validScore =
        parsedScore !== null && !Number.isNaN(parsedScore)
          ? Math.max(0, Math.min(10, parsedScore))
          : null;

      const res = await fetchApi(`/studio/applications/${applicationId}/hr-review`, {
        method: "PATCH",
        body: JSON.stringify({
          hr_score_10: validScore,
          hr_notes: hrNotesInput,
          hr_decision: decision,
          update_application_stage: updateStage,
        }),
      });

      setSaveMessage("Đã lưu đánh giá và cập nhật hồ sơ thành công.");
      if (data) {
        setData({
          ...data,
          application_status: res.application_status || data.application_status,
          hr_review: res.hr_review,
        });
      }
      if (onReviewSaved) {
        onReviewSaved(
          applicationId,
          res.application_status || data?.application_status || "INTERVIEW_COMPLETED",
          res.hr_review?.hr_score_10,
          res.hr_review?.hr_decision
        );
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Lỗi khi lưu đánh giá HR.");
    } finally {
      setSaving(false);
    }
  };

  const report = data?.evaluation_report;
  const recKey = report?.recommendation || data?.session?.recommendation || "CONSIDER";
  const recMeta = RECOMMENDATION_BADGES[recKey] || RECOMMENDATION_BADGES.CONSIDER;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-5xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* HEADER */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <h3 className="font-bold text-base">
                Báo cáo Đánh giá Phỏng vấn AI &amp; Biên bản Chi tiết
              </h3>
              {data && (
                <p className="text-xs text-slate-300">
                  Ứng viên: <span className="font-semibold text-white">{data.candidate_name}</span> •{" "}
                  {data.job_title}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-slate-500 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
              <p className="text-sm font-semibold">Đang tải &amp; tổng hợp báo cáo phỏng vấn AI...</p>
            </div>
          ) : error ? (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
              {error}
            </div>
          ) : !data?.has_interview ? (
            <div className="py-16 text-center space-y-2 bg-white rounded-2xl border border-slate-200 p-8">
              <MessageSquare className="w-10 h-10 text-slate-300 mx-auto" />
              <h4 className="font-bold text-slate-800">Ứng viên chưa tham gia phòng phỏng vấn AI</h4>
              <p className="text-xs text-slate-500">
                Khi ứng viên hoàn thành phỏng vấn trực tuyến, AI sẽ tự động tổng hợp điểm và biên bản trả lời tại đây.
              </p>
            </div>
          ) : (
            <>
              {/* KHỐI 1: TỔNG QUAN 15 GIÂY */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Điểm Phỏng vấn AI
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-indigo-700">
                      {(report?.overall_score_10 ?? data.session?.overall_score_10 ?? 0).toFixed(1)}
                    </span>
                    <span className="text-sm font-bold text-slate-400">/ 10</span>
                  </div>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${recMeta.className}`}
                  >
                    {recMeta.label}
                  </span>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Đối chiếu CV (XAI) vs Phỏng vấn
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-emerald-700">
                      {data.xai_total_score != null ? `${Math.round(data.xai_total_score)}%` : "N/A"}
                    </span>
                    <span className="text-xs text-slate-500">Điểm sàng lọc CV</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {report?.cv_interview_consistency || "Chưa có nhận xét đối chiếu."}
                  </p>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Trạng thái &amp; HR Review
                  </span>
                  <div className="text-sm font-bold text-slate-800">
                    {data.hr_review?.hr_score_10 != null ? (
                      <span className="text-emerald-700">
                        HR chấm: {data.hr_review.hr_score_10}/10
                      </span>
                    ) : (
                      <span className="text-amber-600">Chờ HR đánh giá</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Trạng thái đơn: <span className="font-semibold text-slate-700">{data.application_status}</span>
                  </p>
                  {data.proctoring && (
                    <div className="pt-1">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          data.proctoring.integrity_status === "HIGH_RISK"
                            ? "bg-rose-100 text-rose-800 border-rose-300"
                            : data.proctoring.integrity_status === "WARNING"
                            ? "bg-amber-100 text-amber-800 border-amber-300"
                            : "bg-emerald-50 text-emerald-700 border-emerald-200"
                        }`}
                      >
                        <ShieldAlert className="w-3 h-3" />
                        Liêm chính PV: {data.proctoring.integrity_status} (Risk {data.proctoring.risk_score}/100)
                      </span>
                    </div>
                  )}
                  {report?.recommendation_reason && (
                    <p className="text-[11px] text-slate-600 italic">{report.recommendation_reason}</p>
                  )}
                </div>
              </div>

              {/* NHẬT KÝ GIÁM SÁT LIÊM CHÍNH & BẰNG CHỨNG PROCTORING */}
              {data.proctoring && (
                <div
                  className={`rounded-2xl p-5 border shadow-2xs space-y-3 ${
                    data.proctoring.risk_score >= 40
                      ? "bg-rose-50/60 border-rose-200"
                      : data.proctoring.risk_score >= 15
                      ? "bg-amber-50/60 border-amber-200"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <ShieldAlert
                        className={`w-4 h-4 ${
                          data.proctoring.risk_score >= 40
                            ? "text-rose-600"
                            : data.proctoring.risk_score >= 15
                            ? "text-amber-600"
                            : "text-emerald-600"
                        }`}
                      />
                      <span>Giám sát Liêm chính Phòng phỏng vấn (AI Proctoring)</span>
                    </h4>
                    <span className="text-xs font-bold text-slate-600">
                      {data.proctoring.total_events} sự kiện • Risk Score: {data.proctoring.risk_score}/100
                    </span>
                  </div>

                  {data.proctoring.events.length === 0 ? (
                    <p className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Không phát hiện hành vi bất thường (chuyển tab, nhiều khuôn mặt, nói hộ...) trong phiên.</span>
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {data.proctoring.events.map((ev, idx) => (
                        <div
                          key={idx}
                          className="bg-white rounded-xl p-3 border border-slate-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                  ev.severity === "HIGH"
                                    ? "bg-rose-100 text-rose-800"
                                    : ev.severity === "MEDIUM"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-slate-100 text-slate-700"
                                }`}
                              >
                                {ev.severity} (+{ev.points}đ)
                              </span>
                              <span className="text-xs font-bold text-slate-900">{ev.label}</span>
                              <span className="text-[11px] text-slate-400">
                                Câu #{ev.question_idx + 1} •{" "}
                                {ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString("vi-VN") : ""}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600">{ev.detail}</p>
                          </div>

                          {ev.evidence_image && (
                            <button
                              type="button"
                              onClick={() => setZoomedEvidence(ev.evidence_image || null)}
                              className="shrink-0 group relative rounded-lg overflow-hidden border border-slate-300 hover:border-indigo-500 transition cursor-pointer"
                              title="Bấm để phóng to ảnh bằng chứng"
                            >
                              <img
                                src={ev.evidence_image}
                                alt={ev.label}
                                className="w-24 h-14 object-cover"
                              />
                              <span className="absolute bottom-0.5 right-0.5 px-1 py-0.5 rounded bg-black/65 text-white text-[9px] flex items-center gap-0.5">
                                <Camera className="w-2.5 h-2.5" />
                                Xem
                              </span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TÓM TẮT ĐIỀU HÀNH + STAR */}
              {report && (
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
                  <div>
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1.5">
                      <FileCheck2 className="w-4 h-4 text-indigo-600" />
                      <span>Tóm tắt đánh giá cho HR</span>
                    </h4>
                    <p className="text-sm text-slate-800 leading-relaxed">{report.executive_summary}</p>
                  </div>

                  {report.star_scores && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100">
                      {Object.entries(report.star_scores).map(([k, val]) => (
                        <div key={k} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                          <div className="text-[10px] font-semibold text-slate-500">
                            {STAR_LABELS[k] || k}
                          </div>
                          <div className="text-sm font-extrabold text-slate-800 mt-0.5">
                            {Number(val).toFixed(1)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-1.5">
                      <h5 className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Điểm mạnh nổi bật</span>
                      </h5>
                      <ul className="list-disc list-inside text-xs text-emerald-900 space-y-1">
                        {(report.strengths || []).map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-1.5">
                      <h5 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span>Lỗ hổng &amp; Rủi ro cần kiểm tra thêm</span>
                      </h5>
                      <ul className="list-disc list-inside text-xs text-amber-900 space-y-1">
                        {(report.weaknesses_and_risks || []).map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* KHỐI 2: BIÊN BẢN CHI TIẾT THEO TỪNG CÂU HỎI */}
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-indigo-600" />
                  <span>Biên bản Chi tiết từng Câu hỏi &amp; Nhận xét chuyên môn</span>
                </h4>

                {(report?.question_breakdown || []).map((q) => (
                  <div
                    key={q.question_index}
                    className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 mr-2">
                          Câu {q.question_index + 1} • {q.category}
                        </span>
                        <h5 className="text-sm font-bold text-slate-900 mt-1.5">{q.question_text}</h5>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {q.final_quality && (
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            {q.final_quality}
                          </span>
                        )}
                        <span className="text-sm font-extrabold px-2.5 py-1 rounded-lg bg-indigo-600 text-white">
                          {q.score_10 !== null ? `${q.score_10}/10` : "Chưa trả lời"}
                        </span>
                      </div>
                    </div>

                    {/* HỘI THOẠI TRONG CÂU NÀY */}
                    <div className="space-y-2 pl-2 border-l-2 border-slate-200">
                      {q.dialogue.map((d, idx) => (
                        <div
                          key={idx}
                          className={`p-3 rounded-xl text-xs leading-relaxed ${
                            d.speaker === "AI"
                              ? "bg-slate-50 text-slate-700 border border-slate-200/70"
                              : "bg-indigo-50/70 text-slate-900 border border-indigo-200/70"
                          }`}
                        >
                          <div className="font-bold text-[10px] uppercase tracking-wider mb-1 text-slate-500">
                            {d.speaker === "AI"
                              ? d.is_follow_up
                                ? "AI (Hỏi xoáy Socratic)"
                                : "AI (Đặt câu hỏi)"
                              : `${data.candidate_name} (Trả lời)`}
                          </div>
                          <p>{d.text}</p>
                        </div>
                      ))}
                    </div>

                    {/* KEY POINTS ĐẠT / THIẾU + NOTE CỦA AI */}
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-[11px]">
                      {q.matched_key_points.map((pt, i) => (
                        <span
                          key={`m-${i}`}
                          className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold"
                        >
                          ✓ {pt}
                        </span>
                      ))}
                      {q.missing_key_points.map((pt, i) => (
                        <span
                          key={`x-${i}`}
                          className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold"
                        >
                          ✗ Thiếu: {pt}
                        </span>
                      ))}
                    </div>

                    {q.evaluator_notes.length > 0 && (
                      <div className="text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200/60">
                        <span className="font-bold text-slate-700">Ghi chú chuyên môn AI: </span>
                        {q.evaluator_notes.join(" | ")}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* KHỐI 3: HR ĐÁNH GIÁ & RA QUYẾT ĐỊNH */}
              <div className="bg-white rounded-2xl p-5 border-2 border-indigo-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-indigo-600" />
                    <span>HR Đánh giá lại &amp; Chốt quyết định (Human-in-the-Loop)</span>
                  </h4>
                  {saveMessage && (
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                      {saveMessage}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Điểm HR chấm (0 - 10)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step={0.5}
                      value={hrScoreInput}
                      onChange={(e) => setHrScoreInput(e.target.value)}
                      placeholder="VD: 8.0"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Nhận xét của HR (Nội bộ)
                    </label>
                    <textarea
                      rows={2}
                      value={hrNotesInput}
                      onChange={(e) => setHrNotesInput(e.target.value)}
                      placeholder="Ghi chú đánh giá thêm về tác phong, độ trung thực, mức độ phù hợp văn hóa..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveReview(data.hr_review?.hr_decision || null, false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    Chỉ lưu nhận xét
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveReview("REJECTED", true)}
                    className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>Lưu &amp; Từ chối</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveReview("HR_INTERVIEW", true)}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Lưu &amp; Mời PV Trực tiếp</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveReview("OFFER_EXTENDED", true)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>Lưu &amp; Gửi Offer</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {zoomedEvidence && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setZoomedEvidence(null)}
        >
          <div className="relative max-w-2xl w-full bg-slate-900 rounded-2xl p-2 border border-slate-700">
            <img src={zoomedEvidence} alt="Bằng chứng giám sát" className="w-full rounded-xl" />
            <button
              type="button"
              onClick={() => setZoomedEvidence(null)}
              className="mt-2 w-full py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-700 cursor-pointer"
            >
              Đóng ảnh bằng chứng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
