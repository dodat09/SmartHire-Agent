"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  X,
  Sparkles,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
  Briefcase
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import { triggerGoogleLogin } from "@/lib/googleAuth";

interface AuthRequiredModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: any) => void;
  actionTitle?: string; // Ví dụ: "ứng tuyển vị trí này" hoặc "lưu việc làm"
  jobTitle?: string;
  companyName?: string;
}

export default function AuthRequiredModal({
  isOpen,
  onClose,
  onLoginSuccess,
  actionTitle = "ứng tuyển công việc này",
  jobTitle,
  companyName,
}: AuthRequiredModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!email.trim() || !password) {
      setErrorMsg("Vui lòng nhập đầy đủ Email và Mật khẩu.");
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetchApi<any>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (res && res.access_token) {
        localStorage.setItem("smarthire_access_token", res.access_token);
        localStorage.setItem("smarthire_refresh_token", res.refresh_token);
        localStorage.setItem("smarthire_user", JSON.stringify(res.user));

        // Thông báo đồng bộ trạng thái đăng nhập cho toàn hệ thống
        window.dispatchEvent(new Event("auth_state_change"));

        onClose();
        onLoginSuccess(res.user);
      } else {
        setErrorMsg("Không nhận được mã xác thực từ máy chủ.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Email hoặc mật khẩu không chính xác.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setErrorMsg(null);
    triggerGoogleLogin({
      role: "CANDIDATE",
      onLoading: (val) => setIsGoogleLoading(val),
      onError: (err) => setErrorMsg(err),
      onSuccess: (user) => {
        onClose();
        onLoginSuccess(user);
      },
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div
        className="w-full max-w-[460px] max-h-[calc(100vh-32px)] overflow-y-auto bg-white rounded-3xl border border-slate-200/90 shadow-2xl p-8 sm:p-10 relative space-y-6 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Nút Đóng Modal */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Brand Header (Giống 100% màn /login) */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-2xl tracking-tight text-slate-900">
              Smart<span className="text-emerald-600">Hire</span>
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Chào mừng quay trở lại
          </h2>
          {actionTitle && (
            <p className="text-xs text-slate-500">
              Đăng nhập để {actionTitle}
            </p>
          )}
          {jobTitle && (
            <div className="mt-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200/70 text-[11px] text-emerald-800 flex items-center justify-center gap-2 max-w-sm mx-auto">
              <Briefcase className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-semibold truncate">{jobTitle}</span>
              {companyName && <span className="text-emerald-600 shrink-0">({companyName})</span>}
            </div>
          )}
        </div>

        {/* Error notification */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Google Login Button */}
        <div>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isGoogleLoading || isLoading}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-all shadow-2xs flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
          >
            {isGoogleLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
                <span>Đang kết nối Google...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Đăng nhập bằng Google</span>
              </>
            )}
          </button>
        </div>

        {/* Divider */}
        <div className="relative flex items-center justify-center">
          <div className="border-t border-slate-200 w-full" />
          <span className="bg-white px-3 text-[11px] font-medium text-slate-400 uppercase tracking-wider relative shrink-0">
            Hoặc đăng nhập bằng email
          </span>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">Email</label>
            <input
              type="email"
              required
              placeholder="Nhập email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
            />
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">Password</label>
              <Link
                href="/forgot-password"
                onClick={onClose}
                className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 transition-colors"
              >
                Quên mật khẩu?
              </Link>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading || isGoogleLoading}
            className="w-full py-3 rounded-full bg-[#00b14f] hover:bg-[#009643] text-white font-bold text-xs tracking-wide shadow-md shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 hover:shadow-lg disabled:opacity-60 mt-2 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <>
                <span>Đăng nhập</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Footer Link to Register */}
        <div className="text-center text-xs text-slate-600 pt-1">
          Bạn chưa có tài khoản?{" "}
          <Link
            href="/register"
            onClick={onClose}
            className="font-bold text-emerald-600 hover:text-emerald-700 hover:underline"
          >
            Đăng ký ngay
          </Link>
        </div>

        {/* Support Note */}
        <div className="border-t border-slate-100 pt-4 text-center">
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Bạn gặp khó khăn khi tạo tài khoản? Vui lòng gọi tới số{" "}
            <strong className="text-emerald-700">1900 068 889</strong> | Nhánh 2 (giờ hành chính).
          </p>
        </div>
      </div>
    </div>
  );
}
