"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  BookOpen,
  Sparkles,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ShieldAlert,
  Zap,
  Target,
  FileText,
  Award
} from "lucide-react";

export default function CVGuidePage() {
  const [activeTab, setActiveTab] = useState<"star" | "ats" | "verbs" | "mistakes">("star");

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />

      {/* Hero Banner */}
      <section className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white py-12 px-4 sm:px-6 lg:px-8 border-b border-emerald-900/40">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
            <BookOpen className="w-4 h-4" />
            Cẩm nang nghề nghiệp SmartHire & TopCV Academy
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Bí Quyết Viết CV <span className="text-emerald-400">Chuẩn ATS & Chinh Phục NTD</span>
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
            Nhà tuyển dụng chỉ dành trung bình 6 giây để lướt qua một bản CV. Học cách tối ưu hóa từng dòng chữ để đưa hồ sơ của bạn lọt thẳng vào danh sách phỏng vấn.
          </p>
        </div>
      </section>

      {/* Navigation Tabs */}
      <section className="sticky top-16 z-30 bg-white border-b border-slate-200 py-3 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab("star")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "star"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Target className="w-4 h-4" />
            1. Mô hình STAR trong kinh nghiệm
          </button>
          <button
            onClick={() => setActiveTab("ats")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "ats"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Zap className="w-4 h-4" />
            2. Vượt qua bộ lọc ATS
          </button>
          <button
            onClick={() => setActiveTab("verbs")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "verbs"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Award className="w-4 h-4" />
            3. Từ khóa hành động (Action Verbs)
          </button>
          <button
            onClick={() => setActiveTab("mistakes")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "mistakes"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            4. 5 Lỗi thường gặp cần tránh
          </button>
        </div>
      </section>

      {/* Guide Content */}
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        {activeTab === "star" && (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900 mb-2">
                Công thức STAR: Cách viết mô tả kinh nghiệm thuyết phục nhất
              </h2>
              <p className="text-slate-600 text-sm leading-relaxed">
                Đừng chỉ liệt kê các đầu việc bạn được giao. Hãy chứng minh giá trị và tác động bạn đã tạo ra bằng cấu trúc 4 bước STAR:
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100 space-y-1.5">
                <div className="font-extrabold text-blue-900 text-xs uppercase tracking-wider">
                  S - Situation (Bối cảnh)
                </div>
                <p className="text-xs text-blue-800 leading-relaxed">
                  Dự án, phòng ban hoặc vấn đề mà doanh nghiệp đang gặp phải vào thời điểm bạn bắt đầu.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100 space-y-1.5">
                <div className="font-extrabold text-amber-900 text-xs uppercase tracking-wider">
                  T - Task (Nhiệm vụ)
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Mục tiêu cụ thể hoặc bài toán bạn được giao trách nhiệm giải quyết.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-purple-50 border border-purple-100 space-y-1.5">
                <div className="font-extrabold text-purple-900 text-xs uppercase tracking-wider">
                  A - Action (Hành động)
                </div>
                <p className="text-xs text-purple-800 leading-relaxed">
                  Các giải pháp kỹ thuật, công nghệ, công cụ hoặc chiến lược bạn đã trực tiếp triển khai.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100 space-y-1.5">
                <div className="font-extrabold text-emerald-900 text-xs uppercase tracking-wider">
                  R - Result (Kết quả)
                </div>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  Chỉ số định lượng đo lường được (% tăng trưởng, thời gian giảm, chi phí tiết kiệm).
                </p>
              </div>
            </div>

            {/* Practical Example */}
            <div className="mt-6 pt-6 border-t border-slate-100 space-y-4">
              <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                So sánh thực tế: Viết thường vs Viết chuẩn STAR
              </h3>

              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-200 text-xs flex items-start gap-3">
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-rose-900 block mb-0.5">Cách viết thông thường (Yếu):</strong>
                    <span className="text-rose-800">
                      "Làm việc với cơ sở dữ liệu PostgreSQL và viết API backend bằng FastAPI cho hệ thống."
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-emerald-900 block mb-0.5">Cách viết chuẩn STAR (Mạnh mẽ):</strong>
                    <span className="text-emerald-800">
                      "Tái cấu trúc chỉ mục (Indexing) và truy vấn trên cơ sở dữ liệu PostgreSQL 15, kết hợp caching Redis, giúp <strong>giảm 45% thời gian phản hồi API</strong> cho hơn 500,000 người dùng hoạt động hàng ngày."
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "ats" && (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs space-y-6">
            <h2 className="text-xl font-bold text-slate-900">
              Cách vượt qua bộ lọc ATS (Applicant Tracking System)
            </h2>
            <div className="space-y-4 text-xs text-slate-600 leading-relaxed">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">1. Sử dụng định dạng font chữ tiêu chuẩn</h3>
                <p>
                  Các hệ thống bóc tách văn bản AI ưu tiên các bộ font Unicode phổ biến như Inter, Roboto, Arial, Helvetica. Tránh dùng các font cách điệu nghệ thuật gây lỗi mã hóa ký tự tiếng Việt.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">2. Tránh nhúng đồ họa thay thế chữ viết</h3>
                <p>
                  Đừng chụp ảnh bảng kỹ năng hoặc chứng chỉ rồi dán vào CV. Máy quét ATS chỉ đọc được chuỗi văn bản (Plain Text), ảnh đồ họa sẽ bị bỏ qua hoàn toàn.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h3 className="font-bold text-slate-900 text-sm">3. Khớp từ khóa với Mô tả công việc (JD)</h3>
                <p>
                  Nếu JD yêu cầu "FastAPI, PostgreSQL, Docker", hãy đảm bảo các thuật ngữ này xuất hiện chính xác trong phần Kỹ năng và Dự án của bạn thay vì dùng từ chung chung như "Lập trình web".
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "verbs" && (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs space-y-6">
            <h2 className="text-xl font-bold text-slate-900">
              Danh sách Động từ hành động (Action Verbs) đắt giá
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h3 className="font-bold text-emerald-700">Dành cho Kỹ sư & Lập trình viên:</h3>
                <p className="text-slate-600 leading-loose">
                  Thiết kế kiến trúc, Tối ưu hóa, Triển khai (Deploy), Tích hợp (Integrate), Xây dựng (Architect), Refactor, Giám sát (Monitor), Tự động hóa (Automate).
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <h3 className="font-bold text-blue-700">Dành cho Kinh doanh & Quản lý:</h3>
                <p className="text-slate-600 leading-loose">
                  Tăng trưởng, Mở rộng thị trường, Thúc đẩy doanh thu, Đàm phán, Dẫn dắt đội ngũ, Tinh gọn quy trình, Ký kết, Tái cấu trúc.
                </p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "mistakes" && (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs space-y-6">
            <h2 className="text-xl font-bold text-slate-900">
              5 Lỗi chết người khiến CV bị loại ngay lập tức
            </h2>
            <ul className="space-y-3 text-xs text-slate-600">
              <li className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 text-rose-900">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span><strong>Sai thông tin liên hệ:</strong> Viết sai số điện thoại hoặc email không chuyên nghiệp (ví dụ congchuateen@...).</span>
              </li>
              <li className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 text-rose-900">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span><strong>Lỗi chính tả & Định dạng lộn xộn:</strong> Cách dòng không đều, thụt lề sai, lẫn lộn font chữ.</span>
              </li>
              <li className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 text-rose-900">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span><strong>CV quá dài dòng:</strong> Ứng viên dưới 5 năm kinh nghiệm không nên viết CV vượt quá 2 trang A4.</span>
              </li>
              <li className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 text-rose-900">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span><strong>Gian lận chữ trắng:</strong> Nhét từ khóa chữ trắng ở chân trang. Các hệ thống ATS hiện đại đều tự động gắn cờ gian lận (Tampered).</span>
              </li>
            </ul>
          </div>
        )}

        {/* Action CTA */}
        <div className="mt-10 p-8 bg-gradient-to-r from-emerald-600 to-teal-600 rounded-3xl text-white flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="text-lg font-bold">Bạn đã sẵn sàng tạo một bản CV hoàn hảo?</h3>
            <p className="text-emerald-100 text-xs">
              Sử dụng ngay các mẫu CV chuẩn TopCV & ATS của chúng tôi hoàn toàn miễn phí.
            </p>
          </div>
          <Link
            href="/cv-builder/templates"
            className="px-6 py-3 rounded-xl bg-white text-emerald-800 text-xs font-bold hover:bg-emerald-50 transition-all shadow-md flex items-center gap-2 shrink-0"
          >
            Khám phá Mẫu CV ngay
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
