"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  Lightbulb,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  Award,
  ArrowRight
} from "lucide-react";

const MI_TYPES = [
  { name: "Trí thông minh Logic - Toán học", icon: "📐", score: 85, desc: "Khả năng phân tích, giải quyết bài toán phức tạp và tư duy trừu tượng sắc bén. Phù hợp: Lập trình viên, Nhà khoa học dữ liệu, Kiểm toán." },
  { name: "Trí thông minh Ngôn ngữ", icon: "📚", score: 78, desc: "Khả năng sử dụng từ ngữ lưu loát, truyền tải cảm xúc và thuyết phục người khác. Phù hợp: Nhà báo, Copywriter, Luật sư, Giảng viên." },
  { name: "Trí thông minh Không gian - Thị giác", icon: "🎨", score: 82, desc: "Khả năng hình dung, sáng tạo thẩm mỹ và tư duy hình ảnh ba chiều. Phù hợp: UI/UX Designer, Kiến trúc sư, Họa sĩ." },
  { name: "Trí thông minh Tương tác Xã hội", icon: "🤝", score: 75, desc: "Thấu cảm cảm xúc, kết nối các mối quan hệ và tạo ảnh hưởng tích cực. Phù hợp: HR Manager, Trưởng phòng Kinh doanh, Cố vấn." }
];

export default function MultipleIntelligencesPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-text">
      <Navbar />

      <section className="bg-gradient-to-r from-emerald-600 to-[#009643] text-white py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-3 text-center">
          <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
            Thuyết Đa Trí Tuệ Howard Gardner
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
            Trắc Nghiệm Đa Trí Tuệ (Multiple Intelligences - MI)
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-xl mx-auto">
            Mỗi người đều sở hữu một loại trí thông minh vượt trội. Khám phá tài năng thiên bẩm của bạn để chọn đúng môi trường tỏa sáng.
          </p>
        </div>
      </section>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        <div className="space-y-6">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-wider">
              Bản đồ 8 loại trí thông minh cốt lõi
            </h2>
            <Link href="/cv-builder/templates" className="text-xs text-emerald-600 font-bold hover:underline">
              Tạo CV nổi bật điểm mạnh
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {MI_TYPES.map((t, idx) => (
              <div
                key={idx}
                className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{t.icon}</span>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900">{t.name}</h3>
                    <div className="text-[11px] text-emerald-600 font-bold">Điểm số tiềm năng: {t.score}%</div>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{t.desc}</p>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full" style={{ width: `${t.score}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="text-center pt-6">
            <Link
              href="/tools/mbti"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition-all"
            >
              <span>Kết hợp làm thêm trắc nghiệm MBTI</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
