"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import RequireAuthGuard from "@/components/RequireAuthGuard";
import { fetchApi } from "@/lib/api";
import {
  Code2,
  Cpu,
  ShieldCheck,
  Palette,
  GraduationCap,
  Eye,
  ArrowRight,
  X,
  Search,
  Box,
  Compass,
  Star,
  Feather,
} from "lucide-react";
import {
  CVTemplateMiniMockup,
  CVTemplateFullPreview,
  CVTemplateContentData,
} from "@/components/CVTemplateVisual";

interface CVTemplateItem {
  id: string;
  code: string;
  name: string;
  description: string;
  style: string;
  category: string;
  theme_color_hex: string;
  font_family: string;
  badge?: string;
  users_count: number;
  tags: string[];
  default_sections?: string[];
  default_content?: CVTemplateContentData;
}

const IT_CATEGORIES = [
  { key: "all", label: "Tất cả ngành", Icon: null },
  { key: "developer", label: "Lập trình viên", Icon: Code2 },
  { key: "ai_data", label: "AI & Data", Icon: Cpu },
  { key: "devops", label: "DevOps & Security", Icon: ShieldCheck },
  { key: "design", label: "UI/UX & Product", Icon: Palette },
  { key: "fresher", label: "Thực tập & Fresher", Icon: GraduationCap },
];

