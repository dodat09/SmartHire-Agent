"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, Eye, EyeOff, Building2, User, ArrowRight, AlertCircle, Loader2, Coins } from "lucide-react";
import { fetchApi } from "@/lib/api";
import HanoiLocationSelect from "@/components/HanoiLocationSelect";

export default function RegisterPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"CANDIDATE" | "RECRUITER">("CANDIDATE");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State for Candidate
  const [candForm, setCandForm] = useState({
    fullName: "",
    email: "",
    password: "",
    phone: "",
    districtHanoi: "Cầu Giấy",
    desiredLevel: "JUNIOR",
  });

  // Form State for Recruiter
  const [recForm, setRecForm] = useState({
    fullName: "",
    email: "",
    password: "",
    phone: "",
    companyName: "",
    taxCode: "",
    districtHanoi: "Cầu Giấy",
    companyType: "PRODUCT",
  });

  const handleRegisterCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      // Xóa phiên đăng nhập cũ nếu có
      localStorage.removeItem("smarthire_access_token");
      localStorage.removeItem("smarthire_refresh_token");
      localStorage.removeItem("smarthire_user");

      const res = await fetchApi("/auth/register/candidate", {
        method: "POST",
        body: JSON.stringify({
          email: candForm.email.trim(),
          password: candForm.password,
          full_name: candForm.fullName.trim(),
          phone: candForm.phone.trim() || undefined,
          district_hanoi: candForm.districtHanoi,
          desired_level: candForm.desiredLevel,
          preferred_districts_hanoi: [candForm.districtHanoi],
        }),
      });

      if (res) {
        // Đăng ký thành công: Chuyển hướng sang màn Login kèm query param để hiển thị thông báo và điền sẵn email
        router.push(`/login?registered=success&email=${encodeURIComponent(candForm.email.trim())}`);
      }
    } catch (err: any) {
      setError(err.message || "Đăng ký thất bại. Vui lòng kiểm tra lại thông tin.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterRecruiter = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      // Xóa phiên đăng nhập cũ nếu có
      localStorage.removeItem("smarthire_access_token");
      localStorage.removeItem("smarthire_refresh_token");
      localStorage.removeItem("smarthire_user");

      const res = await fetchApi("/auth/register/recruiter", {
        method: "POST",
        body: JSON.stringify({
          email: recForm.email.trim(),
          password: recForm.password,
          full_name: recForm.fullName.trim(),
          phone: recForm.phone.trim(),
          company_name: recForm.companyName.trim(),
          tax_code: recForm.taxCode.trim(),
          district_hanoi: recForm.districtHanoi,
          company_type: recForm.companyType,
        }),
      });

      if (res) {
        // Đăng ký thành công: Chuyển hướng sang màn Login kèm query param
        router.push(`/login?registered=success&email=${encodeURIComponent(recForm.email.trim())}&role=recruiter`);
      }
    } catch (err: any) {
      setError(err.message || "Đăng ký nhà tuyển dụng thất bại. Vui lòng kiểm tra lại thông tin và mã số thuế.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 relative py-12">
      <div className="w-full max-w-[520px] bg-white rounded-3xl border border-slate-200/90 shadow-xl p-8 sm:p-10 relative z-10 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-xs">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-2xl tracking-tight text-slate-900">
              Smart<span className="text-emerald-600">Hire</span>
            </span>
          </Link>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Tạo tài khoản mới</h1>
          <p className="text-xs text-slate-500">Gia nhập hệ sinh thái tuyển dụng nhân lực CNTT thông minh tại Hà Nội</p>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab("CANDIDATE");
              setError(null);
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeTab === "CANDIDATE" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <User className="w-4 h-4" />
            Ứng viên tìm việc
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("RECRUITER");
              setError(null);
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              activeTab === "RECRUITER" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Building2 className="w-4 h-4" />
            Nhà tuyển dụng
          </button>
        </div>



        {/* Error notification */}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form Candidate */}
        {activeTab === "CANDIDATE" ? (
          <form onSubmit={handleRegisterCandidate} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Họ và tên</label>
              <input
                type="text"
                required
                placeholder="Nhập họ và tên"
                value={candForm.fullName}
                onChange={(e) => setCandForm({ ...candForm, fullName: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Email cá nhân</label>
              <input
                type="email"
                required
                placeholder="Nhập email"
                value={candForm.email}
                onChange={(e) => setCandForm({ ...candForm, email: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Mật khẩu (tối thiểu 6 ký tự)</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={candForm.password}
                  onChange={(e) => setCandForm({ ...candForm, password: e.target.value })}
                  className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">Số điện thoại</label>
                <input
                  type="tel"
                  placeholder="Nhập Số điện thoại"
                  value={candForm.phone}
                  onChange={(e) => setCandForm({ ...candForm, phone: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">Quận/Huyện Hà Nội</label>
                <HanoiLocationSelect
                  value={candForm.districtHanoi}
                  onChange={(val) => setCandForm({ ...candForm, districtHanoi: val })}
                  align="right"
                  placeholder="Chọn quận/huyện..."
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-[#00b14f] hover:bg-[#009643] text-white font-bold text-xs tracking-wide shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60 mt-3"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Đăng ký Ứng viên"}
            </button>
          </form>
        ) : (
          /* Form Recruiter */
          <form onSubmit={handleRegisterRecruiter} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Tên công ty / doanh nghiệp</label>
              <input
                type="text"
                required
                placeholder="Công ty Cổ phần Công nghệ..."
                value={recForm.companyName}
                onChange={(e) => setRecForm({ ...recForm, companyName: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">Mã số thuế (10 hoặc 13 số)</label>
                <input
                  type="text"
                  required
                  placeholder="0101234567"
                  value={recForm.taxCode}
                  onChange={(e) => setRecForm({ ...recForm, taxCode: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">Văn phòng tại Hà Nội</label>
                <HanoiLocationSelect
                  value={recForm.districtHanoi}
                  onChange={(val) => setRecForm({ ...recForm, districtHanoi: val })}
                  align="right"
                  placeholder="Chọn quận/huyện..."
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Họ và tên người đại diện HR</label>
              <input
                type="text"
                required
                placeholder="Trần Thị B"
                value={recForm.fullName}
                onChange={(e) => setRecForm({ ...recForm, fullName: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">Email doanh nghiệp</label>
                <input
                  type="email"
                  required
                  placeholder="hr@company.com"
                  value={recForm.email}
                  onChange={(e) => setRecForm({ ...recForm, email: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">Số điện thoại liên hệ</label>
                <input
                  type="tel"
                  required
                  placeholder="02473008899"
                  value={recForm.phone}
                  onChange={(e) => setRecForm({ ...recForm, phone: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">Mật khẩu</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={recForm.password}
                onChange={(e) => setRecForm({ ...recForm, password: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-[#00b14f] hover:bg-[#009643] text-white font-bold text-xs tracking-wide shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60 mt-3"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Đăng ký Doanh nghiệp"}
            </button>
          </form>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-slate-600 pt-2 border-t border-slate-100">
          Bạn đã có tài khoản?{" "}
          <Link href="/login" className="font-bold text-emerald-600 hover:text-emerald-700 hover:underline">
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    </div>
  );
}
