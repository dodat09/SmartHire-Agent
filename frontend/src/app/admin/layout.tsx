"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Building2,
  Briefcase,
  FileText,
  Sparkles,
  Layers,
  Bell,
  ShieldCheck,
  LogOut,
  Home,
  Lock,
} from "lucide-react";

const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Tổng quan & Phân tích", icon: LayoutDashboard },
  { href: "/admin/users", label: "Người dùng & Phân quyền", icon: Users },
  { href: "/admin/companies", label: "Doanh nghiệp & E-KYC", icon: Building2 },
  { href: "/admin/jobs", label: "Tin tuyển dụng", icon: Briefcase },
  { href: "/admin/applications", label: "Hồ sơ & Gian lận CV", icon: FileText },
  { href: "/admin/interviews", label: "Phỏng vấn AI & Liêm chính", icon: Sparkles },
  { href: "/admin/catalog", label: "Danh mục & Mẫu CV", icon: Layers },
  { href: "/admin/logs", label: "Audit Logs & Thông báo", icon: Bell },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const [adminUser, setAdminUser] = useState<{ full_name: string; email?: string; role: string } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("smarthire_user");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.role === "ADMIN") {
          setAdminUser(parsed);
        }
      }
    } catch {}
    setAuthChecked(true);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("smarthire_access_token");
    localStorage.removeItem("smarthire_refresh_token");
    localStorage.removeItem("smarthire_user");
    window.dispatchEvent(new Event("auth_state_change"));
    router.push("/login");
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-sm">
        Đang xác thực quyền Quản trị viên...
      </div>
    );
  }

  if (!adminUser) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-white">Khu vực dành riêng cho Quản trị viên</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Tài khoản hiện tại không có quyền <span className="text-indigo-300 font-bold">ADMIN</span> hoặc chưa đăng nhập.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href="/login"
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
            >
              Đăng nhập tài khoản Admin
            </Link>
            <Link
              href="/"
              className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition"
            >
              Về Trang chủ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex font-sans text-slate-800">
      {/* SIDEBAR */}
      <aside className="w-64 bg-slate-950 text-slate-200 flex flex-col shrink-0 border-r border-slate-800 sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-extrabold text-sm text-white tracking-tight">SmartHire Admin</div>
            <div className="text-[10px] text-indigo-400 font-semibold uppercase tracking-wider">
              Control Center
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-900"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-slate-400"}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2.5 bg-slate-900/50">
          <div className="text-xs">
            <div className="font-bold text-white truncate">{adminUser.full_name}</div>
            <div className="text-[11px] text-slate-400 truncate">{adminUser.email}</div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold flex items-center justify-center gap-1 transition"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Trang chủ</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="py-1.5 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            Hệ thống Quản trị Tuyển dụng Thông minh SmartHire Hà Nội
          </div>
          <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-bold">
            ADMIN ACCESS
          </span>
        </header>
        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