const STATIC_IT_TEMPLATES: CVTemplateItem[] = [
  {
    id: "tpl-1",
    code: "MODERN_TWO_COL_IT",
    name: "Kỹ sư Backend Python & Microservices",
    description: "Bố cục 2 cột sidebar nhạt hiện đại, làm nổi bật Tech Stack, dự án Github và hiệu năng hệ thống backend.",
    style: "impressive",
    category: "developer",
    theme_color_hex: "#00b14f",
    font_family: "Roboto",
    badge: "Phổ biến nhất",
    users_count: 148200,
    tags: ["Sidebar Trái", "Python", "ATS 98%"],
    default_content: { fullName: "Nguyễn Văn An", headline: "Senior Python & Backend Developer", skills: "Python, FastAPI, PostgreSQL, Redis" }
  },
  {
    id: "tpl-2",
    code: "HARVARD_CLASSIC",
    name: "Harvard Classic Clean ATS",
    description: "Mẫu 1 cột kinh điển chuẩn đại học Harvard, font Serif thanh lịch, tối ưu tuyệt đối 100% cho mọi hệ thống lọc ATS.",
    style: "harvard",
    category: "developer",
    theme_color_hex: "#1e293b",
    font_family: "Roboto",
    badge: "Chuẩn Quốc Tế",
    users_count: 112400,
    tags: ["1 Cột", "Harvard Serif", "ATS 100%"],
    default_content: { fullName: "Trần Minh Đức", headline: "Fullstack Software Engineer", skills: "Go, TypeScript, React, Kubernetes" }
  },
  {
    id: "tpl-3",
    code: "FRONTEND_REACT_CREATIVE",
    name: "Lập trình viên Frontend React & Next.js",
    description: "Thiết kế banner header tràn viền nổi bật, tối ưu cho kỹ sư giao diện muốn thể hiện gu thẩm mỹ và Core Web Vitals.",
    style: "impressive",
    category: "developer",
    theme_color_hex: "#0284c7",
    font_family: "Roboto",
    badge: "Hot Trend",
    users_count: 94300,
    tags: ["Banner Hero", "React", "Next.js"],
    default_content: { fullName: "Lê Hoàng Nam", headline: "Senior Frontend Engineer", skills: "React, Next.js, TypeScript, Tailwind" }
  },
  {
    id: "tpl-4",
    code: "AI_ENGINEER_DARK_PRO",
    name: "Kỹ sư AI / Machine Learning & LLM",
    description: "Phong cách Sidebar Tối màu tương phản cao, cực kỳ nổi bật cho kỹ sư AI, RAG, Fine-tuning LLM và MLOps.",
    style: "impressive",
    category: "ai_data",
    theme_color_hex: "#4f46e5",
    font_family: "Roboto",
    badge: "AI Featured",
    users_count: 88900,
    tags: ["Sidebar Tối", "LLM / RAG", "PyTorch"],
    default_content: { fullName: "Nguyễn Quang Huy", headline: "AI Engineer (LLM & RAG)", skills: "Python, PyTorch, LangGraph, vLLM" }
  },
  {
    id: "tpl-5",
    code: "FULLSTACK_NODE_TS",
    name: "Kỹ sư Fullstack Node.js & TypeScript",
    description: "Bố cục Timeline trục chấm tròn hiện đại, làm rõ lộ trình phát triển qua từng dự án End-to-End từ Frontend đến Cloud.",
    style: "professional",
    category: "developer",
    theme_color_hex: "#0f766e",
    font_family: "Roboto",
    badge: "Được yêu thích",
    users_count: 78600,
    tags: ["Timeline", "Fullstack", "TypeScript"],
    default_content: { fullName: "Phạm Đức Thắng", headline: "Fullstack Developer (Node.js)", skills: "TypeScript, NestJS, React, PostgreSQL" }
  },
  {
    id: "tpl-6",
    code: "DEVOPS_CLOUD_ARCHITECT",
    name: "Kỹ sư DevOps & Cloud Infrastructure",
    description: "Sidebar tối màu sắc nét chuẩn kỹ sư hạ tầng, làm nổi bật chứng chỉ AWS/CKA, Kubernetes và tự động hóa CI/CD.",
    style: "professional",
    category: "devops",
    theme_color_hex: "#3730a3",
    font_family: "Roboto",
    badge: "Cloud Pick",
    users_count: 68400,
    tags: ["Sidebar Tối", "K8s", "AWS / GCP"],
    default_content: { fullName: "Đặng Văn Long", headline: "Senior DevOps & SRE Engineer", skills: "AWS, Kubernetes, Terraform, ArgoCD" }
  },
  {
    id: "tpl-7",
    code: "MOBILE_FLUTTER_IOS",
    name: "Lập trình viên Mobile Flutter & iOS",
    description: "Bố cục 2 cột đảo chiều (sidebar phải) thoáng mắt, nhấn mạnh sản phẩm đã phát hành trên App Store / Google Play.",
    style: "impressive",
    category: "developer",
    theme_color_hex: "#7c3aed",
    font_family: "Roboto",
    badge: "Độc đáo",
    users_count: 61800,
    tags: ["Sidebar Phải", "Flutter", "Mobile"],
    default_content: { fullName: "Đỗ Hải Yến", headline: "Mobile Developer (Flutter / Swift)", skills: "Flutter, Dart, Swift, Firebase" }
  },
  {
    id: "tpl-8",
    code: "DATA_ENGINEER_PIPELINE",
    name: "Kỹ sư Dữ liệu (Data Engineer / Spark)",
    description: "Header 2 khối tách biệt kèm lưới thông tin 60/40 sắc nét, lý tưởng cho Data Pipeline, Lakehouse và ETL quy mô lớn.",
    style: "professional",
    category: "ai_data",
    theme_color_hex: "#0e7490",
    font_family: "Roboto",
    badge: "Lương Cao",
    users_count: 59400,
    tags: ["Header Đôi", "Airflow", "Spark"],
    default_content: { fullName: "Hoàng Tuấn Kiệt", headline: "Senior Data Engineer", skills: "Spark, Airflow, dbt, BigQuery" }
  },
  {
    id: "tpl-9",
    code: "UI_UX_PRODUCT_DESIGNER",
    name: "Thiết kế Trải nghiệm Sản phẩm UI/UX",
    description: "Thiết kế Banner Hero giàu tính thẩm mỹ, phù hợp nhà thiết kế sản phẩm số nhấn mạnh Figma, Prototype và Design System.",
    style: "impressive",
    category: "design",
    theme_color_hex: "#9333ea",
    font_family: "Roboto",
    badge: "Portfolio Pick",
    users_count: 53800,
    tags: ["Banner Hero", "Figma", "Design System"],
    default_content: { fullName: "Nguyễn Khánh Linh", headline: "Product Designer (UI/UX)", skills: "Figma, Design System, Prototype" }
  },
  {
    id: "tpl-10",
    code: "FRESHER_INTERN_STANDARD",
    name: "CV Thực tập sinh IT & Fresher",
    description: "Thiết kế 2 cột sidebar trái trẻ trung, giúp sinh viên mới ra trường làm bật GPA, đồ án môn học và tinh thần học hỏi.",
    style: "simple",
    category: "fresher",
    theme_color_hex: "#10b981",
    font_family: "Roboto",
    badge: "Cho Fresher",
    users_count: 105400,
    tags: ["Sidebar Trái", "Sinh viên IT", "GPA cao"],
    default_content: { fullName: "Đỗ Tiến Đạt", headline: "Software Engineer Intern", skills: "Python, TypeScript, React, FastAPI" }
  }
];

