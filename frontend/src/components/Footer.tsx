import React from "react";
import Link from "next/link";
import { Sparkles, MapPin, Mail, Phone } from "lucide-react";

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-400 text-sm mt-auto border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Col 1 */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="font-bold text-lg text-white">SmartHire Hà Nội</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Hệ sinh thái tuyển dụng nhân lực CNTT thông minh tại Hà Nội. Tích hợp AI sàng lọc hồ sơ chống gian lận,
              khớp kỹ năng Hybrid và trợ lý phỏng vấn thích ứng Socratic.
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>Khu Công nghệ cao Hòa Lạc & Cầu Giấy, Hà Nội</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>contact@smarthire-hanoi.vn</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-emerald-500 shrink-0" />
                <span>024.7300.8899</span>
              </div>
            </div>
          </div>

          {/* Col 2 */}
          <div className="space-y-3">
            <h4 className="text-white font-semibold text-xs uppercase tracking-wider">Dành cho Ứng viên</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/jobs" className="hover:text-emerald-400 transition-colors">
                  Việc làm IT Cầu Giấy
                </Link>
              </li>
              <li>
                <Link href="/jobs" className="hover:text-emerald-400 transition-colors">
                  Việc làm IT Nam Từ Liêm
                </Link>
              </li>
              <li>
                <Link href="/jobs" className="hover:text-emerald-400 transition-colors">
                  Việc làm Python / AI Engineer
                </Link>
              </li>
              <li>
                <Link href="/cv-builder/new" className="hover:text-emerald-400 transition-colors">
                  Tạo CV CNTT chuẩn ATS
                </Link>
              </li>
              <li>
                <Link href="/tools/gross-net" className="hover:text-emerald-400 transition-colors">
                  Tính lương Gross ↔ Net Vùng I
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3 */}
          <div className="space-y-3">
            <h4 className="text-white font-semibold text-xs uppercase tracking-wider">Dành cho Doanh nghiệp</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/studio/campaigns" className="hover:text-emerald-400 transition-colors">
                  SmartHire Studio ATS
                </Link>
              </li>
              <li>
                <Link href="/studio/talent-pool" className="hover:text-emerald-400 transition-colors">
                  Tìm kiếm Kho ứng viên IT Hà Nội
                </Link>
              </li>
              <li>
                <Link href="/studio/campaigns" className="hover:text-emerald-400 transition-colors">
                  Bảng Kanban & Blind Hiring
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-emerald-400 transition-colors">
                  Đăng ký Nhà tuyển dụng (+20 CV Credits)
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4 */}
          <div className="space-y-3">
            <h4 className="text-white font-semibold text-xs uppercase tracking-wider">Hệ sinh thái AI</h4>
            <p className="text-xs leading-relaxed">
              Tham chiếu kiến trúc phân hệ LLD TopCV & Joboko, áp dụng chuẩn biểu thuế TNCN 2026 và danh bạ CNTT 30 Quận/Huyện Hà Nội.
            </p>
            <div className="p-3 rounded-lg bg-slate-800/80 border border-slate-700/60 text-[11px]">
              <span className="text-emerald-400 font-semibold">SmartHire Engine v2.0:</span> Tự động tính điểm độ hợp CV theo Cosine Embedding thời gian thực.
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>© 2026 SmartHire Hà Nội. Đồ án Hệ thống Tuyển dụng Nhân lực CNTT Thông minh.</p>
          <div className="flex items-center gap-6">
            <span>Bảo mật dữ liệu CV</span>
            <span>Quy chế hoạt động</span>
            <span>Điều khoản sử dụng</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
