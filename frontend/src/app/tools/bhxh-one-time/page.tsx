"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  KeyRound,
  ShieldCheck,
  Info,
  ArrowRight
} from "lucide-react";

export default function BhxhOneTimePage() {
  const [avgSalary, setAvgSalary] = useState<number>(12000000);
  const [yearsBefore2014, setYearsBefore2014] = useState<number>(0);
  const [yearsAfter2014, setYearsAfter2014] = useState<number>(3);

  // Mức hưởng BHXH 1 lần = (1.5 x năm trước 2014 + 2 x năm từ 2014) x Bình quân tiền lương
  const totalMultiplier = yearsBefore2014 * 1.5 + yearsAfter2014 * 2.0;
  const totalPayout = avgSalary * totalMultiplier;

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
            <span className="font-semibold text-white">Tính bảo hiểm xã hội (BHXH) một lần</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Công Cụ Tính Bảo Hiểm Xã Hội (BHXH) Một Lần 2026
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl">
            Tính toán chuẩn xác số tiền nhận được dựa trên mức lương bình quân đóng BHXH và hệ số năm đóng trước/sau năm 2014.
          </p>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-5">
            <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-wider pb-3 border-b border-slate-100 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-emerald-600" />
              Thông số đóng BHXH
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Mức bình quân tiền lương đóng BHXH toàn bộ thời gian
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Số năm đóng trước 2014 (Hệ số 1.5)
                  </label>
                  <input
                    type="number"
                    value={yearsBefore2014}
                    onChange={(e) => setYearsBefore2014(Number(e.target.value) || 0)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Số năm đóng từ 2014 (Hệ số 2.0)
                  </label>
                  <input
                    type="number"
                    value={yearsAfter2014}
                    onChange={(e) => setYearsAfter2014(Number(e.target.value) || 0)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 bg-emerald-50/70 border border-emerald-100 rounded-2xl text-xs text-emerald-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Info className="w-4 h-4 text-emerald-600" />
                Công thức tính Luật BHXH:
              </div>
              <p>• Cứ mỗi năm đóng trước 2014 = <strong>1.5 tháng</strong> mức bình quân tiền lương.</p>
              <p>• Cứ mỗi năm đóng từ 2014 trở đi = <strong>2.0 tháng</strong> mức bình quân tiền lương.</p>
            </div>
          </div>

          <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl space-y-6">
            <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider pb-3 border-b border-slate-700">
              Số tiền BHXH 1 lần ước tính
            </h3>

            <div className="space-y-4 text-xs">
              <div className="p-4 bg-emerald-500/20 border border-emerald-500/30 rounded-2xl space-y-1">
                <span className="text-[11px] text-emerald-300 font-semibold">Tổng số tiền nhận được:</span>
                <div className="text-2xl sm:text-3xl font-black text-emerald-400">
                  {Math.round(totalPayout).toLocaleString("vi-VN")} đ
                </div>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-700">
                <span className="text-slate-400">Tổng hệ số tháng lương:</span>
                <span className="font-bold text-sm text-amber-300">{totalMultiplier} tháng</span>
              </div>
            </div>

            <Link
              href="/tools/savings-plan"
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs text-center flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <span>Xem kế hoạch tích lũy tài chính</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
