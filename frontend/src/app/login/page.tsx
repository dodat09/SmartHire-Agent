"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Sparkles, Eye, EyeOff, ArrowRight, AlertCircle, Loader2, CheckCircle2 } from "lucide-react";
import { fetchApi } from "@/lib/api";
import { triggerGoogleLogin } from "@/lib/googleAuth";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const registered = searchParams.get("registered");
  const emailParam = searchParams.get("email");
  const roleParam = searchParams.get("role");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Xử lý kiểm tra phiên đăng nhập và nhận diện vừa đăng ký thành công
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (registered === "success") {
        // Xóa sạch token cũ để tránh redirect nhầm
        localStorage.removeItem("smarthire_access_token");
        localStorage.removeItem("smarthire_refresh_token");
        localStorage.removeItem("smarthire_user");
        window.dispatchEvent(new Event("auth_state_change"));

        if (emailParam) {
          setEmail(emailParam);
        }
        setSuccessMsg(
          roleParam === "recruiter"
            ? "Đăng ký tài khoản Nhà tuyển dụng thành công! Vui lòng nhập mật khẩu để đăng nhập."
            : "Đăng ký tài khoản Ứng viên thành công! Vui lòng nhập mật khẩu để đăng nhập."
        );
      } else {
        // Nếu người dùng đã đăng nhập từ trước, tự động chuyển về màn hình chính (Trang chủ)
        const token = localStorage.getItem("smarthire_access_token");
        if (token) {
          window.location.href = "/";
        }
      }
    }
  }, [registered, emailParam, roleParam]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    console.log("[LOGIN] Submitting login request for:", email);

    if (!email.trim() || !password) {
      setError("Vui lòng nhập đầy đủ Email và Mật khẩu.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetchApi("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (res && res.access_token) {
        localStorage.setItem("smarthire_access_token", res.access_token);
        localStorage.setItem("smarthire_refresh_token", res.refresh_token);
        localStorage.setItem("smarthire_user", JSON.stringify(res.user));

        setSuccessMsg("Đăng nhập thành công! Đang chuyển hướng...");
        // Thông báo đồng bộ trạng thái đăng nhập cho Navbar
        window.dispatchEvent(new Event("auth_state_change"));

        const targetPath = res.user?.role === "ADMIN" ? "/admin" : "/";
        setTimeout(() => {
          window.location.href = targetPath;
        }, 300);
      }
    } catch (err: any) {
      setError(err.message || "Email hoặc mật khẩu không chính xác.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setError(null);
    triggerGoogleLogin({
      role: (roleParam as any) || "CANDIDATE",
      onLoading: (val) => setGoogleLoading(val),
      onError: (err) => setError(err),
      onSuccess: () => {
        setSuccessMsg("Đăng nhập Google thành công! Đang chuyển hướng...");
        setTimeout(() => {
          window.location.href = "/";
        }, 300);
      },
    });
  };

  return (
    <div suppressHydrationWarning className="min-h-screen bg-slate-50 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Decorative background shapes */}
      <div className="absolute top-0 left-0 w-80 h-80 bg-emerald-100/60 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-teal-100/50 rounded-full blur-3xl translate-x-1/3 translate-y-1/3 pointer-events-none" />

      {/* Main Card Container */}
      <div suppressHydrationWarning className="w-full max-w-[460px] bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-slate-200/50 p-8 sm:p-10 relative z-10 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-xs group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-2xl tracking-tight text-slate-900">
              Smart<span className="text-emerald-600">Hire</span>
            </span>
          </Link>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Chào mừng quay trở lại</h1>
        </div>

        {/* Success notification */}
        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Error notification */}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Google Login Button */}
        <div>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={googleLoading || loading}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-all shadow-2xs flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
          >
            {googleLoading ? (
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
        <form
          action="#"
          onSubmit={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleLogin(e);
          }}
          className="space-y-4"
        >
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
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-full bg-[#00b14f] hover:bg-[#009643] text-white font-bold text-xs tracking-wide shadow-md shadow-emerald-600/30 transition-all flex items-center justify-center gap-2 hover:shadow-lg disabled:opacity-60 mt-2 cursor-pointer"
          >
            {loading ? (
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
          <Link href="/register" className="font-bold text-emerald-600 hover:text-emerald-700 hover:underline">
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

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs text-slate-500 font-medium">Đang tải trang đăng nhập...</span>
          </div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
