"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import { fetchApi, getApiBaseUrl } from "@/lib/api";
import {
  Send,
  Search,
  MessageCircle,
  Check,
  CheckCheck,
  Briefcase,
  Building2,
  ExternalLink,
  Sparkles,
  Wifi,
  WifiOff,
  ArrowLeft,
  Calendar,
} from "lucide-react";

interface ConversationItem {
  id: string;
  company_id: string;
  company_name: string;
  company_logo?: string | null;
  recruiter_id: string;
  recruiter_name: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  candidate_headline?: string | null;
  job_id?: string | null;
  job_title?: string | null;
  application_id?: string | null;
  partner_name: string;
  partner_subtitle: string;
  partner_avatar_url?: string | null;
  partner_role: "RECRUITER" | "CANDIDATE";
  last_message_preview: string;
  last_message_at: string;
  unread_count: number;
}

interface MessageItem {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: "RECRUITER" | "CANDIDATE";
  content: string;
  message_type: string;
  metadata_json?: Record<string, any>;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

const RECRUITER_QUICK_REPLIES = [
  "Chào bạn, cảm ơn bạn đã quan tâm vị trí tuyển dụng tại công ty chúng tôi!",
  "Hồ sơ của bạn rất phù hợp. Bạn có thể chia sẻ khung giờ thuận tiện để trao đổi phỏng vấn không?",
  "Bạn vui lòng kiểm tra lịch mời phỏng vấn AI / phỏng vấn chuyên môn trên SmartHire nhé.",
];

const CANDIDATE_QUICK_REPLIES = [
  "Chào anh/chị HR, em cảm ơn anh/chị đã xem hồ sơ của em ạ!",
  "Em rất quan tâm vị trí này và sẵn sàng trao đổi phỏng vấn trong tuần này ạ.",
  "Anh/chị có thể chia sẻ thêm về quy trình phỏng vấn và tech stack của team không ạ?",
];

function formatShortTime(iso?: string | null): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const now = new Date();
    const sameDay =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    if (sameDay) {
      return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
  } catch {
    return "";
  }
}

