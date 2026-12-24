"use client";

import React from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  Smartphone,
  QrCode,
  Download,
  Bell,
  Briefcase,
  Sparkles,
  CheckCircle2,
  Star
} from "lucide-react";

export default function MobileAppPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-text">
      <Navbar />

      <section className="bg-gradient-to-r from-emerald-600 to-[#009643] text-white py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-5">
            <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
              Ứng dụng tìm việc & tạo CV hàng đầu
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              Tải Mobile App TopCV - Chạm Là Có Việc
            </h1>
            <p className="text-sm text-emerald-100 max-w-lg leading-relaxed">
              Nhận thông báo việc làm phù hợp tức thì, tạo CV chuyên nghiệp ngay trên điện thoại và trò chuyện trực tiếp với nhà tuyển dụng hàng đầu.
            </p>

            <div className="flex items-center gap-4 pt-2 flex-wrap">
              <a
                href="#"
                className="px-6 py-3 rounded-2xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-3 shadow-xl transition-all"
              >
                <Smartphone className="w-5 h-5 text-emerald-400" />
                <div className="text-left">
                  <div className="text-[10px] text-slate-400">Download on the</div>
                  <div className="text-xs font-black">App Store (iOS)</div>
                </div>
              </a>

              <a
                href="#"
                className="px-6 py-3 rounded-2xl bg-slate-900 hover:bg-black text-white text-xs font-bold flex items-center gap-3 shadow-xl transition-all"
              >
                <Smartphone className="w-5 h-5 text-emerald-400" />
                <div className="text-left">
                  <div className="text-[10px] text-slate-400">GET IT ON</div>
                  <div className="text-xs font-black">Google Play (Android)</div>
                </div>
              </a>
            </div>
          </div>

          <div className="md:col-span-5 flex justify-center">
            <div className="bg-white p-6 rounded-3xl shadow-2xl border border-slate-200 text-center space-y-3 text-slate-800 max-w-xs">
              <div className="w-48 h-48 bg-slate-100 rounded-2xl mx-auto flex items-center justify-center border-2 border-dashed border-slate-300">
                <QrCode className="w-32 h-32 text-slate-800" />
              </div>
              <div className="font-extrabold text-xs">Quét mã QR để tải ứng dụng ngay</div>
              <div className="text-[11px] text-slate-400">Tương thích với iOS 13+ và Android 8+</div>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full flex-1">
        <h2 className="text-center font-black text-xl text-slate-900 mb-8 uppercase tracking-wider">
          Tính năng vượt trội trên phiên bản di động
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-700">
              <Bell className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">Thông báo việc làm thông minh</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Trí tuệ AI gửi gợi ý việc làm khớp với CV của bạn ngay khi nhà tuyển dụng vừa đăng tin.
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-teal-100 flex items-center justify-center text-teal-700">
              <Briefcase className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">Ứng tuyển 1-Chạm siêu tốc</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Nộp CV nhanh chóng mọi lúc mọi nơi mà không cần mở máy tính, theo dõi trạng thái hồ sơ minh bạch.
            </p>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-100 flex items-center justify-center text-cyan-700">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900">Bật chế độ tìm việc ẩn danh</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Cho phép nhà tuyển dụng săn đón mà vẫn bảo vệ quyền riêng tư tuyệt đối, chặn công ty cũ xem CV.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
