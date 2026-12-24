"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bot,
  X,
  Send,
  RotateCcw,
  Sparkles,
  Briefcase,
  MapPin,
  DollarSign,
  Building2,
  ChevronRight,
  BookOpen,
  ShieldCheck,
  UserCheck,
  Clock,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  FileCheck2
} from "lucide-react";
import { getApiBaseUrl } from "@/lib/api";
import ChatMarkdown from "@/components/ChatMarkdown";

interface JobCard {
  id: string;
  title: string;
  company_name: string;
  level?: string;
  work_mode?: string;
  district?: string;
  district_hanoi?: string;
  salary?: string;
  salary_min?: number;
  salary_max?: number;
  skills?: string[];
}

interface ApplicationStatusCard {
  job_id?: string;
  job_title: string;
  company?: string;
  company_name?: string;
  status: string;
  score?: string;
  submitted_at?: string;
  applied_at?: string;
  interview_score?: number | null;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  ui_payload?: {
    type: "JOB_CARDS" | "APPLICATION_STATUS" | string;
    data?: unknown[];
    jobs?: JobCard[];
    applications?: ApplicationStatusCard[];
    total?: number;
  } | null;
  citations?: Array<string | { title?: string; document_name?: string }>;
  created_at: string;
}

const APPLICATION_STATUS_STYLE_MAP: Record<string, { label: string; badgeClass: string }> = {
  PENDING: {
    label: "Đang chờ xử lý",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60",
  },
  APPLIED: {
    label: "Đã nộp hồ sơ",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60",
  },
  SCREENING: {
    label: "Đang sàng lọc hồ sơ",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60",
  },
  AI_INTERVIEW: {
    label: "Đang phỏng vấn AI",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/60",
  },
  INTERVIEWED: {
    label: "Đã hoàn thành PV AI",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800/60",
  },
  HR_REVIEW: {
    label: "Chờ HR đánh giá",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60",
  },
  SHORTLISTED: {
    label: "Vào vòng phỏng vấn 2",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60",
  },
  OFFER: {
    label: "Nhận Offer",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/70 dark:text-emerald-200 dark:border-emerald-700",
  },
  REJECTED: {
    label: "Chưa phù hợp",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60",
  },
};

function getApplicationStatusMeta(rawStatus?: string) {
  const key = (rawStatus || "").trim().toUpperCase();
  if (APPLICATION_STATUS_STYLE_MAP[key]) {
    return APPLICATION_STATUS_STYLE_MAP[key];
  }
  return {
    label: rawStatus || "Đang xử lý",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  };
}

function formatMessageTime(iso?: string): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

const QUICK_PROMPTS = [
  { icon: FileCheck2, text: "Việc làm tôi đã ứng tuyển" },
  { icon: Briefcase, text: "Tìm việc Java/Python tại Hà Nội" },
  { icon: BookOpen, text: "Quy chế phỏng vấn AI và thang điểm STAR" },
  { icon: ShieldCheck, text: "Chính sách bảo mật dữ liệu và chống lừa đảo" },
  { icon: DollarSign, text: "Chính sách bảo hiểm PVI và thưởng tháng 13" },
];

