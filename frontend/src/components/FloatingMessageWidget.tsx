"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MessageCircle,
  X,
  ArrowLeft,
  Send,
  Search,
  Maximize2,
  Check,
  CheckCheck,
  Briefcase,
  Wifi,
  Calendar,
} from "lucide-react";
import { fetchApi, getApiBaseUrl } from "@/lib/api";

interface AuthUser {
  id: string;
  full_name: string;
  role: string;
}

interface ConversationSummary {
  id: string;
  company_id: string;
  company_name: string;
  recruiter_id: string;
  candidate_id: string;
  job_id?: string | null;
  job_title?: string | null;
  partner_name: string;
  partner_subtitle: string;
  partner_avatar_url?: string | null;
  last_message_preview: string;
  last_message_at: string;
  unread_count: number;
}

interface DirectMsg {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_role: string;
  content: string;
  message_type: string;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

function formatCompactTime(iso?: string | null): string {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    if (isToday) {
      return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    }
    return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" });
  } catch {
    return "";
  }
}

const ConversationRow = memo(function ConversationRow({
  conv,
  onSelect,
}: {
  conv: ConversationSummary;
  onSelect: (conv: ConversationSummary) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(conv)}
      className={`w-full text-left px-3.5 py-3 flex items-start gap-2.5 transition-colors border-b border-slate-100 hover:bg-emerald-50/50 cursor-pointer ${
        conv.unread_count > 0 ? "bg-emerald-50/35" : "bg-white"
      }`}
    >
      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden border border-slate-200/70">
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
            {formatCompactTime(conv.last_message_at)}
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
            {conv.last_message_preview || "Bắt đầu trò chuyện..."}
          </p>
          {conv.unread_count > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
              {conv.unread_count > 99 ? "99+" : conv.unread_count}
            </span>
          )}
        </div>
      </div>
    </button>
  );
});

