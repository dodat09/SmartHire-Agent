"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  TrendingUp,
  Search,
  Building2,
  DollarSign,
  Briefcase,
  MapPin,
  Sparkles,
  ArrowRight
} from "lucide-react";

const SALARY_BENCHMARKS = [
  { role: "Backend Developer (Python / Go / Java)", min: 15, avg: 28, max: 55, unit: "Triệu VNĐ", exp: "1 - 4 năm" },
  { role: "Frontend Developer (React / Next.js)", min: 12, avg: 24, max: 45, unit: "Triệu VNĐ", exp: "1 - 3 năm" },
  { role: "DevOps & Cloud Engineer (AWS / K8s)", min: 20, avg: 38, max: 70, unit: "Triệu VNĐ", exp: "2 - 5 năm" },
  { role: "AI / Data Engineer (LLM / Machine Learning)", min: 25, avg: 45, max: 90, unit: "Triệu VNĐ", exp: "2 - 5 năm" },
  { role: "Kế toán Tổng hợp & Thuế", min: 10, avg: 18, max: 30, unit: "Triệu VNĐ", exp: "1 - 4 năm" },
  { role: "Chuyên viên Kinh doanh B2B Tech", min: 12, avg: 25, max: 60, unit: "Triệu VNĐ", exp: "1 - 3 năm" },
  { role: "Digital & Growth Marketing Specialist", min: 12, avg: 22, max: 40, unit: "Triệu VNĐ", exp: "1 - 3 năm" },
  { role: "HR & Talent Acquisition (Headhunter)", min: 10, avg: 18, max: 35, unit: "Triệu VNĐ", exp: "1 - 3 năm" }
];

export default function SalaryInsightPage() {
  const [query, setQuery] = useState("");

  const filtered = SALARY_BENCHMARKS.filter((item) =>
    item.role.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-text">
      <Navbar />

      <section className="bg-gradient-to-r from-emerald-600 to-[#009643] text-white py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-4 text-center">
          <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
            Báo cáo thị trường lao động 2026
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
            Tra Cứu Dải Lương Thị Trường Theo Vị Trí
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-xl mx-auto">
            Tổng hợp dữ liệu thực tế từ hơn 200,000 tin tuyển dụng và khảo sát ứng viên tại Hà Nội & TP. Hồ Chí Minh.
          </p>

          <div className="max-w-xl mx-auto pt-2">
            <div className="bg-white rounded-2xl p-1.5 shadow-xl flex items-center gap-2 border border-emerald-400/40">
              <Search className="w-5 h-5 text-emerald-600 ml-3 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nhập chức danh (Frontend, Backend, Kế toán, Sales...)"
                className="w-full text-slate-800 text-xs sm:text-sm font-medium focus:outline-hidden bg-transparent"
              />
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2">
            <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-wider">
              Dải lương trung bình ({filtered.length} vị trí)
            </h2>
            <span className="text-xs text-slate-400">Đơn vị: Triệu VNĐ / tháng</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((item, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs hover:shadow-md transition-shadow space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">{item.role}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Kinh nghiệm: {item.exp}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-extrabold text-xs">
                    TB {item.avg} Tr
                  </span>
                </div>

                {/* Progress bar visual */}
                <div className="space-y-1.5 pt-2">
                  <div className="flex justify-between text-[11px] text-slate-500 font-semibold">
                    <span>Thấp nhất: {item.min} Tr</span>
                    <span className="text-emerald-700 font-bold">Trung bình: {item.avg} Tr</span>
                    <span>Cao nhất: {item.max} Tr</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden flex">
                    <div className="bg-slate-300 h-full" style={{ width: `${(item.min / item.max) * 100}%` }} />
                    <div className="bg-emerald-500 h-full flex-1" />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between border-t border-slate-100 text-xs">
                  <Link href="/tools/gross-net" className="text-emerald-600 font-bold hover:underline">
                    Quy đổi Gross ↔ Net
                  </Link>
                  <Link href="/jobs" className="text-slate-500 hover:text-slate-800 flex items-center gap-1 font-semibold">
                    <span>Tìm việc</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
