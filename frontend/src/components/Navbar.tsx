"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  FileText,
  Calculator,
  Building2,
  User,
  LogOut,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Box,
  Compass,
  Star,
  Feather,
  Code2,
  Palette,
  GraduationCap,
  TrendingUp,
  Receipt,
  Megaphone,
  UploadCloud,
  BookOpen,
  PenTool,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Brain,
  Lightbulb,
  Award,
  Percent,
  Coins,
  Smartphone,
  PiggyBank,
  MessageSquareQuote,
  KeyRound,
  Plus,
  Users,
  Layers,
  Bell,
  CheckCheck,
  Search,
  Bookmark,
  FileCheck,
  ThumbsUp,
  MessageCircle
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import AuthRequiredModal from "@/components/AuthRequiredModal";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link?: string;
  is_read: boolean;
  created_at: string;
}

export default function Navbar() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<{ full_name: string; role: string; email?: string } | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authActionTitle, setAuthActionTitle] = useState("sử dụng tính năng này");
  const [pendingRedirectHref, setPendingRedirectHref] = useState<string | null>(null);
  const [isCvMenuOpen, setIsCvMenuOpen] = useState(false);
  const [isJobsMenuOpen, setIsJobsMenuOpen] = useState(false);
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const jobsMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const cvMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const toolsMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  // Thông báo (Notifications)
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const checkUserAuth = () => {
    const userStr = typeof window !== "undefined" ? localStorage.getItem("smarthire_user") : null;
    const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
    if (userStr && token) {
      try {
        setCurrentUser(JSON.parse(userStr));
      } catch {
        setCurrentUser(null);
      }
    } else {
      setCurrentUser(null);
    }
  };

  const loadNotifications = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
    if (!token) {
      setNotifications([]);
      setUnreadNotifCount(0);
      setUnreadMsgCount(0);
      return;
    }
    try {
      const [res, msgRes] = await Promise.all([
        fetchApi("/notifications"),
        fetchApi("/messages/unread-count").catch(() => null),
      ]);
      if (res && Array.isArray(res.items)) {
        setNotifications(res.items);
        setUnreadNotifCount(res.unread_count || 0);
      }
      if (msgRes && msgRes.data) {
        setUnreadMsgCount(msgRes.data.total_unread || 0);
      }
    } catch (err: any) {
      // Khi token hết hạn hoặc chưa đăng nhập (401), dọn dẹp state và ngừng polling
      if (err?.message?.includes("401") || err?.message?.includes("hết hạn")) {
        setNotifications([]);
        setUnreadNotifCount(0);
        setCurrentUser(null);
        if (typeof window !== "undefined") {
          localStorage.removeItem("smarthire_access_token");
          localStorage.removeItem("smarthire_user");
        }
      }
    }
  };

  useEffect(() => {
    checkUserAuth();
    window.addEventListener("auth_state_change", checkUserAuth);
    window.addEventListener("smarthire:unread-updated", loadNotifications);

    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      window.removeEventListener("auth_state_change", checkUserAuth);
      window.removeEventListener("smarthire:unread-updated", loadNotifications);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadNotifications();
      const interval = setInterval(loadNotifications, 15000);
      return () => clearInterval(interval);
    } else {
      setNotifications([]);
      setUnreadNotifCount(0);
    }
  }, [currentUser]);

  const handleMarkAllNotifsRead = async () => {
    try {
      await fetchApi("/notifications/mark-all-read", { method: "POST" });
      setUnreadNotifCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {}
  };

  const handleNotificationClick = async (notif: NotificationItem) => {
    if (!notif.is_read) {
      try {
        await fetchApi(`/notifications/${notif.id}/read`, { method: "PATCH" });
        setUnreadNotifCount((prev) => Math.max(0, prev - 1));
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
        );
      } catch {}
    }
    setIsNotifOpen(false);
  };

  const handleLogout = async () => {
    try {
      await fetch("http://127.0.0.1:8000/api/v1/auth/logout", { method: "POST" });
    } catch {}
    localStorage.removeItem("smarthire_access_token");
    localStorage.removeItem("smarthire_refresh_token");
    localStorage.removeItem("smarthire_user");
    setCurrentUser(null);
    window.dispatchEvent(new Event("auth_state_change"));
    window.location.href = "/";
  };

  const handleMouseEnterJobs = () => {
    if (jobsMenuTimeoutRef.current) clearTimeout(jobsMenuTimeoutRef.current);
    setIsJobsMenuOpen(true);
  };

  const handleMouseLeaveJobs = () => {
    jobsMenuTimeoutRef.current = setTimeout(() => {
      setIsJobsMenuOpen(false);
    }, 250);
  };

  const handleMouseEnterCv = () => {
    if (cvMenuTimeoutRef.current) clearTimeout(cvMenuTimeoutRef.current);
    setIsCvMenuOpen(true);
  };

  const handleMouseLeaveCv = () => {
    cvMenuTimeoutRef.current = setTimeout(() => {
      setIsCvMenuOpen(false);
    }, 250);
  };

  const handleMouseEnterTools = () => {
    if (toolsMenuTimeoutRef.current) clearTimeout(toolsMenuTimeoutRef.current);
    setIsToolsMenuOpen(true);
  };

  const handleMouseLeaveTools = () => {
    toolsMenuTimeoutRef.current = setTimeout(() => {
      setIsToolsMenuOpen(false);
    }, 250);
  };

  const renderToolsMenu = () => (
    <div
      className="relative"
      onMouseEnter={handleMouseEnterTools}
      onMouseLeave={handleMouseLeaveTools}
    >
      <Link
        href="/tools/interview-questions"
        className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
          isToolsMenuOpen ? "text-emerald-600 bg-emerald-50/60" : "text-slate-700 hover:text-emerald-600 hover:bg-slate-50"
        }`}
      >
        Công cụ
        {isToolsMenuOpen ? (
          <ChevronUp className="w-3.5 h-3.5 text-emerald-600" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        )}
      </Link>

      {isToolsMenuOpen && (
        <div className="absolute top-full left-0 pt-2 w-[820px] z-50 animate-in fade-in duration-150">
          {/* Cầu đệm hover vô hình (Hover Bridge) kết nối nút với menu */}
          <div className="absolute -top-2 left-0 right-0 h-4 bg-transparent" />
          <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 grid grid-cols-12 gap-6">
          {/* Column 1: KHÁM PHÁ VÀ NÂNG CẤP BẢN THÂN */}
          <div className="col-span-4 border-r border-slate-100 pr-5 space-y-2">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-3">
              KHÁM PHÁ VÀ NÂNG CẤP BẢN THÂN
            </h3>

            <Link
              href="/tools/interview-questions"
              className="flex items-center justify-between p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 group-hover:scale-105 transition-transform">
                  <MessageSquareQuote className="w-4 h-4" />
                </div>
                <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                  Bộ câu hỏi phỏng vấn
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white leading-none">
                Mới
              </span>
            </Link>

            <Link
              href="/tools/mbti"
              className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
            >
              <div className="w-7 h-7 rounded-lg bg-teal-100 flex items-center justify-center text-teal-700 group-hover:scale-105 transition-transform">
                <Brain className="w-4 h-4" />
              </div>
              <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                Trắc nghiệm MBTI
              </span>
            </Link>

            <Link
              href="/tools/mi"
              className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
            >
              <div className="w-7 h-7 rounded-lg bg-cyan-100 flex items-center justify-center text-cyan-700 group-hover:scale-105 transition-transform">
                <Lightbulb className="w-4 h-4" />
              </div>
              <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                Trắc nghiệm MI
              </span>
            </Link>

            <Link
              href="/tools/skills"
              className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
            >
              <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 group-hover:scale-105 transition-transform">
                <Award className="w-4 h-4" />
              </div>
              <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                TopCV Skills
              </span>
            </Link>
          </div>

          {/* Column 2 & 3: CÔNG CỤ */}
          <div className="col-span-8 pl-1">
            <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-3">
              CÔNG CỤ
            </h3>
            <div className="grid grid-cols-2 gap-x-6">
              {/* Subcolumn 1 */}
              <div className="space-y-1.5">
                {/* 1. Tính lương Gross - Net */}
                <Link
                  href="/tools/gross-net"
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                >
                  <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 group-hover:scale-105 transition-transform">
                    <Calculator className="w-4 h-4" />
                  </div>
                  <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                    Tính lương Gross - Net
                  </span>
                </Link>

                {/* 2. Tính thuế TNCN */}
                <Link
                  href="/tools/pit"
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                >
                  <div className="w-7 h-7 rounded-lg bg-purple-100 flex items-center justify-center text-purple-700 group-hover:scale-105 transition-transform">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                    Tính thuế thu nhập cá nhân
                  </span>
                </Link>

                {/* 3. Tra cứu lương (Mới) */}
                <Link
                  href="/tools/salary-insight"
                  className="flex items-center justify-between p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 group-hover:scale-105 transition-transform">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                    <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                      Tra cứu lương
                    </span>
                  </div>
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white leading-none">
                    Mới
                  </span>
                </Link>

                {/* 4. Tính lãi suất kép */}
                <Link
                  href="/tools/compound-interest"
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                >
                  <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 group-hover:scale-105 transition-transform">
                    <Percent className="w-4 h-4" />
                  </div>
                  <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                    Tính lãi suất kép
                  </span>
                </Link>

                {/* 5. Tính bảo hiểm thất nghiệp */}
                <Link
                  href="/tools/unemployment-insurance"
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                >
                  <div className="w-7 h-7 rounded-lg bg-teal-100 flex items-center justify-center text-teal-700 group-hover:scale-105 transition-transform">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                    Tính bảo hiểm thất nghiệp
                  </span>
                </Link>
              </div>

              {/* Subcolumn 2 */}
              <div className="space-y-1.5">
                {/* 6. Tính bảo hiểm xã hội 1 lần */}
                <Link
                  href="/tools/bhxh-one-time"
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                >
                  <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center text-blue-700 group-hover:scale-105 transition-transform">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                    Tính bảo hiểm xã hội một lần
                  </span>
                </Link>

                {/* 7. Lập kế hoạch tiết kiệm */}
                <Link
                  href="/tools/savings-plan"
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                >
                  <div className="w-7 h-7 rounded-lg bg-pink-100 flex items-center justify-center text-pink-700 group-hover:scale-105 transition-transform">
                    <PiggyBank className="w-4 h-4" />
                  </div>
                  <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                    Lập kế hoạch tiết kiệm
                  </span>
                </Link>

                {/* 8. Mobile App TopCV */}
                <Link
                  href="/tools/mobile-app"
                  className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                >
                  <div className="w-7 h-7 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-700 group-hover:scale-105 transition-transform">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <span className="font-semibold text-xs text-slate-700 group-hover:text-emerald-700">
                    Mobile App TopCV
                  </span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );

  const handleProtectedNav = (
    e: React.MouseEvent<HTMLElement>,
    href: string,
    actionTitle: string
  ) => {
    setIsJobsMenuOpen(false);
    setIsCvMenuOpen(false);
    const hasToken =
      typeof window !== "undefined" &&
      Boolean(localStorage.getItem("smarthire_access_token") && localStorage.getItem("smarthire_user"));
    if (!currentUser || !hasToken) {
      e.preventDefault();
      e.stopPropagation();
      setPendingRedirectHref(href);
      setAuthActionTitle(actionTitle);
      setAuthModalOpen(true);
    }
  };

  return (
    <>
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 transition-all shadow-xs">
      <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <div className="flex items-center gap-7">
            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-sm shadow-emerald-500/20 group-hover:scale-105 transition-transform">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-lg tracking-tight text-slate-900 flex items-center gap-1.5">
                  SmartHire
                  <span className="text-[10px] uppercase font-bold tracking-widest px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Hà Nội
                  </span>
                </span>
                <span className="text-[10px] text-slate-500 font-medium">Tuyển dụng CNTT & Trợ lý AI</span>
              </div>
            </Link>

            {/* Main Navigation Links */}
            <nav className="hidden lg:flex items-center gap-1">
              {currentUser?.role === "RECRUITER" ? (
                <>
                  {/* Dành cho Nhà tuyển dụng: Không có tab 'Tạo CV' */}
                  <Link
                    href="/studio/campaigns?tab=jobs"
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                  >
                    <Briefcase className="w-4 h-4 text-emerald-600" />
                    <span>Tin tuyển dụng</span>
                  </Link>

                  <Link
                    href="/studio/campaigns?tab=campaigns"
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                  >
                    <Layers className="w-4 h-4 text-purple-600" />
                    <span>Chiến dịch tuyển dụng</span>
                  </Link>

                  <Link
                    href="/studio/talent-pool"
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                  >
                    <Users className="w-4 h-4 text-teal-600" />
                    <span>Tìm ứng viên IT</span>
                    <span className="ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-600 text-white leading-none">
                      AI
                    </span>
                  </Link>

                  <Link
                    href="/candidate/applications"
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                  >
                    <span>Thị trường việc làm</span>
                  </Link>
                </>
              ) : (
                <>
                  {/* Menu Việc làm */}
                  <div
                    className="relative"
                    onMouseEnter={handleMouseEnterJobs}
                    onMouseLeave={handleMouseLeaveJobs}
                  >
                    <Link
                      href="/jobs"
                      className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                        isJobsMenuOpen ? "text-emerald-600 bg-emerald-50/60" : "text-slate-700 hover:text-emerald-600 hover:bg-slate-50"
                      }`}
                    >
                      Việc làm
                      {isJobsMenuOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </Link>

                    {isJobsMenuOpen && (
                      <div className="absolute top-full left-0 pt-2 w-72 z-50 animate-in fade-in zoom-in-95 duration-150">
                        {/* Cầu đệm hover vô hình (Hover Bridge) kết nối nút với menu, ngăn mất hover khi di chuột */}
                        <div className="absolute -top-2 left-0 right-0 h-4 bg-transparent" />

                        {/* Card Menu được mở rộng kích thước, giữ hover mượt mà */}
                        <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 p-3.5">
                          {/* Arrow Indicator */}
                          <div className="absolute -top-1.5 left-6 w-3 h-3 bg-white rotate-45 border-l border-t border-slate-100" />

                          <div className="px-2.5 pt-1 pb-2">
                            <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                              VIỆC LÀM
                            </span>
                          </div>

                          <div className="space-y-1">
                            {/* 1. Tìm việc làm */}
                            <Link
                              href="/jobs"
                              onClick={() => setIsJobsMenuOpen(false)}
                              className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-emerald-50/70 group transition-all"
                            >
                              <div className="w-7 h-7 rounded-lg bg-emerald-100/70 flex items-center justify-center text-emerald-700 group-hover:scale-105 transition-transform">
                                <Search className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-xs font-bold text-emerald-600">
                                  Tìm việc làm
                                </span>
                                <span className="text-[11px] text-slate-400 font-normal">
                                  Khám phá việc làm IT mới nhất
                                </span>
                              </div>
                            </Link>

                            {/* 2. Việc làm đã lưu */}
                            <Link
                              href="/jobs?tab=saved"
                              onClick={(e) => handleProtectedNav(e, "/jobs?tab=saved", "xem danh sách việc làm đã lưu")}
                              className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 hover:text-emerald-700 group transition-all"
                            >
                              <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-emerald-600 group-hover:scale-105 transition-transform">
                                <Bookmark className="w-4 h-4 text-emerald-600" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-xs font-semibold text-slate-700 group-hover:text-emerald-700">
                                  Việc làm đã lưu
                                </span>
                                <span className="text-[11px] text-slate-400 font-normal">
                                  Tin tuyển dụng bạn quan tâm
                                </span>
                              </div>
                            </Link>

                            {/* 3. Việc làm đã ứng tuyển (Kèm vòng phỏng vấn AI) */}
                            <Link
                              href="/candidate/applications"
                              onClick={(e) => handleProtectedNav(e, "/candidate/applications", "xem danh sách việc làm đã ứng tuyển")}
                              className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 group transition-all"
                            >
                              <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600 group-hover:scale-105 transition-transform">
                                <FileCheck className="w-4 h-4 text-emerald-600" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-xs font-semibold text-slate-700 group-hover:text-emerald-700">
                                  Việc làm đã ứng tuyển
                                </span>
                                <span className="text-[11px] text-slate-400 font-normal">
                                  Theo dõi trạng thái & phỏng vấn AI
                                </span>
                              </div>
                            </Link>

                            {/* 4. Việc làm phù hợp */}
                            <Link
                              href="/jobs?tab=recommended"
                              onClick={(e) => handleProtectedNav(e, "/jobs?tab=recommended", "xem gợi ý việc làm phù hợp")}
                              className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 text-slate-700 hover:text-emerald-700 group transition-all"
                            >
                              <div className="w-7 h-7 rounded-lg bg-teal-50 flex items-center justify-center text-teal-600 group-hover:scale-105 transition-transform">
                                <ThumbsUp className="w-4 h-4 text-teal-600" />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-xs font-semibold text-slate-700 group-hover:text-emerald-700">
                                  Việc làm phù hợp
                                </span>
                                <span className="text-[11px] text-slate-400 font-normal">
                                  Độ hợp &gt; 70% khớp với hồ sơ CV
                                </span>
                              </div>
                            </Link>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* MEGA MENU: Tạo CV (TopCV Style) */}
                  <div
                    className="relative"
                    onMouseEnter={handleMouseEnterCv}
                    onMouseLeave={handleMouseLeaveCv}
                  >
                    <Link
                      href="/cv-builder/templates"
                      onClick={(e) => handleProtectedNav(e, "/cv-builder/templates", "sử dụng tính năng Tạo CV")}
                      className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                        isCvMenuOpen ? "text-emerald-600 bg-emerald-50/60" : "text-slate-700 hover:text-emerald-600 hover:bg-slate-50"
                      }`}
                    >
                      <span className={isCvMenuOpen ? "text-emerald-600 font-bold" : ""}>Tạo CV</span>
                      {isCvMenuOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </Link>

                    {/* Dropdown Card */}
                    {isCvMenuOpen && (
                      <div className="absolute top-full left-0 pt-2 w-[560px] z-50 animate-in fade-in zoom-in-95 duration-150">
                        {/* Cầu đệm hover vô hình (Hover Bridge) kết nối nút với menu */}
                        <div className="absolute -top-2 left-0 right-0 h-4 bg-transparent" />
                        <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 p-5">
                          {/* Arrow Indicator */}
                          <div className="absolute -top-1.5 left-8 w-3 h-3 bg-white rotate-45 border-l border-t border-slate-100" />

                        <div className="grid grid-cols-2 gap-6 divide-x divide-slate-100">
                          {/* Left Column: Mẫu CV theo style & theo vị trí */}
                          <div className="pr-2 space-y-4">
                            {/* Section 1: Mẫu CV theo style */}
                            <div>
                              <Link
                                href="/cv-builder/templates"
                                onClick={(e) => handleProtectedNav(e, "/cv-builder/templates", "khám phá mẫu CV theo phong cách")}
                                className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-700 font-bold text-xs uppercase tracking-wider mb-2.5 group"
                              >
                                <span>Mẫu CV theo style</span>
                                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                              </Link>
                              <div className="space-y-1">
                                <Link
                                  href="/cv-builder/templates?style=simple"
                                  onClick={(e) => handleProtectedNav(e, "/cv-builder/templates?style=simple", "xem Mẫu CV Đơn giản")}
                                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                                >
                                  <Box className="w-4 h-4 text-slate-400" />
                                  Mẫu CV Đơn giản
                                </Link>
                                <Link
                                  href="/cv-builder/templates?style=impressive"
                                  onClick={(e) => handleProtectedNav(e, "/cv-builder/templates?style=impressive", "xem Mẫu CV Ấn tượng")}
                                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-600 bg-emerald-50/60 hover:bg-emerald-50 transition-colors"
                                >
                                  <Compass className="w-4 h-4 text-emerald-600" />
                                  Mẫu CV Ấn tượng
                                </Link>
                                <Link
                                  href="/cv-builder/templates?style=professional"
                                  onClick={(e) => handleProtectedNav(e, "/cv-builder/templates?style=professional", "xem Mẫu CV Chuyên nghiệp")}
                                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                                >
                                  <Star className="w-4 h-4 text-slate-400" />
                                  Mẫu CV Chuyên nghiệp
                                </Link>
                                <Link
                                  href="/cv-builder/templates?style=harvard"
                                  onClick={(e) => handleProtectedNav(e, "/cv-builder/templates?style=harvard", "xem Mẫu CV Harvard")}
                                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                                >
                                  <Feather className="w-4 h-4 text-slate-400" />
                                  Mẫu CV Harvard
                                </Link>
                              </div>
                            </div>

                            {/* Section 2: Mẫu CV theo vị trí ứng tuyển */}
                            <div className="pt-2 border-t border-slate-100">
                              <Link
                                href="/cv-builder/templates"
                                onClick={(e) => handleProtectedNav(e, "/cv-builder/templates", "xem Mẫu CV theo vị trí ứng tuyển")}
                                className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-700 font-bold text-xs uppercase tracking-wider mb-2.5 group"
                              >
                                <span>Mẫu CV theo vị trí ứng tuyển</span>
                                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                              </Link>
                              <div className="space-y-1">
                                <Link
                                  href="/cv-builder/templates?role=developer"
                                  onClick={(e) => handleProtectedNav(e, "/cv-builder/templates?role=developer", "xem Mẫu CV Lập trình viên")}
                                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                                >
                                  <Code2 className="w-4 h-4 text-slate-400" />
                                  Lập trình viên (BE / FE / Fullstack)
                                </Link>
                                <Link
                                  href="/cv-builder/templates?role=ai_data"
                                  onClick={(e) => handleProtectedNav(e, "/cv-builder/templates?role=ai_data", "xem Mẫu CV AI & Data")}
                                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                                >
                                  <Brain className="w-4 h-4 text-slate-400" />
                                  AI &amp; Data Engineer
                                </Link>
                                <Link
                                  href="/cv-builder/templates?role=devops"
                                  onClick={(e) => handleProtectedNav(e, "/cv-builder/templates?role=devops", "xem Mẫu CV DevOps & Bảo mật")}
                                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                                >
                                  <ShieldCheck className="w-4 h-4 text-slate-400" />
                                  DevOps, Cloud &amp; Security
                                </Link>
                                <Link
                                  href="/cv-builder/templates?role=design"
                                  onClick={(e) => handleProtectedNav(e, "/cv-builder/templates?role=design", "xem Mẫu CV UI/UX & Product")}
                                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                                >
                                  <Palette className="w-4 h-4 text-slate-400" />
                                  UI/UX &amp; Product / BA
                                </Link>
                                <Link
                                  href="/cv-builder/templates?role=fresher"
                                  onClick={(e) => handleProtectedNav(e, "/cv-builder/templates?role=fresher", "xem Mẫu CV Thực tập & Fresher")}
                                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                                >
                                  <GraduationCap className="w-4 h-4 text-slate-400" />
                                  Thực tập &amp; Fresher IT
                                </Link>
                              </div>
                            </div>
                          </div>

                          {/* Right Column: Quản lý & Hướng dẫn */}
                          <div className="pl-5 space-y-2.5 flex flex-col justify-between">
                            <div className="space-y-2">
                              <Link
                                href="/cv-builder/manage"
                                onClick={(e) => handleProtectedNav(e, "/cv-builder/manage", "quản lý CV cá nhân")}
                                className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                              >
                                <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 group-hover:scale-105 transition-transform">
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="font-bold text-xs text-slate-800 group-hover:text-emerald-700">
                                    Quản lý CV
                                  </div>
                                  <div className="text-[11px] text-slate-400 font-normal">
                                    Xem, sửa & đặt CV mặc định
                                  </div>
                                </div>
                              </Link>

                              <Link
                                href="/cv-builder/upload"
                                onClick={(e) => handleProtectedNav(e, "/cv-builder/upload", "tải CV lên hệ thống")}
                                className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                              >
                                <div className="w-8 h-8 rounded-lg bg-teal-100 flex items-center justify-center text-teal-700 group-hover:scale-105 transition-transform">
                                  <UploadCloud className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="font-bold text-xs text-slate-800 group-hover:text-emerald-700">
                                    Tải CV lên
                                  </div>
                                  <div className="text-[11px] text-slate-400 font-normal">
                                    Quét ATS & lưu trữ hồ sơ
                                  </div>
                                </div>
                              </Link>

                              <Link
                                href="/cv-builder/guide"
                                onClick={(e) => handleProtectedNav(e, "/cv-builder/guide", "xem hướng dẫn viết CV")}
                                className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                              >
                                <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 group-hover:scale-105 transition-transform">
                                  <BookOpen className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="font-bold text-xs text-slate-800 group-hover:text-emerald-700">
                                    Hướng dẫn viết CV
                                  </div>
                                  <div className="text-[11px] text-slate-400 font-normal">
                                    Bí quyết & chuẩn mực ATS
                                  </div>
                                </div>
                              </Link>

                              <Link
                                href="/cv-builder/cover-letter?tab=manage"
                                onClick={(e) => handleProtectedNav(e, "/cv-builder/cover-letter?tab=manage", "quản lý Cover Letter")}
                                className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                              >
                                <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-700 group-hover:scale-105 transition-transform">
                                  <Feather className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="font-bold text-xs text-slate-800 group-hover:text-emerald-700">
                                    Quản lý Cover Letter
                                  </div>
                                  <div className="text-[11px] text-slate-400 font-normal">
                                    Danh sách thư ứng tuyển
                                  </div>
                                </div>
                              </Link>

                              <Link
                                href="/cv-builder/cover-letter?tab=templates"
                                onClick={(e) => handleProtectedNav(e, "/cv-builder/cover-letter?tab=templates", "xem mẫu Cover Letter")}
                                className="flex items-center gap-3 p-2 rounded-xl hover:bg-emerald-50/70 group transition-all"
                              >
                                <div className="w-8 h-8 rounded-lg bg-rose-100 flex items-center justify-center text-rose-700 group-hover:scale-105 transition-transform">
                                  <PenTool className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="font-bold text-xs text-slate-800 group-hover:text-emerald-700">
                                    Mẫu Cover Letter
                                  </div>
                                  <div className="text-[11px] text-slate-400 font-normal">
                                    Thư xin việc chuyên nghiệp
                                  </div>
                                </div>
                              </Link>
                            </div>

                            {/* Bottom highlight banner */}
                            <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 flex items-center justify-between text-[11px]">
                              <span className="text-slate-600 font-medium flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                                CV Chuẩn ATS 100%
                              </span>
                              <Link
                                href="/cv-builder/templates"
                                onClick={(e) => handleProtectedNav(e, "/cv-builder/templates", "khám phá kho mẫu CV chuẩn ATS")}
                                className="text-emerald-600 font-bold hover:underline"
                              >
                                Khám phá
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    )}
                  </div>

                  {/* Menu Công cụ */}
                  {renderToolsMenu()}

                  {/* Cẩm nang nghề nghiệp */}
                  <Link
                    href="/cv-builder/guide"
                    className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:text-emerald-600 hover:bg-slate-50 transition-colors"
                  >
                    Cẩm nang nghề nghiệp
                  </Link>

                  {/* SmartHire / TopCV Pro Badge 
                  <div className="ml-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 text-slate-900 text-[10px] font-black uppercase tracking-wider shadow-xs cursor-pointer hover:scale-105 transition-transform flex items-center gap-0.5">
                    <span>TopCV</span>
                    <span className="bg-slate-900 text-amber-400 px-1 rounded-sm text-[9px]">Pro</span>
                  </div>*/}
                </>
              )}
            </nav>
          </div>

          {/* User actions */}
          <div className="flex items-center gap-2.5">
            {currentUser?.role === "RECRUITER" ? null : (
              <Link
                href="/studio/campaigns"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors"
              >
                <Building2 className="w-3.5 h-3.5 text-slate-500" />
                Nhà tuyển dụng
              </Link>
            )}

            {/* Nút Hộp thư Tin nhắn trực tiếp HR <-> Ứng viên */}
            {currentUser && (
              <Link
                href="/messages"
                className="relative p-2 rounded-xl text-slate-600 hover:text-emerald-700 hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                title="Tin nhắn trực tiếp"
              >
                <MessageCircle className="w-4 h-4" />
                {unreadMsgCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-xs animate-pulse">
                    {unreadMsgCount > 99 ? "99+" : unreadMsgCount}
                  </span>
                )}
              </Link>
            )}

            {/* Quả chuông thông báo (Notification Bell) */}
            {currentUser && (
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setIsNotifOpen(!isNotifOpen)}
                  className="relative p-2 rounded-xl text-slate-600 hover:text-emerald-700 hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer"
                  title="Thông báo"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-xs animate-pulse">
                      {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                    </span>
                  )}
                </button>

                {/* Dropdown thông báo */}
                {isNotifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-100 px-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-extrabold text-sm text-slate-900">Thông báo</h3>
                        {unreadNotifCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            {unreadNotifCount} mới
                          </span>
                        )}
                      </div>
                      {unreadNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllNotifsRead}
                          className="text-[11px] text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Đã đọc tất cả
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto space-y-1.5 divide-y divide-slate-50">
                      {notifications.length === 0 ? (
                        <div className="py-8 text-center text-slate-400 space-y-1">
                          <Bell className="w-8 h-8 mx-auto text-slate-300" />
                          <p className="text-xs font-semibold text-slate-600">Bạn chưa có thông báo nào</p>
                          <p className="text-[11px] text-slate-400">
                            Tiến trình xét duyệt hồ sơ từ các nhà tuyển dụng sẽ xuất hiện ở đây.
                          </p>
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <Link
                            key={n.id}
                            href={n.link || "#"}
                            onClick={() => handleNotificationClick(n)}
                            className={`block p-2.5 rounded-xl transition-all ${
                              !n.is_read
                                ? "bg-emerald-50/60 hover:bg-emerald-100/50 border-l-2 border-emerald-500"
                                : "hover:bg-slate-50 opacity-90"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className={`text-xs font-bold line-clamp-1 ${!n.is_read ? "text-slate-900" : "text-slate-700"}`}>
                                {n.title}
                              </span>
                              {!n.is_read && (
                                <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0 mt-1" />
                              )}
                            </div>
                            <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5 leading-relaxed">
                              {n.message}
                            </p>
                            <span className="text-[10px] text-slate-400 mt-1 block">
                              {n.created_at}
                            </span>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentUser ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-[11px] font-bold">
                    {currentUser.full_name?.charAt(0)?.toUpperCase() || "U"}
                  </div>
                  <span className="max-w-[120px] truncate">{currentUser.full_name}</span>
                  {isUserMenuOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                  )}
                </button>

                {/* Dropdown Menu */}
                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-100 p-2.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                    {/* Header thông tin cá nhân */}
                    <div className="px-3 py-2.5 bg-slate-50 rounded-xl mb-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {currentUser.full_name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase ${
                            currentUser.role === "ADMIN"
                              ? "bg-indigo-100 text-indigo-800"
                              : currentUser.role === "RECRUITER"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {currentUser.role === "ADMIN"
                            ? "Quản trị viên"
                            : currentUser.role === "RECRUITER"
                            ? "Nhà tuyển dụng"
                            : "Ứng viên"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {currentUser.email || "Tài khoản SmartHire"}
                      </p>
                    </div>

                    {/* Danh sách liên kết chức năng theo vai trò */}
                    <div className="space-y-1">
                      {currentUser.role === "ADMIN" ? (
                        <>
                          <Link
                            href="/admin"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50/80 hover:bg-indigo-100 transition-colors"
                          >
                            <ShieldCheck className="w-4 h-4 text-indigo-600" />
                            <span>Trung tâm Quản trị (/admin)</span>
                          </Link>
                          <Link
                            href="/admin/companies"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-indigo-700 hover:bg-indigo-50 transition-colors"
                          >
                            <Building2 className="w-4 h-4 text-emerald-600" />
                            <span>Duyệt Doanh nghiệp &amp; Credit</span>
                          </Link>
                          <Link
                            href="/admin/interviews"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-indigo-700 hover:bg-indigo-50 transition-colors"
                          >
                            <Sparkles className="w-4 h-4 text-amber-600" />
                            <span>Giám sát PV AI &amp; Gian lận</span>
                          </Link>
                          <Link
                            href="/admin/catalog"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-indigo-700 hover:bg-indigo-50 transition-colors"
                          >
                            <Layers className="w-4 h-4 text-purple-600" />
                            <span>Danh mục &amp; Kho mẫu CV</span>
                          </Link>
                        </>
                      ) : currentUser.role === "RECRUITER" ? (
                        <>
                          <Link
                            href="/studio/campaigns?tab=profile"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <Building2 className="w-4 h-4 text-emerald-600" />
                            <span>Thông tin cá nhân & Công ty</span>
                          </Link>

                          <Link
                            href="/studio/campaigns?tab=jobs"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <Briefcase className="w-4 h-4 text-blue-600" />
                            <span>Quản lý tin tuyển dụng</span>
                          </Link>

                          <Link
                            href="/studio/campaigns?tab=jobs&action=create_job"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-emerald-700 bg-emerald-50/60 hover:bg-emerald-100 transition-colors"
                          >
                            <Plus className="w-4 h-4 text-emerald-600" />
                            <span>Đăng tin tuyển dụng mới</span>
                          </Link>

                          <Link
                            href="/studio/campaigns?tab=campaigns"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <Layers className="w-4 h-4 text-purple-600" />
                            <span>Chiến dịch tuyển dụng</span>
                          </Link>

                          <Link
                            href="/studio/talent-pool"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <Users className="w-4 h-4 text-teal-600" />
                            <span>Kho ứng viên chủ động IT</span>
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link
                            href="/cv-builder/manage"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <FileText className="w-4 h-4 text-emerald-600" />
                            <span>Quản lý CV & Hồ sơ ứng tuyển</span>
                          </Link>

                          <Link
                            href="/cv-builder/templates"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <Plus className="w-4 h-4 text-blue-600" />
                            <span>Tạo CV mới từ mẫu chuẩn</span>
                          </Link>

                          <Link
                            href="/jobs"
                            onClick={() => setIsUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <Briefcase className="w-4 h-4 text-purple-600" />
                            <span>Việc làm đã ứng tuyển & Phỏng vấn AI</span>
                          </Link>
                        </>
                      )}

                      <div className="my-1.5 border-t border-slate-100" />

                      <button
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          handleLogout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Đăng xuất tài khoản</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs shadow-emerald-600/30 transition-all hover:shadow-md"
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>

    <AuthRequiredModal
      isOpen={authModalOpen}
      onClose={() => {
        setAuthModalOpen(false);
        setPendingRedirectHref(null);
      }}
      onLoginSuccess={() => {
        checkUserAuth();
        const target = pendingRedirectHref;
        setAuthModalOpen(false);
        setPendingRedirectHref(null);
        if (target) {
          router.push(target);
        }
      }}
      actionTitle={authActionTitle}
    />
    </>
  );
}