const COLOR_OPTIONS = [
  { label: "Xanh TopCV", hex: "#00b14f" },
  { label: "Đen Tối Giản", hex: "#18181b" },
  { label: "Navy Thanh Lịch", hex: "#1e293b" },
  { label: "Xanh Hoàng Gia", hex: "#2563eb" },
  { label: "Đỏ Ruby", hex: "#e11d48" },
  { label: "Xanh Ngọc", hex: "#0f766e" },
  { label: "Tím Hoàng Gia", hex: "#9333ea" }
];

function TemplatesContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [templates, setTemplates] = useState<CVTemplateItem[]>(STATIC_IT_TEMPLATES);
  const [selectedStyle, setSelectedStyle] = useState<string>(searchParams.get("style") || "all");
  const [selectedCategory, setSelectedCategory] = useState<string>(searchParams.get("role") || searchParams.get("category") || "all");
  const [activeColor, setActiveColor] = useState<string>("");
  const [previewTemplate, setPreviewTemplate] = useState<CVTemplateItem | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  // Load from backend API with fallback
  useEffect(() => {
    async function loadBackendTemplates() {
      try {
        setLoading(true);
        const data = await fetchApi("/cv-templates");
        if (data && Array.isArray(data) && data.length > 0) {
          setTemplates(data);
        }
      } catch (err) {
        console.log("Using static templates fallback");
      } finally {
        setLoading(false);
      }
    }
    loadBackendTemplates();
  }, []);

  // Sync state if URL query params change
  useEffect(() => {
    const s = searchParams.get("style");
    const r = searchParams.get("role") || searchParams.get("category");
    if (s) setSelectedStyle(s);
    if (r) setSelectedCategory(r);
  }, [searchParams]);

  const handleStyleChange = (styleKey: string) => {
    setSelectedStyle(styleKey);
    const params = new URLSearchParams(window.location.search);
    if (styleKey === "all") {
      params.delete("style");
    } else {
      params.set("style", styleKey);
    }
    const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname;
    window.history.replaceState(null, "", newUrl);
  };

  const handleCategoryChange = (catKey: string) => {
    setSelectedCategory(catKey);
    const params = new URLSearchParams(window.location.search);
    if (catKey === "all") {
      params.delete("role");
      params.delete("category");
    } else {
      params.set("role", catKey);
    }
    const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname;
    window.history.replaceState(null, "", newUrl);
  };

  // Filter templates dynamically
  const filteredTemplates = templates.filter((tpl) => {
    const matchStyle = selectedStyle === "all" || tpl.style === selectedStyle;
    const matchCategory = selectedCategory === "all" || tpl.category === selectedCategory || (selectedCategory === "developer" && tpl.category === "developer");
    return matchStyle && matchCategory;
  });

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />

      {/* Header Banner */}
      <section className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 text-white py-12 px-4 sm:px-6 lg:px-8 border-b border-emerald-900/40">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" />
                Chuẩn hóa bộ lọc ATS & Nhà tuyển dụng Hà Nội 2026
              </div>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                Kho Mẫu CV Xin Việc <span className="text-emerald-400">Chuyên Nghiệp</span>
              </h1>
              <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
                Tăng 80% tỷ lệ được nhà tuyển dụng mời phỏng vấn với các mẫu CV được thiết kế tối ưu hóa từ khóa và cấu trúc theo tiêu chuẩn TopCV & ATS quốc tế.
              </p>
            </div>

            <div className="flex items-center gap-3 self-start md:self-center">
              <Link
                href="/cv-builder/upload"
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold backdrop-blur-xs border border-white/15 transition-all flex items-center gap-2"
              >
                Tải CV có sẵn lên
              </Link>
              <Link
                href="/cv-builder/manage"
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/30 transition-all flex items-center gap-2"
              >
                Quản lý CV của tôi
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="sticky top-16 z-30 bg-white border-b border-slate-200 py-4 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          {/* Row 1: Style Filters & Color Picker */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1">
                Style:
              </span>
              <button
                onClick={() => handleStyleChange("all")}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  selectedStyle === "all"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Tất cả style
              </button>
              <button
                onClick={() => handleStyleChange("simple")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  selectedStyle === "simple"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                Mẫu Đơn giản
              </button>
              <button
                onClick={() => handleStyleChange("impressive")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  selectedStyle === "impressive"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                Mẫu Ấn tượng
              </button>
              <button
                onClick={() => handleStyleChange("professional")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  selectedStyle === "professional"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Star className="w-3.5 h-3.5" />
                Mẫu Chuyên nghiệp
              </button>
              <button
                onClick={() => handleStyleChange("harvard")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  selectedStyle === "harvard"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Feather className="w-3.5 h-3.5" />
                Mẫu Harvard
              </button>
            </div>

            {/* Color Swatches */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1">
                Gam màu:
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveColor("")}
                  title="Màu gốc của từng mẫu CV"
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                    activeColor === ""
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Đa sắc
                </button>
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.hex}
                    onClick={() => setActiveColor(c.hex)}
                    title={c.label}
                    className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                      activeColor === c.hex ? "scale-125 ring-2 ring-offset-2 ring-emerald-500" : "hover:scale-110"
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: IT Role / Category Filters */}
          <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-100">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-1 shrink-0">
              Ngành nghề IT:
            </span>
            {IT_CATEGORIES.map(({ key, label, Icon }) => (
              <button
                key={key}
                onClick={() => handleCategoryChange(key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
                  selectedCategory === key
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Grid of Templates */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <div className="flex items-center justify-between mb-6">
          <span className="text-sm text-slate-500 font-medium">
            Hiển thị <strong className="text-slate-900">{filteredTemplates.length}</strong> mẫu CV phù hợp
          </span>
          {(selectedStyle !== "all" || selectedCategory !== "all") && (
            <button
              onClick={() => {
                handleStyleChange("all");
                handleCategoryChange("all");
              }}
              className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
            >
              Xóa bộ lọc (Xem tất cả {templates.length} mẫu)
            </button>
          )}
          <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-md">
            Miễn phí 100% khi tạo CV & tải PDF
          </span>
        </div>

        {filteredTemplates.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
            <Search className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">Không tìm thấy mẫu CV theo bộ lọc này</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Bạn có thể thử chọn phong cách khác hoặc bấm xem tất cả các mẫu CV chuẩn ATS của chúng tôi.
            </p>
            <button
              onClick={() => {
                handleStyleChange("all");
                handleCategoryChange("all");
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-xs hover:bg-emerald-700 transition-colors"
            >
              Xem tất cả mẫu CV
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredTemplates.map((tpl) => {
              const cardColor = activeColor || tpl.theme_color_hex || "#00b14f";
              return (
              <div
                key={tpl.id || tpl.code}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col group"
              >
                {/* Miniature Mockup Area - mỗi mẫu dùng đúng bố cục & màu sắc riêng */}
                <div className="relative h-76 bg-slate-100 p-4 flex items-center justify-center overflow-hidden border-b border-slate-100 group-hover:bg-slate-200/50 transition-colors">
                  {/* Badge */}
                  {tpl.badge && (
                    <span
                      className="absolute top-3 left-3 z-10 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white shadow-xs"
                      style={{ backgroundColor: cardColor }}
                    >
                      {tpl.badge}
                    </span>
                  )}

                  <div className="transform group-hover:scale-105 transition-transform duration-300">
                    <CVTemplateMiniMockup
                      code={tpl.code}
                      style={tpl.style}
                      themeColorHex={cardColor}
                      defaultContent={tpl.default_content}
                    />
                  </div>

                  {/* Hover overlay action buttons */}
                  <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                    <button
                      onClick={() => setPreviewTemplate(tpl)}
                      className="px-3.5 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold hover:bg-slate-100 transition-all flex items-center gap-1.5 shadow-md cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Xem trước
                    </button>
                    <Link
                      href={`/cv-builder/${tpl.code}?template=${tpl.code}&theme=${encodeURIComponent(cardColor)}`}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-md"
                    >
                      Dùng mẫu này
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Template Info Content */}
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                      <span className="font-semibold uppercase text-[10px] tracking-wider" style={{ color: cardColor }}>
                        {tpl.category.replace("_", " / ")} • {tpl.style}
                      </span>
                      <span>{Number(tpl.users_count || 10000).toLocaleString()} lượt dùng</span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-base mb-2 group-hover:text-emerald-600 transition-colors">
                      {tpl.name}
                    </h3>
                    <p className="text-slate-600 text-xs leading-relaxed line-clamp-2 mb-3">
                      {tpl.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(tpl.tags || []).map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium"
                        >
                          {t}
                        </span>
                      ))}
                    </div>

                    <Link
                      href={`/cv-builder/${tpl.code}?template=${tpl.code}&theme=${encodeURIComponent(cardColor)}`}
                      className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 shrink-0 ml-2"
                    >
                      Dùng mẫu
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Preview Modal */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-base">{previewTemplate.name}</h3>
                <span className="text-xs text-slate-500">{previewTemplate.description}</span>
              </div>
              <button
                onClick={() => setPreviewTemplate(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8 overflow-y-auto bg-slate-100 flex justify-center">
              <CVTemplateFullPreview
                code={previewTemplate.code}
                name={previewTemplate.name}
                style={previewTemplate.style}
                themeColorHex={activeColor || previewTemplate.theme_color_hex || "#00b14f"}
                fontFamily={previewTemplate.font_family}
                defaultSections={previewTemplate.default_sections}
                defaultContent={previewTemplate.default_content}
              />
            </div>

            <div className="p-4 border-t border-slate-200 bg-white flex items-center justify-between">
              <button
                onClick={() => setPreviewTemplate(null)}
                className="px-4 py-2 rounded-xl text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
              <Link
                href={`/cv-builder/${previewTemplate.code}?template=${previewTemplate.code}&theme=${encodeURIComponent(activeColor || previewTemplate.theme_color_hex || "#00b14f")}`}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-700/20 flex items-center gap-1.5"
              >
                Dùng mẫu này ngay
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TemplatesPage() {
  return (
    <RequireAuthGuard
      actionTitle="chọn mẫu CV và tạo CV"
      description="Vui lòng đăng nhập tài khoản SmartHire để lựa chọn mẫu CV chuẩn ATS và lưu hồ sơ cá nhân."
    >
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-50 flex items-center justify-center">
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs text-slate-500 font-medium">Đang nạp kho mẫu CV...</span>
            </div>
          </div>
        }
      >
        <TemplatesContent />
      </Suspense>
    </RequireAuthGuard>
  );
}
