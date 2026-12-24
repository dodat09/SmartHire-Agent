"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  Percent,
  TrendingUp,
  ArrowRight,
  PiggyBank,
  Calendar,
  DollarSign
} from "lucide-react";

export default function CompoundInterestPage() {
  const [initialAmount, setInitialAmount] = useState<number>(50000000);
  const [monthlyContribution, setMonthlyContribution] = useState<number>(5000000);
  const [rate, setRate] = useState<number>(8);
  const [years, setYears] = useState<number>(5);

  // Future value calculation
  const monthlyRate = rate / 100 / 12;
  const totalMonths = years * 12;

  let totalFutureValue = initialAmount * Math.pow(1 + monthlyRate, totalMonths);
  for (let m = 1; m <= totalMonths; m++) {
    totalFutureValue += monthlyContribution * Math.pow(1 + monthlyRate, totalMonths - m);
  }

  const totalPrincipal = initialAmount + monthlyContribution * totalMonths;
  const totalInterest = Math.max(0, totalFutureValue - totalPrincipal);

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
            <span className="font-semibold text-white">Tính lãi suất kép</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Công Cụ Tính Lãi Suất Kép & Lập Kế Hoạch Đầu Tư
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl">
            Sức mạnh của lãi kép được mệnh danh là kỳ quan thứ 8 của thế giới. Xem giá trị tài sản tích lũy của bạn tăng trưởng theo thời gian.
          </p>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Controls */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-5">
            <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-wider pb-3 border-b border-slate-100 flex items-center gap-2">
              <Percent className="w-5 h-5 text-emerald-600" />
              Thiết lập thông số đầu tư
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Số tiền gốc ban đầu
                </label>
                <input
                  type="number"
                  value={initialAmount}
                  onChange={(e) => setInitialAmount(Number(e.target.value) || 0)}
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Số tiền tích lũy định kỳ hàng tháng
                </label>
                <input
                  type="number"
                  value={monthlyContribution}
                  onChange={(e) => setMonthlyContribution(Number(e.target.value) || 0)}
                  className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Lãi suất kỳ vọng (%/năm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={rate}
                    onChange={(e) => setRate(Number(e.target.value) || 0)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Thời gian gửi (Số năm)
                  </label>
                  <input
                    type="number"
                    value={years}
                    onChange={(e) => setYears(Number(e.target.value) || 1)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Results Summary */}
          <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl space-y-6">
            <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider pb-3 border-b border-slate-700">
              Tổng kết sau {years} năm
            </h3>

            <div className="space-y-4 text-xs">
              <div className="p-4 bg-emerald-500/20 border border-emerald-500/30 rounded-2xl space-y-1">
                <span className="text-[11px] text-emerald-300 font-semibold">Tổng tài sản nhận được:</span>
                <div className="text-2xl sm:text-3xl font-black text-emerald-400">
                  {Math.round(totalFutureValue).toLocaleString("vi-VN")} đ
                </div>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-700">
                <span className="text-slate-400">Tổng tiền gốc đã nộp:</span>
                <span className="font-bold text-sm">{Math.round(totalPrincipal).toLocaleString("vi-VN")} đ</span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-700">
                <span className="text-slate-400">Tổng tiền lãi sinh ra:</span>
                <span className="font-bold text-sm text-amber-400">
                  +{Math.round(totalInterest).toLocaleString("vi-VN")} đ
                </span>
              </div>
            </div>

            <Link
              href="/tools/savings-plan"
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs text-center flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <span>Lập kế hoạch tiết kiệm chi tiết</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
