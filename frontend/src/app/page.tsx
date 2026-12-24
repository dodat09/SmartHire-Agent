"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CandidateJobBoard from "@/components/CandidateJobBoard";
import {
  Search,
  MapPin,
  Sparkles,
  FileText,
  Calculator,
  ShieldCheck,
  Building2,
  Users,
  BrainCircuit,
  ArrowRight
} from "lucide-react";

export default function HomePage() {
  const [currentUser, setCurrentUser] = useState<{ full_name: string; role: string; email?: string } | null>(null);
  const [isClientLoaded, setIsClientLoaded] = useState(false);

  const checkUserAuth = () => {
    const userStr = typeof window !== "undefined" ? localStorage.getItem("smarthire_user") : null;
    if (userStr) {
      try {
        setCurrentUser(JSON.parse(userStr));
      } catch {
        setCurrentUser(null);
      }
    } else {
      setCurrentUser(null);
    }
  };

  useEffect(() => {
    checkUserAuth();
    setIsClientLoaded(true);
    window.addEventListener("auth_state_change", checkUserAuth);

    return () => {
      window.removeEventListener("auth_state_change", checkUserAuth);
    };
  }, []);

  // Nếu người dùng đã đăng nhập với tư cách ứng viên, hiển thị Sàn việc làm IT TopCV chuẩn Split-view & Quick-filters (Hình 1 & 2)
  const isCandidate = currentUser && currentUser.role !== "RECRUITER";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1">
        {isClientLoaded && isCandidate ? (
          // Giao diện Sàn Việc Làm IT Chuyên Sâu cho Ứng Viên đã đăng nhập
          <CandidateJobBoard />
        ) : (
          // Giao diện Landing Page cho Khách vãng lai / Giới thiệu
          <>
            {/* Hero Section */}
            <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50/70 via-white to-slate-50 py-16 sm:py-24 border-b border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
                {/* Top Badge */}
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100/80 border border-emerald-200 text-emerald-800 text-xs font-bold mb-6 shadow-xs">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  Nền tảng Tuyển dụng Nhân lực CNTT Thông minh tại Hà Nội
                </div>

                {/* Headline */}
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-tight max-w-4xl mx-auto">
                  Chạm Tới Việc Làm IT Đỉnh Cao Với{" "}
                  <span className="text-emerald-600 bg-clip-text">Trợ Lý AI Thông Minh</span>
                </h1>

                <p className="mt-4 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
                  Sàng lọc hồ sơ chống gian lận, đối soát kỹ năng đa chiều và trợ lý phỏng vấn giọng nói thích ứng Socratic dành riêng cho thị trường công nghệ Hà Nội.
                </p>

                {/* Search Box */}
                <div className="mt-10 max-w-3xl mx-auto bg-white p-3 rounded-2xl border border-slate-200 shadow-lg shadow-slate-200/50">
                  <form action="/jobs" method="GET" className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
                      <input
                        name="keyword"
                        type="text"
                        placeholder="Vị trí công việc (Backend, AI, DevOps) hoặc kỹ năng (Python, React)..."
                        className="w-full pl-11 pr-4 py-3 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-hidden"
                      />
                    </div>
                    <div className="h-px sm:h-auto sm:w-px bg-slate-200" />
                    <button
                      type="submit"
                      className="px-8 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm shadow-emerald-600/30 transition-all flex items-center justify-center gap-2"
                    >
                      <Search className="w-4 h-4" />
                      Tìm việc ngay
                    </button>
                  </form>
                </div>

                {/* Quick Hanoi IT Hubs Pills */}
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs">
                  <span className="text-slate-500 font-medium">Khu vực sôi động:</span>
                  {["Cầu Giấy", "Nam Từ Liêm", "Khu CNC Hòa Lạc", "Thanh Xuân", "Ba Đình"].map((district) => (
                    <Link
                      key={district}
                      href={`/jobs?districts_hanoi=${encodeURIComponent(district)}`}
                      className="px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-emerald-500 hover:text-emerald-700 transition-colors font-medium"
                    >
                      {district}
                    </Link>
                  ))}
                </div>

                {/* Stats */}
                <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-6 max-w-4xl mx-auto border-t border-slate-200 pt-10 text-left">
                  <div>
                    <span className="text-2xl sm:text-3xl font-black text-slate-900">5,000+</span>
                    <p className="text-xs text-slate-500 mt-0.5">Việc làm IT Hà Nội</p>
                  </div>
                  <div>
                    <span className="text-2xl sm:text-3xl font-black text-slate-900">1,200+</span>
                    <p className="text-xs text-slate-500 mt-0.5">Doanh nghiệp công nghệ</p>
                  </div>
                  <div>
                    <span className="text-2xl sm:text-3xl font-black text-emerald-600">89.4%</span>
                    <p className="text-xs text-slate-500 mt-0.5">Độ khớp kỹ năng AI</p>
                  </div>
                  <div>
                    <span className="text-2xl sm:text-3xl font-black text-slate-900">100%</span>
                    <p className="text-xs text-slate-500 mt-0.5">CV chống chữ trắng WCAG</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Feature Highlights Section */}
            <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="text-center max-w-2xl mx-auto mb-16">
                <span className="text-xs font-bold uppercase tracking-widest text-emerald-600">
                  Công nghệ Đột phá
                </span>
                <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mt-1 sm:text-4xl">
                  Hệ Sinh Thái Tuyển Dụng Khép Kín Chuẩn TopCV
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Tích hợp trọn bộ giải pháp từ xây dựng CV, tính lương, sàng lọc đến trợ lý phỏng vấn thích ứng trực tuyến.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {/* Card 1 */}
                <div className="bg-white rounded-2xl p-8 border border-slate-200 hover:border-emerald-500/60 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <FileText className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">Trình tạo CV Chuẩn ATS IT</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Thiết kế giao diện kéo thả trực quan theo mẫu chuyên nghiệp. Xuất bản PDF 100% vector text layer, tự động liên kết dữ liệu với bộ máy gợi ý việc làm.
                    </p>
                  </div>
                  <Link
                    href="/cv-builder/new"
                    className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-700"
                  >
                    Tạo CV ngay <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {/* Card 2 */}
                <div className="bg-white rounded-2xl p-8 border border-slate-200 hover:border-emerald-500/60 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                      <Calculator className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">Tính Lương Gross ↔ Net 2026</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Quy đổi chuẩn xác theo biểu thuế TNCN 7 bậc, giảm trừ gia cảnh và trần bảo hiểm Vùng I Hà Nội. Thuật toán tìm kiếm nhị phân cho kết quả tức thì.
                    </p>
                  </div>
                  <Link
                    href="/tools/gross-net"
                    className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700"
                  >
                    Tra cứu lương <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {/* Card 3 */}
                <div className="bg-white rounded-2xl p-8 border border-slate-200 hover:border-emerald-500/60 shadow-xs hover:shadow-md transition-all flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                      <BrainCircuit className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">SmartHire Studio ATS</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Không gian làm việc cho nhà tuyển dụng với bảng phễu Kanban 6 cột, công tắc tuyển dụng ẩn danh Blind Hiring và mở khóa CV trong kho Talent Pool.
                    </p>
                  </div>
                  <Link
                    href="/studio/campaigns"
                    className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-purple-600 hover:text-purple-700"
                  >
                    Vào Studio <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </section>

            {/* Recruiter Banner */}
            <section className="bg-slate-900 text-white py-16 border-t border-slate-800">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-8">
                <div className="max-w-xl space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-bold">
                    <Building2 className="w-3.5 h-3.5" />
                    Dành cho Nhà Tuyển Dụng & HR
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    Tuyển Dụng Lập Trình Viên Hà Nội Nhanh Gấp 3 Lần
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400">
                    Đăng ký tài khoản doanh nghiệp hôm nay để nhận ngay 20 điểm tín dụng (Credits) mở khóa liên hệ CV trong kho Talent Pool mở!
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    href="/register"
                    className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all"
                  >
                    Đăng ký Doanh nghiệp 
                  </Link>
                  <Link
                    href="/studio/campaigns"
                    className="px-6 py-3 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 font-semibold text-xs transition-colors"
                  >
                    Khám phá Studio
                  </Link>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
