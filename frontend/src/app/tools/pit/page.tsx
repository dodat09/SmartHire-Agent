"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  Calculator,
  Receipt,
  ArrowRight,
  ShieldCheck,
  HelpCircle,
  TrendingDown,
  Info
} from "lucide-react";

export default function PersonalIncomeTaxPage() {
  const [income, setIncome] = useState<number>(30000000);
  const [dependents, setDependents] = useState<number>(0);
  const [insurance, setInsurance] = useState<number>(3150000);

  // Self deduction: 11,000,000 VND/month
  const selfDeduction = 11000000;
  // Dependent deduction: 4,400,000 VND/person/month
  const dependentDeduction = dependents * 4400000;
  // Total deductions
  const totalDeductions = selfDeduction + dependentDeduction + insurance;

  // Taxable income
  const taxableIncome = Math.max(0, income - totalDeductions);

  // 7 progressive tax brackets (Biểu thuế lũy tiến 7 bậc Việt Nam)
  const calculateTax = (amount: number) => {
    if (amount <= 0) return 0;
    if (amount <= 5000000) return amount * 0.05;
    if (amount <= 10000000) return 250000 + (amount - 5000000) * 0.1;
    if (amount <= 18000000) return 750000 + (amount - 10000000) * 0.15;
    if (amount <= 32000000) return 1950000 + (amount - 18000000) * 0.2;
    if (amount <= 52000000) return 4750000 + (amount - 32000000) * 0.25;
    if (amount <= 80000000) return 9750000 + (amount - 52000000) * 0.3;
    return 18150000 + (amount - 80000000) * 0.35;
  };

  const taxAmount = calculateTax(taxableIncome);
  const netIncome = income - insurance - taxAmount;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-text">
      <Navbar />

      {/* Hero Header */}
      <section className="bg-gradient-to-r from-emerald-600 to-[#009643] text-white py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-3">
          <nav className="text-xs text-emerald-100 flex items-center gap-2">
            <Link href="/" className="hover:underline">Trang chủ</Link>
            <span>&gt;</span>
            <Link href="/tools/interview-questions" className="hover:underline">Công cụ</Link>
            <span>&gt;</span>
            <span className="font-semibold text-white">Tính thuế thu nhập cá nhân (TNCN)</span>
          </nav>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Công cụ Tính Thuế Thu Nhập Cá Nhân (TNCN) 2026
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl">
            Cập nhật theo biểu thuế lũy tiến từng phần 7 bậc mới nhất, giảm trừ gia cảnh 11 triệu đồng/tháng cho bản thân và 4.4 triệu đồng/người phụ thuộc.
          </p>
        </div>
      </section>

      {/* Calculator Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Input Panel */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
            <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-wider pb-3 border-b border-slate-100 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-emerald-600" />
              Thông số tính thuế
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Thu nhập chịu thuế (Gross / tháng)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={income}
                    onChange={(e) => setIncome(Number(e.target.value) || 0)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-hidden focus:border-emerald-500 bg-slate-50"
                  />
                  <span className="absolute right-4 top-3.5 text-xs text-slate-400 font-bold">VNĐ</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Số người phụ thuộc (4.400.000 VNĐ / người)
                </label>
                <div className="flex items-center gap-3">
                  {[0, 1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      onClick={() => setDependents(num)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                        dependents === num
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {num} người
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                  Các khoản bảo hiểm bắt buộc đóng (BHXH, BHYT, BHTN - 10.5%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={insurance}
                    onChange={(e) => setInsurance(Number(e.target.value) || 0)}
                    className="w-full p-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-hidden focus:border-emerald-500 bg-slate-50"
                  />
                  <span className="absolute right-4 top-3.5 text-xs text-slate-400 font-bold">VNĐ</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-emerald-50/70 border border-emerald-100 rounded-2xl text-xs text-emerald-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Info className="w-4 h-4 text-emerald-600" />
                Mức giảm trừ gia cảnh hiện hành:
              </div>
              <p>• Bản thân người nộp thuế: <strong>11.000.000 VNĐ / tháng</strong></p>
              <p>• Mỗi người phụ thuộc: <strong>4.400.000 VNĐ / tháng</strong></p>
            </div>
          </div>

          {/* Result Panel */}
          <div className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-slate-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl space-y-6">
            <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider pb-3 border-b border-slate-700">
              Kết quả ước tính thuế TNCN
            </h3>

            <div className="space-y-4 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-slate-700/60">
                <span className="text-slate-400">Tổng thu nhập:</span>
                <span className="font-bold text-sm">{income.toLocaleString("vi-VN")} đ</span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-700/60">
                <span className="text-slate-400">Tổng các khoản giảm trừ:</span>
                <span className="font-semibold text-slate-300">-{totalDeductions.toLocaleString("vi-VN")} đ</span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-700/60">
                <span className="text-slate-400">Thu nhập tính thuế:</span>
                <span className="font-bold text-sm text-amber-300">{taxableIncome.toLocaleString("vi-VN")} đ</span>
              </div>

              <div className="p-4 bg-white/10 rounded-2xl space-y-1.5 border border-white/10">
                <div className="text-[11px] text-slate-400 font-semibold">Thuế TNCN phải nộp:</div>
                <div className="text-2xl font-black text-rose-400">
                  {Math.round(taxAmount).toLocaleString("vi-VN")} đ
                </div>
              </div>

              <div className="p-4 bg-emerald-500/20 rounded-2xl space-y-1.5 border border-emerald-500/30">
                <div className="text-[11px] text-emerald-300 font-semibold">Thu nhập thực nhận (Net):</div>
                <div className="text-2xl font-black text-emerald-400">
                  {Math.round(netIncome).toLocaleString("vi-VN")} đ
                </div>
              </div>
            </div>

            <Link
              href="/tools/gross-net"
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs text-center flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <span>Xem bảng quy đổi Gross ↔ Net chi tiết</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
