"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Lock, LogIn, Home, Loader2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import AuthRequiredModal from "@/components/AuthRequiredModal";

interface RequireAuthGuardProps {
  children: React.ReactNode;
  actionTitle?: string;
  description?: string;
}

function hasClientSession(): boolean {
  if (typeof window === "undefined") return false;
  const token = localStorage.getItem("smarthire_access_token");
  const userStr = localStorage.getItem("smarthire_user");
  return Boolean(token && userStr);
}

export default function RequireAuthGuard({
  children,
  actionTitle = "truy cập trang này",
  description = "Bạn cần đăng nhập tài khoản SmartHire để sử dụng đầy đủ tính năng và bảo mật dữ liệu cá nhân.",
}: RequireAuthGuardProps) {
  const [checked, setChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const syncAuth = useCallback(() => {
    const loggedIn = hasClientSession();
    setIsAuthenticated(loggedIn);
    setChecked(true);
    if (!loggedIn) {
      setIsModalOpen(true);
    } else {
      setIsModalOpen(false);
    }
  }, []);

  useEffect(() => {
    syncAuth();
    window.addEventListener("auth_state_change", syncAuth);
    window.addEventListener("storage", syncAuth);
    return () => {
      window.removeEventListener("auth_state_change", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, [syncAuth]);

  if (!checked) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex items-center gap-2.5 text-slate-500 text-sm">
            <Loader2 className="w-5 h-5 text-emerald-600 animate-spin" />
            <span>Đang kiểm tra trạng thái đăng nhập...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-7 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-emerald-600">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-extrabold text-slate-900">
                Yêu cầu đăng nhập
              </h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                {description}
              </p>
            </div>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập để tiếp tục</span>
              </button>
              <Link
                href="/"
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all"
              >
                <Home className="w-4 h-4 text-slate-400" />
                <span>Về trang chủ</span>
              </Link>
            </div>
          </div>
        </main>

        <AuthRequiredModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onLoginSuccess={() => {
            setIsAuthenticated(true);
            setIsModalOpen(false);
          }}
          actionTitle={actionTitle}
        />
      </div>
    );
  }

  return <>{children}</>;
}

