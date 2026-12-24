"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import RequireAuthGuard from "@/components/RequireAuthGuard";
import {
  Feather,
  PenTool,
  Copy,
  CheckCircle2,
  Download,
  Save,
  Sparkles,
  FileText,
  Briefcase,
  Code2,
  Megaphone,
  GraduationCap
} from "lucide-react";

interface CoverLetterTemplate {
  id: string;
  title: string;
  targetRole: string;
  category: "it" | "sales" | "marketing" | "fresher";
  preview: string;
  fullContent: string;
}

const TEMPLATES: CoverLetterTemplate[] = [
  {
    id: "cl-it-1",
    title: "Thư ứng tuyển Kỹ sư Phần mềm / Lập trình viên",
    targetRole: "Python / Fullstack Developer",
    category: "it",
    preview: "Kính gửi Ban Giám Đốc và Bộ phận Tuyển dụng [Tên Công ty], Tôi viết thư này để bày tỏ sự quan tâm sâu sắc tới vị trí Kỹ sư Phần mềm...",
    fullContent: `Kính gửi Ban Tuyển dụng và Bộ phận Kỹ thuật [Tên Doanh Nghiệp],

Tôi viết thư này để bày tỏ sự quan tâm sâu sắc tới vị trí Kỹ sư Phần mềm (Software Engineer) mà Quý công ty đang đăng tuyển trên SmartHire.

Với hơn 3 năm kinh nghiệm thực chiến trong việc thiết kế và phát triển các hệ thống Backend sử dụng Python, FastAPI, kết hợp cơ sở dữ liệu PostgreSQL và kiến trúc Microservices, tôi tự tin có thể nhanh chóng hòa nhập và đóng góp giá trị cụ thể vào các sản phẩm công nghệ trọng điểm của công ty.

Tại doanh nghiệp trước đây, tôi từng dẫn dắt việc tái cấu trúc các API cốt lõi, giúp giảm 40% thời gian phản hồi hệ thống và nâng cao khả năng chịu tải lên 50,000 người dùng đồng thời. Tôi đặc biệt ấn tượng với định hướng phát triển sản phẩm thông minh của Quý công ty tại thị trường Hà Nội và rất mong muốn được cống hiến kinh nghiệm chuyên môn của mình.

Rất mong có cơ hội được trao đổi chi tiết hơn trong buổi phỏng vấn trực tiếp.

Trân trọng,
[Họ và tên của bạn]
[Số điện thoại] • [Email]`
  },
  {
    id: "cl-sales-2",
    title: "Thư ứng tuyển Chuyên viên Kinh doanh B2B Tech",
    targetRole: "B2B Sales Executive / Account Manager",
    category: "sales",
    preview: "Kính gửi Trưởng phòng Tuyển dụng, Tôi xin được ứng tuyển vào vị trí Chuyên viên Kinh doanh B2B. Với kinh nghiệm vượt 130% KPI doanh số...",
    fullContent: `Kính gửi Bộ phận Tuyển dụng [Tên Công ty],

Tôi xin gửi lời chào trân trọng và bày tỏ nguyện vọng ứng tuyển vào vị trí Chuyên viên Kinh doanh B2B tại Quý công ty.

Trong 2 năm qua tại công ty công nghệ trước, tôi phụ trách khai thác và phát triển mạng lưới đối tác doanh nghiệp tại khu vực Hà Nội, liên tục đạt trên 130% chỉ tiêu doanh số năm với tổng giá trị hợp đồng ký kết đạt hơn 4.2 tỷ VNĐ. Kỹ năng lắng nghe nhu cầu khách hàng, đàm phán giải pháp và xây dựng mối quan hệ bền vững là những thế mạnh mà tôi tin tưởng sẽ giúp gia tăng doanh thu cho Quý doanh nghiệp.

Tôi rất hào hứng trước các giải pháp chuyển đổi số mà Quý công ty đang tiên phong và mong sớm được tham gia vào đội ngũ kinh doanh nhiệt huyết của quý vị.

Xin chân thành cảm ơn!

Trân trọng,
[Họ và tên của bạn]
[Số điện thoại] • [Email]`
  },
  {
    id: "cl-fresher-3",
    title: "Thư ứng tuyển Thực tập sinh / Mới tốt nghiệp",
    targetRole: "Junior Developer / Fresher",
    category: "fresher",
    preview: "Kính gửi Bộ phận Nhân sự, Là một sinh viên mới tốt nghiệp ngành Công nghệ thông tin với tinh thần học hỏi cao độ...",
    fullContent: `Kính gửi Quý Công ty và Bộ phận Tuyển dụng,

Tôi viết thư này để ứng tuyển vào chương trình Đào tạo Fresher / Kỹ sư Phần mềm trẻ tại [Tên Công ty].

Là một cử nhân ngành Công nghệ Thông tin vừa tốt nghiệp loại Giỏi, tôi đã trang bị cho mình nền tảng vững chắc về cấu trúc dữ liệu, giải thuật và các công nghệ lập trình hiện đại như Python, ReactJS. Trong quá trình học tập, tôi đã tự mình xây dựng các dự án mã nguồn mở và đạt giải thưởng trong cuộc thi Hackathon sinh viên cấp trường.

Tôi luôn đề cao tinh thần kỷ luật, khả năng tự nghiên cứu công nghệ mới và mong muốn được làm việc trong một môi trường chuyên nghiệp để không ngừng hoàn thiện bản thân và tạo ra sản phẩm hữu ích.

Rất mong có cơ hội được tham gia phỏng vấn!

Trân trọng,
[Họ và tên của bạn]
[Số điện thoại] • [Email]`
  }
];

function CoverLetterContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "manage" ? "manage" : "templates";

  const [activeTab, setActiveTab] = useState<"templates" | "manage">(initialTab);
  const [selectedTemplate, setSelectedTemplate] = useState<CoverLetterTemplate>(TEMPLATES[0]);
  const [editorContent, setEditorContent] = useState<string>(TEMPLATES[0].fullContent);
  const [copied, setCopied] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleApplyTemplate = (tpl: CoverLetterTemplate) => {
    setSelectedTemplate(tpl);
    setEditorContent(tpl.fullContent);
    setActiveTab("manage");
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(editorContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = () => {
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />

      {/* Header Banner */}
      <section className="bg-white border-b border-slate-200 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              Công cụ Cover Letter SmartHire
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Mẫu Thư Ứng Tuyển (Cover Letter) & Soạn Thảo
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm">
              Tạo ấn tượng đầu tiên khó phai trong mắt nhà tuyển dụng với những bức thư ứng tuyển chỉn chu và giàu sức thuyết phục.
            </p>
          </div>

          {/* Tab Switcher */}
          <div className="flex items-center gap-1 bg-slate-100 p-1.5 rounded-2xl border border-slate-200 self-start sm:self-center">
            <button
              onClick={() => setActiveTab("templates")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === "templates"
                  ? "bg-white text-emerald-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              Kho Mẫu Thư
            </button>
            <button
              onClick={() => setActiveTab("manage")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === "manage"
                  ? "bg-white text-emerald-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Feather className="w-3.5 h-3.5" />
              Soạn thảo & Quản lý
            </button>
          </div>
        </div>
      </section>

      {/* Content Area */}
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        {activeTab === "templates" ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Các mẫu Cover Letter chọn lọc theo ngành nghề ({TEMPLATES.length})
              </h2>
              <span className="text-xs text-slate-500">Bấm "Sử dụng mẫu" để chỉnh sửa</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {TEMPLATES.map((tpl) => (
                <div
                  key={tpl.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold uppercase tracking-wider">
                        {tpl.targetRole}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm mb-2">{tpl.title}</h3>
                    <p className="text-slate-500 text-xs leading-relaxed line-clamp-3 mb-4 italic">
                      "{tpl.preview}"
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <button
                      onClick={() => handleApplyTemplate(tpl)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
                    >
                      <Feather className="w-3.5 h-3.5" />
                      Sử dụng mẫu này
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-bold text-lg text-slate-900">
                  Trình soạn thảo Cover Letter trực tuyến
                </h2>
                <p className="text-xs text-slate-500">
                  Tùy chỉnh thông tin người nhận và kinh nghiệm của bạn trước khi xuất bản hoặc nộp hồ sơ.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopy}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? "Đã sao chép!" : "Sao chép"}
                </button>
                <button
                  onClick={handleSave}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savedSuccess ? "Đã lưu thành công!" : "Lưu thư"}
                </button>
              </div>
            </div>

            {/* Editor Textarea */}
            <div>
              <textarea
                value={editorContent}
                onChange={(e) => setEditorContent(e.target.value)}
                rows={16}
                className="w-full p-4 rounded-2xl border border-slate-200 text-xs sm:text-sm font-sans leading-relaxed focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-slate-800"
                placeholder="Nhập nội dung thư xin việc của bạn tại đây..."
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Độ dài: {editorContent.length} ký tự</span>
              <span className="text-emerald-600 font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Định dạng chuẩn email & thư ứng tuyển chuyên nghiệp
              </span>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function CoverLetterPage() {
  return (
    <RequireAuthGuard
      actionTitle="quản lý và tạo Cover Letter"
      description="Vui lòng đăng nhập tài khoản SmartHire để tạo, chỉnh sửa và lưu thư ứng tuyển cá nhân."
    >
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-50 flex items-center justify-center">
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs text-slate-500 font-medium">Đang nạp công cụ Cover Letter...</span>
            </div>
          </div>
        }
      >
        <CoverLetterContent />
      </Suspense>
    </RequireAuthGuard>
  );
}