const MessageBubble = memo(function MessageBubble({
  msg,
  isMine,
}: {
  msg: DirectMsg;
  isMine: boolean;
}) {
  const isInvite = msg.message_type === "INTERVIEW_INVITE";
  return (
    <div className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[82%] rounded-2xl px-3 py-2 shadow-2xs space-y-1 ${
          isMine
            ? "bg-[#00b14f] text-white rounded-br-sm"
            : "bg-white text-slate-800 border border-slate-200/80 rounded-bl-sm"
        }`}
      >
        {isInvite && (
          <div
            className={`inline-flex items-center gap-1 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
              isMine ? "bg-white/20 text-white" : "bg-indigo-50 text-indigo-700"
            }`}
          >
            <Calendar className="w-2.5 h-2.5" />
            Lời mời phỏng vấn
          </div>
        )}
        <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">{msg.content}</p>
        <div
          className={`flex items-center justify-end gap-1 text-[9px] ${
            isMine ? "text-emerald-100" : "text-slate-400"
          }`}
        >
          <span>{formatCompactTime(msg.created_at)}</span>
          {isMine &&
            (msg.is_read ? (
              <CheckCheck className="w-3 h-3" />
            ) : (
              <Check className="w-3 h-3" />
            ))}
        </div>
      </div>
    </div>
  );
});

export default function FloatingMessageWidget() {
  const pathname = usePathname();

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [activeConv, setActiveConv] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<DirectMsg[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const isOpenRef = useRef(false);
  const activeConvIdRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef(0);

  // Ẩn nút nổi trên các trang không cần thiết (đã ở trang /messages toàn màn hình hoặc đang phỏng vấn/đăng nhập)
  const isHiddenRoute = useMemo(() => {
    if (!pathname) return false;
    return (
      pathname.startsWith("/messages") ||
      pathname.startsWith("/interview") ||
      pathname.startsWith("/login") ||
      pathname.startsWith("/register")
    );
  }, [pathname]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    activeConvIdRef.current = activeConv?.id || null;
  }, [activeConv]);

  // Đồng bộ trạng thái đăng nhập (chỉ bật cho CANDIDATE và RECRUITER)
  const syncAuthUser = useCallback(() => {
    if (typeof window === "undefined") return;
    const token = localStorage.getItem("smarthire_access_token");
    const userStr = localStorage.getItem("smarthire_user");
    if (!token || !userStr) {
      setCurrentUser(null);
      setUnreadTotal(0);
      setIsOpen(false);
      return;
    }
    try {
      const parsed = JSON.parse(userStr);
      if (parsed?.id && (parsed.role === "CANDIDATE" || parsed.role === "RECRUITER")) {
        setCurrentUser({
          id: String(parsed.id),
          full_name: parsed.full_name || "Người dùng",
          role: parsed.role,
        });
      } else {
        setCurrentUser(null);
      }
    } catch {
      setCurrentUser(null);
    }
  }, []);

  useEffect(() => {
    syncAuthUser();
    window.addEventListener("auth_state_change", syncAuthUser);
    window.addEventListener("storage", syncAuthUser);
    return () => {
      window.removeEventListener("auth_state_change", syncAuthUser);
      window.removeEventListener("storage", syncAuthUser);
    };
  }, [syncAuthUser]);

  // Đóng popup tin nhắn khi Chatbot AI mở để tránh đè nhau
  useEffect(() => {
    const handleCloseSelf = () => setIsOpen(false);
    window.addEventListener("smarthire:close-message-popup", handleCloseSelf);
    return () => window.removeEventListener("smarthire:close-message-popup", handleCloseSelf);
  }, []);

  const fetchUnreadCount = useCallback(async () => {
    if (!currentUser) return;
    try {
      const res = await fetchApi("/messages/unread-count");
      const count = Number(res?.data?.total_unread ?? 0);
      setUnreadTotal(count);
    } catch {
      // ignore transient errors
    }
  }, [currentUser]);

  const fetchConversations = useCallback(async () => {
    if (!currentUser) return;
    setLoadingList(true);
    try {
      const res = await fetchApi("/messages/conversations");
      const list: ConversationSummary[] = res?.data?.items || [];
      setConversations(list);
      if (typeof res?.data?.total_unread === "number") {
        setUnreadTotal(res.data.total_unread);
      }
    } catch {
      // ignore
    } finally {
      setLoadingList(false);
    }
  }, [currentUser]);

  const markConversationRead = useCallback(async (convId: string) => {
    try {
      const res = await fetchApi(`/messages/conversations/${convId}/read`, { method: "POST" });
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c))
      );
      if (typeof res?.data?.total_unread === "number") {
        setUnreadTotal(res.data.total_unread);
      }
      window.dispatchEvent(new Event("smarthire:unread-updated"));
    } catch {
      // ignore
    }
  }, []);

  const openConversation = useCallback(
    async (conv: ConversationSummary) => {
      setActiveConv(conv);
      setPartnerTyping(false);
      setLoadingMsgs(true);
      try {
        const res = await fetchApi(`/messages/conversations/${conv.id}?limit=60`);
        const msgs: DirectMsg[] = res?.data?.messages || [];
        const freshConv: ConversationSummary | undefined = res?.data?.conversation;
        if (freshConv) setActiveConv(freshConv);
        setMessages(msgs);
        if ((freshConv?.unread_count ?? conv.unread_count) > 0) {
          markConversationRead(conv.id);
        }
      } catch {
        setMessages([]);
      } finally {
        setLoadingMsgs(false);
      }
    },
    [markConversationRead]
  );

  // Tải số tin chưa đọc ban đầu & lắng nghe sự kiện đồng bộ từ /messages hoặc Navbar
  useEffect(() => {
    if (!currentUser || isHiddenRoute) return;
    fetchUnreadCount();
    const handleSync = () => fetchUnreadCount();
    window.addEventListener("smarthire:unread-updated", handleSync);
    return () => window.removeEventListener("smarthire:unread-updated", handleSync);
  }, [currentUser, isHiddenRoute, fetchUnreadCount]);

  // Khi mở popup -> tải danh sách hội thoại mới nhất
  useEffect(() => {
    if (isOpen && currentUser) {
      fetchConversations();
    }
  }, [isOpen, currentUser, fetchConversations]);

  // Cuộn mượt xuống tin mới nhất trong popup
  useEffect(() => {
    if (isOpen && activeConv) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, partnerTyping, isOpen, activeConv]);

  // WebSocket Real-time nhận NEW_MESSAGE, MESSAGES_READ, TYPING cho badge & popup
  useEffect(() => {
    if (!currentUser || isHiddenRoute) return;
    const token = localStorage.getItem("smarthire_access_token");
    if (!token) return;

    let unmounted = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    const connect = () => {
      const wsUrl =
        getApiBaseUrl().replace(/^http/i, "ws") +
        `/messages/ws?token=${encodeURIComponent(token)}`;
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
            const incoming: DirectMsg = payload.message;
            const convId: string = payload.conversation_id;
            const isFromPartner = incoming.sender_id !== currentUser.id;
            const viewingThisConv = isOpenRef.current && activeConvIdRef.current === convId;

            if (isFromPartner && !viewingThisConv) {
              setUnreadTotal((prev) => prev + 1);
              window.dispatchEvent(new Event("smarthire:unread-updated"));
            }

            // Cập nhật danh sách hội thoại trong popup nếu đã tải
            setConversations((prev) => {
              const idx = prev.findIndex((c) => c.id === convId);
              if (idx === -1) {
                if (isOpenRef.current) fetchConversations();
                return prev;
              }
              const updated: ConversationSummary = {
                ...prev[idx],
                last_message_preview: payload.last_message_preview || incoming.content,
                last_message_at: payload.last_message_at || incoming.created_at,
                unread_count:
                  isFromPartner && !viewingThisConv
                    ? (prev[idx].unread_count || 0) + 1
                    : prev[idx].unread_count,
              };
              return [updated, ...prev.filter((c) => c.id !== convId)];
            });

            if (viewingThisConv) {
              setPartnerTyping(false);
              setMessages((prev) =>
                prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
              );
              if (isFromPartner) {
                markConversationRead(convId);
              }
            }
          } else if (
            payload.type === "MESSAGES_READ" &&
            activeConvIdRef.current === payload.conversation_id
          ) {
            setMessages((prev) =>
              prev.map((m) =>
                m.sender_id === currentUser.id
                  ? { ...m, is_read: true, read_at: payload.read_at }
                  : m
              )
            );
          } else if (
            payload.type === "TYPING" &&
            isOpenRef.current &&
            activeConvIdRef.current === payload.conversation_id &&
            payload.sender_id !== currentUser.id
          ) {
            setPartnerTyping(true);
            if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
            typingTimerRef.current = setTimeout(() => setPartnerTyping(false), 2500);
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (pingTimer) clearInterval(pingTimer);
        if (!unmounted) {
          reconnectTimer = setTimeout(connect, 4000);
        }
      };

      ws.onerror = () => ws.close();
    };

    connect();

    return () => {
      unmounted = true;
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [currentUser, isHiddenRoute, fetchConversations, markConversationRead]);

  const filteredConversations = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase();
    if (!kw) return conversations;
    return conversations.filter((c) => {
      const hay = `${c.partner_name} ${c.job_title || ""} ${c.last_message_preview || ""}`.toLowerCase();
      return hay.includes(kw);
    });
  }, [conversations, searchQuery]);

  const sendTypingSignal = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !activeConv || !currentUser) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1500) return;
    lastTypingSentRef.current = now;
    const recipientId =
      currentUser.id === activeConv.recruiter_id ? activeConv.candidate_id : activeConv.recruiter_id;
    wsRef.current.send(
      JSON.stringify({
        type: "TYPING",
        conversation_id: activeConv.id,
        recipient_id: recipientId,
      })
    );
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const content = draft.trim();
    if (!content || !activeConv || sending) return;

    setSending(true);
    try {
      const res = await fetchApi(`/messages/conversations/${activeConv.id}/messages`, {
        method: "POST",
        body: JSON.stringify({ content, message_type: "TEXT" }),
      });
      const created: DirectMsg | undefined = res?.data;
      if (created) {
        setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
        setConversations((prev) => {
          const idx = prev.findIndex((c) => c.id === activeConv.id);
          if (idx === -1) return prev;
          const updated: ConversationSummary = {
            ...prev[idx],
            last_message_preview: created.content.slice(0, 160),
            last_message_at: created.created_at,
          };
          return [updated, ...prev.filter((c) => c.id !== activeConv.id)];
        });
      }
      setDraft("");
    } catch {
      // keep draft so user can retry
    } finally {
      setSending(false);
    }
  };

  const toggleOpen = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        window.dispatchEvent(new Event("smarthire:close-ai-chatbot"));
      }
      return next;
    });
  };

  if (!currentUser || isHiddenRoute) {
    return null;
  }

  return (
    <div className="fixed bottom-[88px] right-6 z-[51] flex flex-col items-end">
      {/* Popup Message Box nhỏ gọn */}
      {isOpen && (
        <div className="mb-3 w-[360px] sm:w-[390px] h-[500px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-170px)] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200">
          {/* Header Popup */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#065f46] via-[#047857] to-[#00b14f] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {activeConv ? (
                <button
                  type="button"
                  onClick={() => setActiveConv(null)}
                  className="p-1 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
                  title="Quay lại danh sách"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <MessageCircle className="w-4 h-4 shrink-0" />
              )}
              <div className="min-w-0">
                <h3 className="text-xs font-extrabold truncate">
                  {activeConv ? activeConv.partner_name : "Tin nhắn trực tiếp"}
                </h3>
                <p className="text-[10px] text-emerald-100 truncate flex items-center gap-1">
                  {activeConv ? (
                    activeConv.job_title || activeConv.partner_subtitle
                  ) : (
                    <>
                      <Wifi className={`w-2.5 h-2.5 ${wsConnected ? "text-emerald-200" : "text-amber-200"}`} />
                      <span>
                        {currentUser.role === "RECRUITER" ? "Hộp thư Nhà tuyển dụng" : "Hộp thư Ứng viên"}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Link
                href={activeConv ? `/messages?conversation=${activeConv.id}` : "/messages"}
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
                title="Mở toàn màn hình"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
                title="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body: Danh sách hội thoại HOẶC Nội dung tin nhắn */}
          {!activeConv ? (
            <div className="flex-1 flex flex-col min-h-0 bg-white">
              <div className="p-2.5 border-b border-slate-100">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm cuộc trò chuyện..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#00b14f] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto">
                {loadingList ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Đang tải danh sách cuộc trò chuyện...
                  </div>
                ) : filteredConversations.length === 0 ? (
                  <div className="py-12 px-6 text-center space-y-2">
                    <MessageCircle className="w-9 h-9 text-slate-200 mx-auto" />
                    <p className="text-xs font-semibold text-slate-600">Chưa có tin nhắn nào</p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {currentUser.role === "RECRUITER"
                        ? "Bấm 'Nhắn tin' trên hồ sơ ứng viên để bắt đầu trao đổi ngay."
                        : "Bấm 'OMess' hoặc 'Nhắn tin' trên tin tuyển dụng để trò chuyện với HR."}
                    </p>
                  </div>
                ) : (
                  filteredConversations.map((conv) => (
                    <ConversationRow key={conv.id} conv={conv} onSelect={openConversation} />
                  ))
                )}
              </div>

              <div className="px-3.5 py-2 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between">
                <span className="text-[10px] text-slate-400">
                  {conversations.length} cuộc trò chuyện
                </span>
                <Link
                  href="/messages"
                  onClick={() => setIsOpen(false)}
                  className="text-[11px] font-bold text-[#00b14f] hover:underline"
                >
                  Xem tất cả trong hộp thư →
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col min-h-0 bg-slate-50/50">
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
                {loadingMsgs ? (
                  <div className="py-10 text-center text-xs text-slate-400">Đang tải tin nhắn...</div>
                ) : messages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    Hãy gửi lời chào đầu tiên để bắt đầu cuộc trò chuyện!
                  </div>
                ) : (
                  messages.map((m) => (
                    <MessageBubble key={m.id} msg={m} isMine={m.sender_id === currentUser.id} />
                  ))
                )}

                {partnerTyping && (
                  <div className="flex justify-start">
                    <div className="px-3 py-1.5 rounded-2xl bg-white border border-slate-200 text-[10px] text-slate-500 italic">
                      Đang nhập tin nhắn...
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={handleSendMessage}
                className="p-2.5 bg-white border-t border-slate-200 flex items-end gap-2 shrink-0"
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
                      handleSendMessage();
                    }
                  }}
                  placeholder="Nhập tin nhắn..."
                  className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-[#00b14f] focus:outline-none px-3 py-2 text-xs max-h-24"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  className="p-2 rounded-xl bg-[#00b14f] hover:bg-[#009b44] disabled:opacity-45 disabled:cursor-not-allowed text-white transition-colors shrink-0 cursor-pointer"
                  title="Gửi tin nhắn"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Nút Icon Tròn Tin nhắn nổi thẳng trục ngay phía trên nút Chatbot */}
      <button
        type="button"
        onClick={toggleOpen}
        aria-label={isOpen ? "Đóng hộp thư tin nhắn" : "Mở hộp thư tin nhắn"}
        className={`relative group w-[52px] h-[52px] flex items-center justify-center rounded-full shadow-lg hover:shadow-xl ring-4 ring-white/80 transition-all duration-200 hover:scale-105 active:scale-95 select-none cursor-pointer ${
          isOpen
            ? "bg-slate-900 text-white"
            : "bg-white/95 backdrop-blur-md text-[#00b14f] border border-emerald-200 hover:bg-emerald-50"
        }`}
      >
        {/* Tooltip sang trọng hiện khi hover */}
        <span className="pointer-events-none absolute right-[62px] whitespace-nowrap rounded-xl bg-slate-900/90 px-3 py-1.5 text-[11px] font-semibold text-white opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200 shadow-lg">
          {isOpen ? "Đóng tin nhắn" : "Tin nhắn trực tiếp"}
        </span>

        {isOpen ? (
          <X className="w-5 h-5" />
        ) : (
          <MessageCircle className="w-6 h-6 transition-transform duration-200 group-hover:scale-110" />
        )}

        {/* Badge đỏ thông báo số tin nhắn chưa đọc realtime */}
        {unreadTotal > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-md ring-2 ring-white animate-bounce">
            {unreadTotal > 99 ? "99+" : unreadTotal}
          </span>
        )}
      </button>
    </div>
  );
}