function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isValidUUID(str: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

export default function FloatingChatWidget() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionId, setSessionId] = useState<string>("");
  const [hasNewMessage, setHasNewMessage] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Tự động đóng popup Chatbot AI khi người dùng mở Popup Tin nhắn trực tiếp
  useEffect(() => {
    const handleCloseChatbot = () => setIsOpen(false);
    window.addEventListener("smarthire:close-ai-chatbot", handleCloseChatbot);
    return () => window.removeEventListener("smarthire:close-ai-chatbot", handleCloseChatbot);
  }, []);

  // Khởi tạo session_id chuẩn UUID v4 từ localStorage hoặc tạo mới
  useEffect(() => {
    let sid = localStorage.getItem("smarthire_chat_session_id");
    if (!sid || !isValidUUID(sid)) {
      sid = generateUUID();
      localStorage.setItem("smarthire_chat_session_id", sid);
    }
    setSessionId(sid);

    // Nạp tin nhắn chào mặc định
    setMessages([
      {
        id: "welcome-msg",
        role: "assistant",
        content: `Xin chào! Tôi là **Trợ lý AI SmartHire**, sẵn sàng hỗ trợ bạn 24/7:\n\n` +
          `• 🔍 **Tìm kiếm việc làm CNTT** thực tế tại 12 quận Hà Nội\n` +
          `• 📑 **Quy chế phỏng vấn AI Socratic**, thang điểm STAR 100đ & tiêu chí Proctoring\n` +
          `• 🛡️ **Quy định sàn tuyển dụng**, cam kết chống lừa đảo & bảo vệ dữ liệu NĐ 13/2023\n` +
          `• 🎁 **Chính sách đãi ngộ**, BHXH 100%, bảo hiểm PVI & thưởng tháng 13-14\n\n` +
          `Bạn muốn tôi giúp gì hôm nay?`,
        created_at: new Date().toISOString(),
      },
    ]);
  }, []);

  // Cuộn tự động xuống dòng cuối
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isLoading]);

  // Focus input khi mở chat
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
      setHasNewMessage(false);
    }
  }, [isOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query || isLoading) return;

    // Đảm bảo luôn có session_id hợp lệ
    let currentSid = sessionId;
    if (!currentSid || !isValidUUID(currentSid)) {
      currentSid = generateUUID();
      setSessionId(currentSid);
      localStorage.setItem("smarthire_chat_session_id", currentSid);
    }

    const userMessage: Message = {
      id: "usr_" + Date.now(),
      role: "user",
      content: query,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) setInput("");
    setIsLoading(true);

    const botId = "bot_" + Date.now();
    const botCreatedAt = new Date().toISOString();
    // Thêm mới hoặc cập nhật bong bóng trả lời đang được stream.
    const upsertBotMessage = (patch: Partial<Message>) => {
      setMessages((prev) =>
        prev.some((m) => m.id === botId)
          ? prev.map((m) => (m.id === botId ? { ...m, ...patch } : m))
          : [...prev, { id: botId, role: "assistant", content: "", created_at: botCreatedAt, ...patch }]
      );
    };

    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const res = await fetch(`${getApiBaseUrl()}/chat/message/stream`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          session_id: currentSid,
          message: query,
        }),
      });

      if (!res.ok || !res.body) {
        const errorData = await res.json().catch(() => null);
        console.error("Chat API returned error:", res.status, errorData);
        throw new Error(`Chat API error: ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let streamed = "";
      let finished = false;

      while (!finished) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() || "";

        for (const block of blocks) {
          if (!block.startsWith("data: ")) continue;
          const event = JSON.parse(block.slice(6));
          if (event.type === "delta") {
            streamed += event.text;
            setIsStreaming(true);
            upsertBotMessage({ content: streamed });
          } else if (event.type === "reset") {
            streamed = "";
            upsertBotMessage({ content: "" });
          } else if (event.type === "done") {
            finished = true;
            upsertBotMessage({
              content: event.reply_text || "Xin lỗi, hiện tôi chưa thể phản hồi câu hỏi này.",
              ui_payload: event.ui_payload,
              citations: event.citations || [],
            });
          } else if (event.type === "error") {
            throw new Error("Chat stream error");
          }
        }
      }

      if (!finished) throw new Error("Chat stream ended early");

      if (!isOpen) {
        setHasNewMessage(true);
      }
    } catch (err) {
      console.error("Lỗi gửi tin nhắn chatbot:", err);
      upsertBotMessage({
        content: "⚠️ Đã xảy ra sự cố kết nối tới máy chủ AI SmartHire. Vui lòng thử lại sau giây lát.",
      });
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
    }
  };

  const handleResetSession = () => {
    const newSid = generateUUID();
    localStorage.setItem("smarthire_chat_session_id", newSid);
    setSessionId(newSid);
    setMessages([
      {
        id: "welcome-reset",
        role: "assistant",
        content: "Đã làm mới phiên trò chuyện. Tôi có thể hỗ trợ gì cho bạn?",
        created_at: new Date().toISOString(),
      },
    ]);
  };


  const handleCopyText = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(msgId);
      setTimeout(() => setCopiedId((prev) => (prev === msgId ? null : prev)), 1800);
    } catch {
      // Ignore clipboard errors in restricted contexts
    }
  };

  const formatSalary = (min?: number, max?: number) => {
    if (!min && !max) return "Thoả thuận";
    const toTr = (num: number) => (num >= 1000000 ? `${(num / 1000000).toFixed(0)} Tr` : `${num} Tr`);
    if (min && max) return `${toTr(min)} - ${toTr(max)}`;
    if (min) return `Từ ${toTr(min)}`;
    return `Tới ${toTr(max || 0)}`;
  };

  const isHiddenRoute =
    Boolean(pathname) &&
    (pathname.startsWith("/messages") ||
      pathname.startsWith("/interview") ||
      pathname.startsWith("/login") ||
      pathname.startsWith("/register"));

  if (isHiddenRoute) {
    return null;
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end">
      {/* Khung chat popup */}
      {isOpen && (
        <div
          className={`mb-4 max-w-[calc(100vw-24px)] max-h-[calc(100vh-108px)] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200/90 dark:border-slate-700/80 flex flex-col overflow-hidden transition-all duration-200 animate-in fade-in slide-in-from-bottom-5 ${
            isExpanded ? "w-[540px] h-[680px]" : "w-[390px] sm:w-[440px] h-[600px]"
          }`}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white px-4 py-3.5 flex items-center justify-between select-none shadow-sm">
            <div className="flex items-center gap-3">
              <div className="relative w-9 h-9 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center text-white ring-1 ring-white/30 shadow-inner">
                <Bot className="w-5 h-5" />
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-300 border-2 border-teal-700 rounded-full"></span>
              </div>
              <div>
                <div className="font-bold text-sm flex items-center gap-1.5 tracking-tight">
                  SmartHire AI Assistant
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-bold bg-white/20 text-white uppercase tracking-wider">
                    <Sparkles className="w-2.5 h-2.5 text-amber-200" />
                    Pro
                  </span>
                </div>
                <div className="text-[11px] text-emerald-50/90 flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
                  <span>Trực tuyến • Tra cứu việc làm & Hồ sơ AI</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setIsExpanded((prev) => !prev)}
                title={isExpanded ? "Thu gọn khung chat" : "Mở rộng khung chat"}
                className="hidden sm:inline-flex p-1.5 hover:bg-white/15 rounded-lg transition-colors text-white/85 hover:text-white"
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                onClick={handleResetSession}
                title="Làm mới phiên chat"
                className="p-1.5 hover:bg-white/15 rounded-lg transition-colors text-white/85 hover:text-white"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Đóng chat"
                className="p-1.5 hover:bg-white/15 rounded-lg transition-colors text-white/85 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body tin nhắn */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-slate-50/90 dark:bg-slate-950/90 text-slate-800 dark:text-slate-200 text-sm">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${msg.role === "user" ? "justify-end" : "justify-start items-start"}`}
              >
                {msg.role === "assistant" && (
                  <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shrink-0 mt-0.5 shadow-sm ring-2 ring-emerald-500/15">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div className={`min-w-0 ${msg.role === "user" ? "max-w-[82%]" : "flex-1 max-w-[88%]"} space-y-2.5`}>
                  <div
                    className={`group relative px-3.5 py-3 rounded-2xl transition-shadow ${
                      msg.role === "user"
                        ? "bg-gradient-to-br from-emerald-600 to-teal-600 text-white rounded-br-sm shadow-sm"
                        : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700/70 rounded-tl-sm shadow-xs"
                    }`}
                  >
                    {/* Nội dung Markdown định dạng chuẩn */}
                    <ChatMarkdown content={msg.content} variant={msg.role} />

                    {/* Citations nguồn nếu có */}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-700/70 space-y-1.5">
                        <div className="text-[11px] font-semibold flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Nguồn tham khảo ({msg.citations.length})</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citations.map((c, i) => {
                            const citationText =
                              typeof c === "string"
                                ? c
                                : c.title
                                ? `${c.title}${c.document_name ? ` (${c.document_name})` : ""}`
                                : JSON.stringify(c);
                            return (
                              <span
                                key={i}
                                title={citationText}
                                className="inline-flex items-center max-w-full px-2 py-0.5 rounded-md text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700 truncate"
                              >
                                {citationText}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Thanh meta nhỏ dưới bubble: thời gian + copy */}
                    <div
                      className={`mt-2 flex items-center justify-between text-[10px] ${
                        msg.role === "user"
                          ? "text-emerald-100/80 justify-end"
                          : "text-slate-400 dark:text-slate-500"
                      }`}
                    >
                      <span>{formatMessageTime(msg.created_at)}</span>
                      {msg.role === "assistant" && (
                        <button
                          type="button"
                          onClick={() => handleCopyText(msg.id, msg.content)}
                          title="Sao chép nội dung"
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-all"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-500" />
                              <span className="text-emerald-600 dark:text-emerald-400">Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Render UI Payload: JOB_CARDS */}
                  {msg.ui_payload && msg.ui_payload.type === "JOB_CARDS" && (
                    (() => {
                      const jobList = (msg.ui_payload.jobs || msg.ui_payload.data || []) as JobCard[];
                      if (!jobList || jobList.length === 0) return null;
                      return (
                        <div className="space-y-2 pt-0.5">
                          <div className="text-[11.5px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 px-1">
                            <Briefcase className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Việc làm phù hợp ({jobList.length})</span>
                          </div>
                          {jobList.map((job) => (
                            <div
                              key={job.id}
                              className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-3.5 shadow-xs hover:border-emerald-400 dark:hover:border-emerald-500 hover:shadow-md transition-all group"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <Link
                                  href={`/jobs/${job.id}`}
                                  className="font-bold text-slate-900 dark:text-white text-[13px] leading-snug line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors"
                                >
                                  {job.title}
                                </Link>
                                {job.level && (
                                  <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700">
                                    {job.level}
                                  </span>
                                )}
                              </div>

                              <div className="text-[11.5px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1.5">
                                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="truncate font-medium">{job.company_name}</span>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
                                {(job.district_hanoi || job.district) && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                                    {job.district_hanoi || job.district}
                                  </span>
                                )}
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-200/60 dark:border-emerald-800/50">
                                  {typeof job.salary === "string" ? job.salary : formatSalary(job.salary_min, job.salary_max)}
                                </span>
                                {job.work_mode && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-medium">
                                    {job.work_mode}
                                  </span>
                                )}
                              </div>

                              {job.skills && job.skills.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2.5">
                                  {job.skills.slice(0, 4).map((s, idx) => (
                                    <span
                                      key={idx}
                                      className="text-[10.5px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-slate-700/60"
                                    >
                                      {s}
                                    </span>
                                  ))}
                                  {job.skills.length > 4 && (
                                    <span className="text-[10.5px] text-slate-400 px-1 py-0.5">
                                      +{job.skills.length - 4}
                                    </span>
                                  )}
                                </div>
                              )}

                              <Link
                                href={`/jobs/${job.id}`}
                                className="mt-3 inline-flex items-center justify-center w-full text-[11.5px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white dark:hover:bg-emerald-600 dark:hover:text-white py-2 rounded-xl border border-emerald-200/60 dark:border-emerald-800/50 transition-colors"
                              >
                                Xem chi tiết &amp; Ứng tuyển
                                <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                              </Link>
                            </div>
                          ))}
                        </div>
                      );
                    })()
                  )}

                  {/* Render UI Payload: APPLICATION_STATUS */}
                  {msg.ui_payload && msg.ui_payload.type === "APPLICATION_STATUS" && (
                    (() => {
                      const appList = (msg.ui_payload.applications || msg.ui_payload.data || []) as ApplicationStatusCard[];
                      if (!appList || appList.length === 0) return null;
                      return (
                        <div className="space-y-2 pt-0.5">
                          <div className="text-[11.5px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 px-1">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Hồ sơ đã ứng tuyển ({appList.length})</span>
                          </div>
                          {appList.map((app, idx) => {
                            const statusMeta = getApplicationStatusMeta(app.status);
                            const companyName = app.company || app.company_name || "Doanh nghiệp SmartHire";
                            const submittedDate = app.submitted_at || app.applied_at;
                            const jobUrl = app.job_id ? `/jobs/${app.job_id}` : "";

                            return (
                              <div
                                key={app.job_id || idx}
                                className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-3.5 shadow-xs hover:border-emerald-400 dark:hover:border-emerald-500 hover:shadow-md transition-all group"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  {jobUrl ? (
                                    <Link
                                      href={jobUrl}
                                      className="font-bold text-slate-900 dark:text-white text-[13px] leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors"
                                    >
                                      {app.job_title}
                                    </Link>
                                  ) : (
                                    <div className="font-bold text-slate-900 dark:text-white text-[13px] leading-snug">
                                      {app.job_title}
                                    </div>
                                  )}
                                  <span
                                    className={`shrink-0 text-[10.5px] px-2.5 py-0.5 rounded-full font-semibold border ${statusMeta.badgeClass}`}
                                  >
                                    {statusMeta.label}
                                  </span>
                                </div>

                                <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
                                  <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  <span className="truncate font-medium">{companyName}</span>
                                </div>

                                <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                                  <div className="flex items-center gap-3">
                                    {app.score && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-bold border border-amber-200/60 dark:border-amber-800/50">
                                        <Sparkles className="w-3 h-3 text-amber-500" />
                                        AI Match: {app.score}
                                      </span>
                                    )}
                                    {submittedDate && (
                                      <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                                        <Clock className="w-3 h-3" />
                                        {submittedDate}
                                      </span>
                                    )}
                                  </div>

                                  {jobUrl && (
                                    <Link
                                      href={jobUrl}
                                      className="inline-flex items-center gap-0.5 font-semibold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
                                    >
                                      <span>Xem JD</span>
                                      <ChevronRight className="w-3 h-3" />
                                    </Link>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()
                  )}
                </div>
              </div>
            ))}


            {/* Indicator bot đang trả lời */}
            {isLoading && !isStreaming && (
              <div className="flex gap-2.5 items-center">
                <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shrink-0 shadow-sm animate-pulse">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 px-4 py-2.5 rounded-2xl rounded-tl-sm shadow-xs flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-bounce [animation-delay:-0.3s]"></div>
                  <div className="w-2 h-2 rounded-full bg-teal-500 animate-bounce [animation-delay:-0.15s]"></div>
                  <div className="w-2 h-2 rounded-full bg-cyan-500 animate-bounce"></div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">SmartHire AI đang phân tích...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts Gợi ý */}
          {messages.length <= 2 && (
            <div className="px-3 py-2 bg-slate-100/90 dark:bg-slate-900/95 border-t border-slate-200/80 dark:border-slate-800 flex gap-1.5 overflow-x-auto no-scrollbar">
              {QUICK_PROMPTS.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(item.text)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-full border border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400 whitespace-nowrap transition-colors shadow-2xs"
                >
                  <item.icon className="w-3 h-3 text-emerald-500 shrink-0" />
                  {item.text}
                </button>
              ))}
            </div>
          )}

          {/* Input Footer */}
          <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="Hỏi về đơn đã nộp, việc làm IT, quy chế..."
              className="flex-1 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-[13px] px-3.5 py-2.5 rounded-xl border border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-950 focus:outline-none transition-all placeholder:text-slate-400"
            />
            <button
              onClick={() => handleSendMessage()}
              disabled={!input.trim() || isLoading}
              className={`p-2.5 rounded-xl transition-all ${
                input.trim() && !isLoading
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md hover:opacity-95 active:scale-95"
                  : "bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Nút Icon Tròn kích hoạt Chatbot AI ở góc dưới bên phải */}
      <button
        type="button"
        aria-label={isOpen ? "Đóng Trợ lý SmartHire AI" : "Mở Trợ lý SmartHire AI"}
        onClick={() =>
          setIsOpen((prev) => {
            const next = !prev;
            if (next) {
              window.dispatchEvent(new Event("smarthire:close-message-popup"));
            }
            return next;
          })
        }
        className="relative group w-[52px] h-[52px] flex items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 via-teal-600 to-cyan-600 hover:from-emerald-600 hover:via-teal-700 hover:to-cyan-700 text-white shadow-lg shadow-emerald-600/25 hover:shadow-xl hover:shadow-emerald-600/35 ring-4 ring-white/80 transition-all duration-200 hover:scale-105 active:scale-95 select-none cursor-pointer"
      >
        {/* Tooltip sang trọng hiện khi hover */}
        <span className="pointer-events-none absolute right-[62px] whitespace-nowrap rounded-xl bg-slate-900/90 px-3 py-1.5 text-[11px] font-semibold text-white opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 shadow-lg">
          {isOpen ? "Đóng trợ lý AI" : "Trợ lý SmartHire AI"}
        </span>

        {isOpen ? (
          <X className="w-5 h-5 transition-transform duration-200" />
        ) : (
          <div className="relative flex items-center justify-center">
            <Bot className="w-6 h-6 transition-transform duration-200 group-hover:scale-110" />
            <Sparkles className="w-3 h-3 text-amber-300 absolute -top-1.5 -right-1.5 drop-shadow-xs" />
          </div>
        )}

        {/* Chấm đỏ báo tin mới khi widget đang đóng */}
        {!isOpen && hasNewMessage && (
          <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-500 ring-2 ring-white"></span>
          </span>
        )}
      </button>
    </div>
  );
}