function formatMessageTimestamp(iso?: string | null): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function MessagesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialConvId = searchParams.get("conversation");

  const [currentUser, setCurrentUser] = useState<{ id: string; full_name: string; role: string } | null>(null);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(initialConvId);
  const [activeConversation, setActiveConversation] = useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(Boolean(initialConvId));

  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const activeConvIdRef = useRef<string | null>(initialConvId);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef<number>(0);

  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);

  // Kiểm tra đăng nhập
  useEffect(() => {
    const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
    if (!token) {
      router.push("/login?redirect=/messages");
      return;
    }
    fetchApi("/auth/me")
      .then((res) => {
        const u = res?.data || res;
        if (u?.id) {
          setCurrentUser({ id: String(u.id), full_name: u.full_name || "Người dùng", role: u.role || "CANDIDATE" });
        }
      })
      .catch(() => {
        router.push("/login?redirect=/messages");
      });
  }, [router]);

  const loadConversations = useCallback(
    async (kw: string = "") => {
      try {
        const query = kw.trim() ? `?search=${encodeURIComponent(kw.trim())}` : "";
        const res = await fetchApi(`/messages/conversations${query}`);
        const list: ConversationItem[] = res?.data?.items || [];
        setConversations(list);

        setActiveConvId((prev) => {
          if (prev && list.some((c) => c.id === prev)) return prev;
          if (initialConvId && list.some((c) => c.id === initialConvId)) return initialConvId;
          return list.length > 0 ? list[0].id : null;
        });
      } catch (err) {
        console.error("Không tải được danh sách hội thoại:", err);
      } finally {
        setLoadingList(false);
      }
    },
    [initialConvId]
  );

  useEffect(() => {
    if (!currentUser) return;
    loadConversations(searchQuery);
  }, [currentUser, searchQuery, loadConversations]);

  const markAsRead = useCallback(async (convId: string) => {
    try {
      await fetchApi(`/messages/conversations/${convId}/read`, { method: "POST" });
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c))
      );
      window.dispatchEvent(new Event("smarthire:unread-updated"));
    } catch {
      // ignore
    }
  }, []);

  const loadMessages = useCallback(
    async (convId: string) => {
      setLoadingMessages(true);
      try {
        const res = await fetchApi(`/messages/conversations/${convId}`);
        const conv: ConversationItem | null = res?.data?.conversation || null;
        const msgs: MessageItem[] = res?.data?.messages || [];
        if (conv) setActiveConversation(conv);
        setMessages(msgs);
        if (conv && conv.unread_count > 0) {
          markAsRead(convId);
        }
      } catch (err) {
        console.error("Không tải được tin nhắn:", err);
      } finally {
        setLoadingMessages(false);
      }
    },
    [markAsRead]
  );

  useEffect(() => {
    if (!currentUser || !activeConvId) {
      setActiveConversation(null);
      setMessages([]);
      return;
    }
    loadMessages(activeConvId);
  }, [currentUser, activeConvId, loadMessages]);

  // Cuộn mượt xuống tin nhắn mới nhất
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, partnerTyping]);

  // Kết nối WebSocket realtime
  useEffect(() => {
    if (!currentUser) return;
    const token = localStorage.getItem("smarthire_access_token");
    if (!token) return;

    let closedByUnmount = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    const connectWs = () => {
      const apiBase = getApiBaseUrl();
      const wsUrl = apiBase.replace(/^http/i, "ws") + `/messages/ws?token=${encodeURIComponent(token)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        pingTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "PING" }));
          }
        }, 25000);
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === "NEW_MESSAGE" && payload.message) {
            const incoming: MessageItem = payload.message;
            const convId: string = payload.conversation_id;

            // Cập nhật danh sách hội thoại bên trái
            setConversations((prev) => {
              const idx = prev.findIndex((c) => c.id === convId);
              if (idx === -1) {
                loadConversations(searchQuery);
                return prev;
              }
              const updated = {
                ...prev[idx],
                last_message_preview: payload.last_message_preview || incoming.content,
                last_message_at: payload.last_message_at || incoming.created_at,
                unread_count:
                  activeConvIdRef.current === convId || incoming.sender_id === currentUser.id
                    ? prev[idx].unread_count
                    : (prev[idx].unread_count || 0) + 1,
              };
              const rest = prev.filter((c) => c.id !== convId);
              return [updated, ...rest];
            });

            // Nếu đang mở đúng cuộc hội thoại này -> chèn tin nhắn realtime
            if (activeConvIdRef.current === convId) {
              setPartnerTyping(false);
              setMessages((prev) => {
                if (prev.some((m) => m.id === incoming.id)) return prev;
                return [...prev, incoming];
              });
              if (incoming.sender_id !== currentUser.id) {
                markAsRead(convId);
              }
            } else if (incoming.sender_id !== currentUser.id) {
              window.dispatchEvent(new Event("smarthire:unread-updated"));
            }
          } else if (payload.type === "MESSAGES_READ" && payload.conversation_id === activeConvIdRef.current) {
            setMessages((prev) =>
              prev.map((m) =>
                m.sender_id === currentUser.id ? { ...m, is_read: true, read_at: payload.read_at } : m
              )
            );
          } else if (
            payload.type === "TYPING" &&
            payload.conversation_id === activeConvIdRef.current &&
            payload.sender_id !== currentUser.id
          ) {
            setPartnerTyping(true);
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = setTimeout(() => setPartnerTyping(false), 2500);
          }
        } catch {
          // ignore invalid JSON
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (pingTimer) clearInterval(pingTimer);
        if (!closedByUnmount) {
          reconnectTimer = setTimeout(connectWs, 3500);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connectWs();

    return () => {
      closedByUnmount = true;
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [currentUser, loadConversations, markAsRead, searchQuery]);

  const sendTypingSignal = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !activeConversation || !currentUser) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1500) return;
    lastTypingSentRef.current = now;
    const recipientId =
      currentUser.id === activeConversation.recruiter_id
        ? activeConversation.candidate_id
        : activeConversation.recruiter_id;
    wsRef.current.send(
      JSON.stringify({
        type: "TYPING",
        conversation_id: activeConversation.id,
        recipient_id: recipientId,
      })
    );
  };

  const handleSend = async (customText?: string) => {
    const textToSend = (customText !== undefined ? customText : draft).trim();
    if (!textToSend || !activeConvId || sending) return;

    setSending(true);
    try {
      const res = await fetchApi(`/messages/conversations/${activeConvId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: textToSend, message_type: "TEXT" }),
      });
      const created: MessageItem | undefined = res?.data;
      if (created) {
        setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
        setConversations((prev) => {
          const idx = prev.findIndex((c) => c.id === activeConvId);
          if (idx === -1) return prev;
          const updated = {
            ...prev[idx],
            last_message_preview: created.content.slice(0, 160),
            last_message_at: created.created_at,
          };
          return [updated, ...prev.filter((c) => c.id !== activeConvId)];
        });
      }
      if (customText === undefined) setDraft("");
    } catch (err: any) {
      alert(err?.message || "Không thể gửi tin nhắn. Vui lòng thử lại.");
    } finally {
      setSending(false);
    }
  };

  const quickReplies =
    currentUser?.role === "RECRUITER" ? RECRUITER_QUICK_REPLIES : CANDIDATE_QUICK_REPLIES;

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f5f7]">
      <Navbar />

      <main className="flex-1 w-full px-3 sm:px-6 lg:px-10 py-4 flex flex-col">
        <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[calc(100vh-110px)] max-h-[calc(100vh-100px)]">
          {/* CỘT TRÁI: DANH SÁCH HỘI THOẠI */}
          <aside
            className={`lg:col-span-4 xl:col-span-3 border-r border-slate-200 flex flex-col bg-white min-h-0 ${
              mobileShowChat ? "hidden lg:flex" : "flex"
            }`}
          >
            <div className="p-4 border-b border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#00b14f] flex items-center justify-center">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <h1 className="text-sm font-extrabold text-slate-900">Hộp thư SmartHire</h1>
                    <p className="text-[11px] text-slate-500">
                      {currentUser?.role === "RECRUITER"
                        ? "Trao đổi trực tiếp với Ứng viên"
                        : "Kết nối trực tiếp với Nhà tuyển dụng"}
                    </p>
                  </div>
                </div>
                <span
                  title={wsConnected ? "Đang kết nối realtime" : "Đang kết nối lại..."}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    wsConnected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                  {wsConnected ? "Live" : "Sync"}
                </span>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm ứng viên, công ty, vị trí..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:border-[#00b14f]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loadingList ? (
                <div className="p-8 text-center text-xs text-slate-400">Đang tải cuộc hội thoại...</div>
              ) : conversations.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <MessageCircle className="w-10 h-10 text-slate-200 mx-auto" />
                  <p className="text-xs font-semibold text-slate-600">Chưa có cuộc hội thoại nào</p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {currentUser?.role === "RECRUITER"
                      ? "Hãy vào mục Quản lý ứng viên hoặc Kho ứng viên (Talent Pool) và bấm 'Nhắn tin' để bắt đầu trao đổi."
                      : "Bạn có thể bấm nút 'OMess' hoặc 'Nhắn tin' ở bất kỳ tin tuyển dụng nào để trò chuyện với Nhà tuyển dụng."}
                  </p>
                </div>
              ) : (
                conversations.map((conv) => {
                  const isActive = conv.id === activeConvId;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => {
                        setActiveConvId(conv.id);
                        setMobileShowChat(true);
                        router.replace(`/messages?conversation=${conv.id}`, { scroll: false });
                      }}
                      className={`w-full text-left p-3.5 transition-colors flex items-start gap-3 ${
                        isActive ? "bg-emerald-50/70 border-l-4 border-[#00b14f]" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-800 font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden border border-slate-200/70">
                        {conv.partner_avatar_url ? (
                          <img
                            src={conv.partner_avatar_url}
                            alt={conv.partner_name}
                            className="w-full h-full object-contain bg-white p-1"
                          />
                        ) : (
                          conv.partner_name.charAt(0).toUpperCase()
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs truncate ${
                              conv.unread_count > 0 ? "font-extrabold text-slate-900" : "font-bold text-slate-800"
                            }`}
                          >
                            {conv.partner_name}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatShortTime(conv.last_message_at)}
                          </span>
                        </div>

                        {conv.job_title && (
                          <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded max-w-full truncate">
                            <Briefcase className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{conv.job_title}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <p
                            className={`text-[11px] truncate ${
                              conv.unread_count > 0 ? "text-slate-900 font-semibold" : "text-slate-500"
                            }`}
                          >
                            {conv.last_message_preview || "Bắt đầu cuộc trò chuyện..."}
                          </p>
                          {conv.unread_count > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#00b14f] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                              {conv.unread_count > 99 ? "99+" : conv.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* CỘT PHẢI: KHUNG CHAT CHI TIẾT */}
          <section
            className={`lg:col-span-8 xl:col-span-9 flex flex-col bg-slate-50/40 min-h-0 ${
              mobileShowChat ? "flex" : "hidden lg:flex"
            }`}
          >
            {!activeConversation ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#00b14f] flex items-center justify-center">
                  <MessageCircle className="w-8 h-8" />
                </div>
                <h2 className="text-base font-bold text-slate-800">Chọn một cuộc hội thoại để nhắn tin</h2>
                <p className="text-xs text-slate-500 max-w-sm">
                  Mọi trao đổi giữa Nhà tuyển dụng và Ứng viên được đồng bộ thời gian thực và lưu trữ an toàn theo từng vị trí tuyển dụng.
                </p>
              </div>
            ) : (
              <>
                {/* Header cuộc hội thoại */}
                <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>

                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden border border-slate-200/70">
                      {activeConversation.partner_avatar_url ? (
                        <img
                          src={activeConversation.partner_avatar_url}
                          alt={activeConversation.partner_name}
                          className="w-full h-full object-contain bg-white p-1"
                        />
                      ) : (
                        activeConversation.partner_name.charAt(0).toUpperCase()
                      )}
                    </div>

                    <div className="min-w-0">
                      <h2 className="text-sm font-extrabold text-slate-900 truncate">
                        {activeConversation.partner_name}
                      </h2>
                      <p className="text-[11px] text-slate-500 truncate">
                        {activeConversation.partner_subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {activeConversation.job_id && (
                      <Link
                        href={`/jobs/${activeConversation.job_id}`}
                        className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition-colors max-w-[240px]"
                      >
                        <Briefcase className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{activeConversation.job_title || "Xem vị trí"}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </Link>
                    )}
                    {currentUser?.role !== "RECRUITER" && activeConversation.company_id && (
                      <Link
                        href={`/companies/${activeConversation.company_id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#00b14f] text-slate-700 hover:text-[#00b14f] text-xs font-semibold transition-colors"
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Trang công ty</span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Luồng tin nhắn */}
                <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3">
                  {loadingMessages ? (
                    <div className="py-12 text-center text-xs text-slate-400">Đang tải lịch sử tin nhắn...</div>
                  ) : messages.length === 0 ? (
                    <div className="py-12 text-center space-y-2">
                      <p className="text-xs font-semibold text-slate-600">
                        Chưa có tin nhắn nào trong cuộc hội thoại này.
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Chọn một gợi ý nhanh bên dưới hoặc nhập lời chào để bắt đầu trao đổi ngay!
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine = currentUser?.id === msg.sender_id;
                      const isInvite = msg.message_type === "INTERVIEW_INVITE";
                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 shadow-2xs space-y-1 ${
                              isMine
                                ? "bg-[#00b14f] text-white rounded-br-sm"
                                : "bg-white text-slate-800 border border-slate-200/80 rounded-bl-sm"
                            }`}
                          >
                            {isInvite && (
                              <div
                                className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md mb-1 ${
                                  isMine ? "bg-white/20 text-white" : "bg-indigo-50 text-indigo-700"
                                }`}
                              >
                                <Calendar className="w-3 h-3" />
                                Lời mời phỏng vấn
                              </div>
                            )}
                            <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                              {msg.content}
                            </p>
                            <div
                              className={`flex items-center justify-end gap-1 text-[10px] ${
                                isMine ? "text-emerald-100" : "text-slate-400"
                              }`}
                            >
                              <span>{formatMessageTimestamp(msg.created_at)}</span>
                              {isMine &&
                                (msg.is_read ? (
                                  <span className="inline-flex items-center gap-0.5 font-semibold" title="Đã xem">
                                    <CheckCheck className="w-3.5 h-3.5" />
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5" title="Đã gửi">
                                    <Check className="w-3.5 h-3.5" />
                                  </span>
                                ))}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {partnerTyping && (
                    <div className="flex justify-start">
                      <div className="px-3.5 py-2 rounded-2xl bg-white border border-slate-200 text-[11px] text-slate-500 italic flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-bounce" />
                        <span>{activeConversation.partner_name} đang nhập tin nhắn...</span>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Gợi ý trả lời nhanh + Ô nhập tin nhắn */}
                <div className="bg-white border-t border-slate-200 px-4 sm:px-6 py-3 space-y-2.5">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <Sparkles className="w-3.5 h-3.5 text-[#00b14f] shrink-0" />
                    {quickReplies.map((qr, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setDraft(qr)}
                        className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-600 transition-colors whitespace-nowrap shrink-0 border border-slate-200/60"
                      >
                        {qr.length > 52 ? `${qr.slice(0, 52)}...` : qr}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSend();
                    }}
                    className="flex items-end gap-2.5"
                  >
                    <textarea
                      rows={1}
                      value={draft}
                      onChange={(e) => {
                        setDraft(e.target.value);
                        sendTypingSignal();
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSend();
                        }
                      }}
                      placeholder="Nhập tin nhắn... (Enter để gửi, Shift+Enter để xuống dòng)"
                      className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#00b14f] focus:outline-none px-3.5 py-2.5 text-xs sm:text-sm max-h-32"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim() || sending}
                      className="px-4 py-2.5 rounded-xl bg-[#00b14f] hover:bg-[#009b44] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      <span>Gửi</span>
                    </button>
                  </form>
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#f4f5f7] text-sm text-slate-500">
          Đang tải hộp thư tin nhắn...
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
