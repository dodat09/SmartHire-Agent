"use client";

import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  Award,
  CheckCircle2,
  Code2,
  Brain,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Star
} from "lucide-react";

const SKILL_TESTS = [
  { title: "Python & FastAPI Backend Master", category: "Lập trình", level: "Senior", questions: "30 câu", time: "45 phút", verifiedCount: 1420 },
  { title: "React, Next.js & TypeScript Specialist", category: "Lập trình", level: "Middle", questions: "25 câu", time: "40 phút", verifiedCount: 2310 },
  { title: "Kế toán Tài chính & Thuế Doanh nghiệp", category: "Kế toán", level: "Chuẩn Bộ Tài Chính", questions: "35 câu", time: "50 phút", verifiedCount: 980 },
  { title: "B2B Sales & Key Account Management", category: "Kinh doanh", level: "Chuyên viên", questions: "20 câu", time: "30 phút", verifiedCount: 1150 },
  { title: "Digital Performance Marketing & ROI Ads", category: "Marketing", level: "Chuyên sâu", questions: "25 câu", time: "35 phút", verifiedCount: 1840 },
  { title: "TOEIC / IELTS Business English", category: "Ngoại ngữ", level: "Quốc tế", questions: "40 câu", time: "60 phút", verifiedCount: 5400 }
];

export default function TopCVSkillsPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-text">
      <Navbar />

      <section className="bg-gradient-to-r from-emerald-600 to-[#009643] text-white py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-4 text-center">
          <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
            Chứng chỉ năng lực xác thực bởi TopCV
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            TopCV Skills - Chứng Thực Năng Lực Chuyên Môn
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl mx-auto leading-relaxed">
            Làm bài đánh giá kỹ năng chuyên sâu, nhận huy hiệu xác thực trên hồ sơ CV và tăng 300% cơ hội được nhà tuyển dụng hàng đầu liên hệ.
          </p>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1">
        <div className="space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h2 className="text-base font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-600" />
              Các bài kiểm tra kỹ năng phổ biến
            </h2>
            <span className="text-xs text-slate-400">Được bảo chứng bởi các chuyên gia đầu ngành</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SKILL_TESTS.map((test, idx) => (
              <div
                key={idx}
                className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between group space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full uppercase">
                      {test.category}
                    </span>
                    <span className="text-[11px] text-slate-400 font-semibold">{test.level}</span>
                  </div>
                  <h3 className="font-extrabold text-sm text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug">
                    {test.title}
                  </h3>
                  <div className="text-xs text-slate-500 flex items-center gap-3 pt-1">
                    <span>{test.questions}</span>
                    <span>•</span>
                    <span>{test.time}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 text-[11px]">
                    <strong>{test.verifiedCount}</strong> đã nhận huy hiệu
                  </span>
                  <button
                    onClick={() => alert("Đang kết nối hệ thống khảo sát TopCV Skills...")}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors cursor-pointer"
                  >
                    Bắt đầu thi
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
