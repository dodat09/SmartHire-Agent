"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  Briefcase,
  ShieldCheck,
  Calendar,
  AlertCircle,
  ArrowRight
} from "lucide-react";

export default function UnemploymentInsurancePage() {
  const [avgSalary, setAvgSalary] = useState<number>(15000000);
  const [monthsContributed, setMonthsContributed] = useState<number>(36);

  // Mức hưởng trợ cấp BHTN = 60% mức bình quân tiền lương đóng BHTN 6 tháng liền kề
  const monthlyAllowance = avgSalary * 0.6;

  // Số tháng hưởng: Đóng đủ 12 - 36 tháng được hưởng 3 tháng; sau đó cứ thêm 12 tháng được hưởng thêm 1 tháng (tối đa không quá 12 tháng).
  const calculateDuration = (months: number) => {
    if (months < 12) return 0;
    if (months <= 36) return 3;
    const extra = Math.floor((months - 36) / 12);
    return Math.min(12, 3 + extra);
  };

  const durationMonths = calculateDuration(monthsContributed);
  const totalAllowance = monthlyAllowance * durationMonths;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-text">
      <Navbar />

      <section className="bg-gradient-to-r from-emerald-600 to-[#009643] text-white py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-3">
          <nav className="text-xs text-emerald-100 flex items-center gap-2">
            <Link href="/" className="hover:underline">Trang chủ</Link>
            <span>&gt;</span>
            <Link href="/tools/interview-questions" className="hover:underline">Công cụ</Link>
            <span>&gt;</span>
            <span className="font-semibold text-white">Tính bảo hiểm thất nghiệp (BHTN)</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Công Cụ Tính Bảo Hiểm Thất Nghiệp (BHTN) 2026
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl">
            Căn cứ theo Luật Việc làm hiện hành: Mức hưởng bằng 60% mức bình quân tiền lương tháng đóng BHTN của 06 tháng liền kề trước khi nghỉ việc.
          </p>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-5">
            <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-wider pb-3 border-b border-slate-100 flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-emerald-600" />
              Thông số đóng bảo hiểm
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Mức lương bình quân đóng BHTN 6 tháng gần nhất
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={avgSalary}
                    onChange={(e) => setAvgSalary(Number(e.target.value) || 0)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                  />
                  <span className="absolute right-4 top-3.5 text-xs text-slate-400 font-bold">VNĐ</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Tổng thời gian đã đóng BHTN chưa hưởng (Số tháng)
                </label>
                <input
                  type="number"
                  value={monthsContributed}
                  onChange={(e) => setMonthsContributed(Number(e.target.value) || 0)}
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="p-4 bg-blue-50/70 border border-blue-100 rounded-2xl text-xs text-blue-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-blue-600" />
                Điều kiện hưởng:
              </div>
              <p>• Đã chấm dứt hợp đồng lao động đúng quy định.</p>
              <p>• Đã đóng BHTN từ đủ 12 tháng trở lên trong vòng 24 tháng trước khi nghỉ việc.</p>
              <p>• Đã nộp hồ sơ hưởng trợ cấp tại Trung tâm Dịch vụ Việc làm trong hạn 03 tháng.</p>
            </div>
          </div>

          <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl space-y-6">
            <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider pb-3 border-b border-slate-700">
              Mức trợ cấp được nhận
            </h3>

            <div className="space-y-4 text-xs">
              <div className="p-4 bg-emerald-500/20 border border-emerald-500/30 rounded-2xl space-y-1">
                <span className="text-[11px] text-emerald-300 font-semibold">Trợ cấp mỗi tháng (60%):</span>
                <div className="text-2xl sm:text-3xl font-black text-emerald-400">
                  {Math.round(monthlyAllowance).toLocaleString("vi-VN")} đ / tháng
                </div>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-700">
                <span className="text-slate-400">Số tháng được hưởng:</span>
                <span className="font-bold text-sm text-amber-300">{durationMonths} tháng</span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-700">
                <span className="text-slate-400">Tổng số tiền trợ cấp:</span>
                <span className="font-bold text-base text-white">
                  {Math.round(totalAllowance).toLocaleString("vi-VN")} đ
                </span>
              </div>
            </div>

            <Link
              href="/jobs"
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs text-center flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <span>Tìm cơ hội việc làm mới ngay</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
