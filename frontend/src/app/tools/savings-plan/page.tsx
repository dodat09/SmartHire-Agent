"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  PiggyBank,
  Target,
  Calendar,
  CheckCircle2,
  ArrowRight,
  TrendingUp
} from "lucide-react";

export default function SavingsPlanPage() {
  const [targetGoal, setTargetGoal] = useState<number>(200000000);
  const [currentSavings, setCurrentSavings] = useState<number>(30000000);
  const [months, setMonths] = useState<number>(24);

  const remaining = Math.max(0, targetGoal - currentSavings);
  const monthlyNeed = months > 0 ? remaining / months : 0;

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
            <span className="font-semibold text-white">Lập kế hoạch tiết kiệm</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Lập Kế Hoạch Tiết Kiệm & Quản Lý Tài Chính Cá Nhân
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl">
            Đặt mục tiêu tài chính rõ ràng (mua nhà, mua xe, học tập, kết hôn, dự phòng khẩn cấp) và tính toán số tiền cần trích lập mỗi tháng.
          </p>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-5">
            <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-wider pb-3 border-b border-slate-100 flex items-center gap-2">
              <Target className="w-5 h-5 text-emerald-600" />
              Mục tiêu của bạn
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Số tiền mục tiêu cần đạt được
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={targetGoal}
                    onChange={(e) => setTargetGoal(Number(e.target.value) || 0)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                  />
                  <span className="absolute right-4 top-3.5 text-xs text-slate-400 font-bold">VNĐ</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Số tiền hiện có sẵn
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={currentSavings}
                    onChange={(e) => setCurrentSavings(Number(e.target.value) || 0)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                  />
                  <span className="absolute right-4 top-3.5 text-xs text-slate-400 font-bold">VNĐ</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Thời gian đạt mục tiêu (Số tháng)
                </label>
                <input
                  type="number"
                  value={months}
                  onChange={(e) => setMonths(Number(e.target.value) || 1)}
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl space-y-6">
            <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider pb-3 border-b border-slate-700">
              Kế hoạch hành động hàng tháng
            </h3>

            <div className="space-y-4 text-xs">
              <div className="p-4 bg-emerald-500/20 border border-emerald-500/30 rounded-2xl space-y-1">
                <span className="text-[11px] text-emerald-300 font-semibold">Cần tiết kiệm mỗi tháng:</span>
                <div className="text-2xl sm:text-3xl font-black text-emerald-400">
                  {Math.round(monthlyNeed).toLocaleString("vi-VN")} đ / tháng
                </div>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-700">
                <span className="text-slate-400">Còn thiếu:</span>
                <span className="font-bold text-sm text-amber-300">{remaining.toLocaleString("vi-VN")} đ</span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-700">
                <span className="text-slate-400">Thời gian thực hiện:</span>
                <span className="font-bold text-sm text-white">{months} tháng ({(months / 12).toFixed(1)} năm)</span>
              </div>
            </div>

            <Link
              href="/tools/compound-interest"
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs text-center flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <span>Kết hợp đầu tư sinh lãi suất kép</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
