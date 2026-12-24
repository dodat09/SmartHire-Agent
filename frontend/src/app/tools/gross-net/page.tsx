"use client";

import React, { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { fetchApi } from "@/lib/api";
import { Calculator, ShieldCheck, ArrowRightLeft, Building2, HelpCircle } from "lucide-react";

export default function GrossNetCalculatorPage() {
  const [amount, setAmount] = useState<number>(25000000);
  const [mode, setMode] = useState<"GROSS_TO_NET" | "NET_TO_GROSS">("GROSS_TO_NET");
  const [dependents, setDependents] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const calculateSalary = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchApi("/tools/salary-calculator", {
        method: "POST",
        body: JSON.stringify({
          amount_vnd: amount,
          mode: mode,
          dependents_count: dependents,
        }),
      });
      if (data && data.success) {
        setResult(data.data);
      }
    } catch (err: any) {
      setError(err.message || "Không thể kết nối đến máy chủ tính lương.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    calculateSalary();
  }, [amount, mode, dependents]);

  const formatVND = (val: number | undefined) => {
    if (val === undefined || isNaN(val)) return "0 đ";
    return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(val);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-10">
        {/* Header Title */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold mb-3">
            <Calculator className="w-3.5 h-3.5" />
            Công cụ Tiện ích Chuẩn TopCV
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight sm:text-4xl">
            Tính Lương Gross ↔ Net Chuẩn 2026
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Áp dụng biểu thuế TNCN lũy tiến 7 bậc mới nhất, mức giảm trừ gia cảnh (11 triệu bản thân + 4.4 triệu/người phụ thuộc) và trần bảo hiểm Vùng I Hà Nội.
          </p>
        </div>

        {/* Calculator Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Input Panel */}
          <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Quy đổi Lương
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setMode("GROSS_TO_NET")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                    mode === "GROSS_TO_NET"
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Gross → Net
                </button>
                <button
                  type="button"
                  onClick={() => setMode("NET_TO_GROSS")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                    mode === "NET_TO_GROSS"
                      ? "bg-white text-emerald-700 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Net → Gross
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                {mode === "GROSS_TO_NET" ? "Mức Lương Gross (VNĐ)" : "Mức Lương Net Mong Muốn (VNĐ)"}
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="500000"
                  min="1000000"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full pl-4 pr-12 py-3 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 text-lg"
                />
                <span className="absolute right-4 top-3.5 text-xs font-bold text-slate-400">VNĐ</span>
              </div>
              <div className="flex gap-2 mt-2">
                {[15000000, 25000000, 35000000, 50000000].map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => setAmount(quick)}
                    className="text-[11px] font-medium px-2 py-1 rounded-md bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
                  >
                    {quick / 1000000}tr
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Số người phụ thuộc
              </label>
              <input
                type="number"
                min="0"
                max="10"
                value={dependents}
                onChange={(e) => setDependents(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 font-medium focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Giảm trừ: 4,400,000 đ / người phụ thuộc / tháng
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Quy chuẩn áp dụng Vùng I (Hà Nội):
              </div>
              <p>• Giảm trừ bản thân: 11,000,000 đ/tháng</p>
              <p>• Trần BHXH/BHYT: 46,800,000 đ (20 lần lương cơ sở)</p>
              <p>• Trần BHTN: 99,200,000 đ (20 lần tối thiểu Vùng I)</p>
            </div>
          </div>

          {/* Results Panel */}
          <div className="lg:col-span-7 space-y-6">
            {result ? (
              <>
                {/* Result Hero Banner */}
                <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl p-6 text-white shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-xs uppercase font-bold tracking-wider text-emerald-200">
                      Lương Thực Nhận (Net)
                    </span>
                    <div className="text-3xl sm:text-4xl font-extrabold mt-1 tracking-tight">
                      {formatVND(result.net_salary)}
                    </div>
                    <span className="text-xs text-emerald-100 mt-1 block">
                      Đã trừ Bảo hiểm ({formatVND(result.insurance?.total_employee_insurance)}) & Thuế TNCN ({formatVND(result.tax?.personal_income_tax)})
                    </span>
                  </div>
                  <div className="hidden sm:block text-right">
                    <span className="text-xs uppercase font-bold tracking-wider text-emerald-200">
                      Lương Gross
                    </span>
                    <div className="text-xl font-bold text-white mt-1">
                      {formatVND(result.gross_salary)}
                    </div>
                  </div>
                </div>

                {/* Detailed Breakdown */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
                  <h3 className="font-bold text-slate-900 text-base border-b border-slate-100 pb-3">
                    Bảng Phân Tích Chi Tiết Khấu Trừ
                  </h3>

                  <div className="space-y-3 text-sm">
                    {/* Gross */}
                    <div className="flex justify-between py-1 border-b border-slate-50">
                      <span className="font-semibold text-slate-800">Lương Gross:</span>
                      <span className="font-bold text-slate-900">{formatVND(result.gross_salary)}</span>
                    </div>

                    {/* Insurances */}
                    <div className="space-y-1.5 pl-2 border-l-2 border-emerald-400">
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>• BHXH (8%):</span>
                        <span>{formatVND(result.insurance?.bhxh_8_percent)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>• BHYT (1.5%):</span>
                        <span>{formatVND(result.insurance?.bhyt_1_5_percent)}</span>
                      </div>
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>• BHTN (1%):</span>
                        <span>{formatVND(result.insurance?.bhtn_1_percent)}</span>
                      </div>
                    </div>

                    {/* Total insurance */}
                    <div className="flex justify-between py-1 border-b border-slate-50 text-slate-700">
                      <span>Tổng bảo hiểm người lao động (10.5%):</span>
                      <span className="font-semibold text-rose-600">
                        -{formatVND(result.insurance?.total_employee_insurance)}
                      </span>
                    </div>

                    {/* Taxable income */}
                    <div className="flex justify-between py-1 border-b border-slate-50 text-slate-700">
                      <span>Thu nhập trước thuế:</span>
                      <span className="font-semibold">{formatVND(result.tax?.income_before_tax)}</span>
                    </div>

                    <div className="flex justify-between py-1 border-b border-slate-50 text-slate-700">
                      <span>Tổng giảm trừ gia cảnh (Bản thân + Phụ thuộc):</span>
                      <span className="font-semibold text-emerald-600">
                        {formatVND(result.tax?.personal_deduction + result.tax?.dependent_deduction)}
                      </span>
                    </div>

                    <div className="flex justify-between py-1 border-b border-slate-50 text-slate-700">
                      <span>Thu nhập tính thuế TNCN:</span>
                      <span className="font-semibold">{formatVND(result.tax?.taxable_income)}</span>
                    </div>

                    <div className="flex justify-between py-1 border-b border-slate-100 text-slate-700">
                      <span>Thuế thu nhập cá nhân (Biểu lũy tiến 7 bậc):</span>
                      <span className="font-bold text-rose-600">
                        -{formatVND(result.tax?.personal_income_tax)}
                      </span>
                    </div>
                  </div>

                  {/* Employer Cost Callout */}
                  <div className="p-4 rounded-xl bg-slate-100/80 border border-slate-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-slate-600" />
                      <span className="font-medium text-slate-700">
                        Chi phí thực tế Người sử dụng lao động trả (kèm 21.5% bảo hiểm công ty):
                      </span>
                    </div>
                    <span className="font-bold text-slate-900 text-sm">
                      {formatVND(result.total_employer_cost)}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="h-64 flex items-center justify-center bg-white rounded-2xl border border-slate-200 text-slate-400">
                Đang nạp dữ liệu tính lương...
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
