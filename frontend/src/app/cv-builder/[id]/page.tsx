"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { fetchApi } from "@/lib/api";
import RequireAuthGuard from "@/components/RequireAuthGuard";
import {
  Save,
  CheckCircle,
  Palette,
  Layout,
  Type,
  Sparkles,
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Globe,
  Briefcase,
  GraduationCap,
  Undo2,
  Redo2,
  Eye,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Layers,
  HelpCircle,
  X,
  Camera,
  ZoomIn,
  ZoomOut,
  Calendar,
  User,
  Award,
  Target,
  Users,
  Printer,
  FileText,
  Check
} from "lucide-react";

interface EducationItem {
  id: string;
  school: string;
  degree: string;
  period: string;
  description: string;
}

interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  period: string;
  description: string;
}

interface ActivityItem {
  id: string;
  organization: string;
  role: string;
  period: string;
  description: string;
}

interface CertificateItem {
  id: string;
  time: string;
  name: string;
}

export interface CVData {
  title: string;
  template: string;
  themeColor: string;
  fontFamily: string;
  fontSizeScale: "small" | "medium" | "large";
  lineHeight: number;
  language: "vi" | "en" | "ja" | "zh";
  bgStyle: "clean" | "subtle" | "grid";
  avatarUrl: string | null;
  personalInfo: {
    fullName: string;
    jobTitle: string;
    dob: string;
    gender: string;
    phone: string;
    email: string;
    website: string;
    address: string;
  };
  objective: string;
  educationList: EducationItem[];
  experienceList: ExperienceItem[];
  activitiesList: ActivityItem[];
  certificatesList: CertificateItem[];
  sectionOrder: string[];
  visibleSections: Record<string, boolean>;
}

const TRANSLATIONS = {
  vi: {
    name: "Tiếng Việt",
    objectiveTitle: "MỤC TIÊU NGHỀ NGHIỆP",
    educationTitle: "HỌC VẤN",
    experienceTitle: "KINH NGHIỆM LÀM VIỆC",
    activitiesTitle: "HOẠT ĐỘNG",
    certificatesTitle: "CHỨNG CHỈ",
    dobLabel: "Ngày sinh",
    genderLabel: "Giới tính",
    phoneLabel: "Điện thoại",
    emailLabel: "Email",
    websiteLabel: "Website",
    addressLabel: "Địa chỉ",
    uploadPhoto: "Tải ảnh 3x4",
    addItem: "Thêm mục",
    deleteSection: "Xóa mục",
    moveUp: "Lên",
    moveDown: "Xuống",
    jobTitleVal: "Kỹ sư Backend & Trí tuệ Nhân tạo",
    genderVal: "Nam",
    addressVal: "Quận Cầu Giấy, thành phố Hà Nội",
    objectiveVal:
      "Kỹ sư phần mềm đam mê kiến trúc phân tán và ứng dụng AI thực chiến. Mục tiêu trong 2 năm tới trở thành Kỹ sư Trưởng (Tech Lead) tại tập đoàn công nghệ lớn tại Hà Nội."
  },
  en: {
    name: "Tiếng Anh",
    objectiveTitle: "CAREER OBJECTIVE",
    educationTitle: "EDUCATION",
    experienceTitle: "WORK EXPERIENCE",
    activitiesTitle: "ACTIVITIES",
    certificatesTitle: "CERTIFICATIONS",
    dobLabel: "Date of Birth",
    genderLabel: "Gender",
    phoneLabel: "Phone",
    emailLabel: "Email",
    websiteLabel: "Website",
    addressLabel: "Address",
    uploadPhoto: "Upload Photo",
    addItem: "Add Item",
    deleteSection: "Remove",
    moveUp: "Up",
    moveDown: "Down",
    jobTitleVal: "Backend & AI Engineer",
    genderVal: "Male",
    addressVal: "Cau Giay District, Hanoi, Vietnam",
    objectiveVal:
      "Software engineer passionate about scalable microservices and real-world AI applications. Aiming to advance to Tech Lead within 2 years at a leading technology enterprise in Hanoi."
  },
  ja: {
    name: "Tiếng Nhật",
    objectiveTitle: "志望動機 / 自己PR",
    educationTitle: "学歴",
    experienceTitle: "職務経歴",
    activitiesTitle: "課外活動",
    certificatesTitle: "資格・認定",
    dobLabel: "生年月日",
    genderLabel: "性別",
    phoneLabel: "電話番号",
    emailLabel: "メール",
    websiteLabel: "ウェブサイト",
    addressLabel: "現住所",
    uploadPhoto: "写真追加",
    addItem: "項目追加",
    deleteSection: "削除",
    moveUp: "上へ",
    moveDown: "下へ",
    jobTitleVal: "バックエンド & AI エンジニア",
    genderVal: "男性",
    addressVal: "ベトナム ハノイ市 コウザイ区",
    objectiveVal:
      "マイクロサービス分散アーキテクチャおよび実用AIエンジニアリングに情熱を注ぐソフトウェア技術者。2年以内に大手IT企業でテックリードになることを目標としています。"
  },
  zh: {
    name: "Tiếng Trung",
    objectiveTitle: "个人目标 / 职业规划",
    educationTitle: "教育背景",
    experienceTitle: "工作经历",
    activitiesTitle: "社会活动",
    certificatesTitle: "荣誉证书",
    dobLabel: "出生日期",
    genderLabel: "性别",
    phoneLabel: "联系电话",
    emailLabel: "电子邮箱",
    websiteLabel: "个人主页",
    addressLabel: "联系地址",
    uploadPhoto: "上传照片",
    addItem: "添加项目",
    deleteSection: "删除",
    moveUp: "上移",
    moveDown: "下移",
    jobTitleVal: "后端与人工智能开发工程师",
    genderVal: "男",
    addressVal: "越南河内市纸桥郡",
    objectiveVal:
      "热衷于分布式微服务架构与大模型工程化落地的高级软件工程师。目标在2年内成长为河内头部科技企业技术主管 (Tech Lead)。"
  }
};

const FONT_OPTIONS = [
  { value: "Roboto", label: "Roboto (TopCV Chuẩn)", fontFace: "'Roboto', sans-serif" },
  { value: "Inter", label: "Inter (Công nghệ Hiện đại)", fontFace: "'Inter', sans-serif" },
  { value: "Arial", label: "Arial (Tối giản ATS)", fontFace: "Arial, Helvetica, sans-serif" },
  { value: "Open Sans", label: "Open Sans (Dễ đọc)", fontFace: "'Open Sans', sans-serif" },
  { value: "Montserrat", label: "Montserrat (Thanh lịch)", fontFace: "'Montserrat', sans-serif" }
];

const TEMPLATE_PRESETS = [
  { code: "MODERN_TWO_COL_IT", name: "Kỹ sư Python & AI Hà Nội", category: "Lập trình viên", color: "#00b14f" },
  { code: "HARVARD_CLASSIC", name: "Harvard Classic Clean ATS", category: "Đa ngành", color: "#1e293b" },
  { code: "EXECUTIVE_SALES", name: "Chuyên viên Kinh doanh B2B Tech", category: "Kinh doanh", color: "#2563eb" },
  { code: "MINIMALIST_ACCOUNTANT", name: "Kế toán Tổng hợp & Thuế", category: "Kế toán", color: "#0f766e" },
  { code: "DIGITAL_MARKETING_GROWTH", name: "Digital & Growth Marketing", category: "Marketing", color: "#e11d48" },
  { code: "FRONTEND_REACT_CREATIVE", name: "Frontend React & Next.js", category: "Lập trình viên", color: "#0284c7" },
  { code: "DEVOPS_CLOUD_ARCHITECT", name: "DevOps & Cloud Infrastructure", category: "Lập trình viên", color: "#4f46e5" },
  { code: "HR_TALENT_ACQUISITION", name: "Tuyển dụng & Quản trị Nhân sự", category: "Nhân sự", color: "#d97706" },
  { code: "UI_UX_PRODUCT_DESIGNER", name: "Thiết kế Trải nghiệm UI/UX", category: "Thiết kế", color: "#9333ea" },
  { code: "FRESHER_INTERN_STANDARD", name: "Thực tập sinh & Fresher", category: "Thực tập", color: "#059669" }
];

const INITIAL_CV_DATA: CVData = {
  title: "CV chưa đặt tên",
  template: "MODERN_TWO_COL_IT",
  themeColor: "#00b14f",
  fontFamily: "Roboto",
  fontSizeScale: "medium",
  lineHeight: 1.4,
  language: "vi",
  bgStyle: "clean",
  avatarUrl: null,
  personalInfo: {
    fullName: "NGUYỄN VĂN AN",
    jobTitle: "Kỹ sư Backend & Trí tuệ Nhân tạo",
    dob: "15/08/2001",
    gender: "Nam",
    phone: "0123 456 789",
    email: "datd15287@gmail.com",
    website: "facebook.com/TopCV.vn",
    address: "Quận Cầu Giấy, thành phố Hà Nội"
  },
  objective:
    "Kỹ sư phần mềm đam mê kiến trúc phân tán và ứng dụng AI thực chiến. Mục tiêu trong 2 năm tới trở thành Kỹ sư Trưởng (Tech Lead) tại tập đoàn công nghệ lớn tại Hà Nội.",
  educationList: [
    {
      id: "edu-1",
      school: "Đại học Bách Khoa Hà Nội",
      degree: "Kỹ sư Công nghệ Thông tin",
      period: "2019 - 2024",
      description: "GPA: 3.45/4.0. Giải Ba Olympic Tin học sinh viên cấp trường năm 2023."
    }
  ],
  experienceList: [
    {
      id: "exp-1",
      company: "FPT Software Hà Nội",
      role: "Python Backend Developer",
      period: "2024 - Nay",
      description:
        "Phát triển các microservices hiệu năng cao bằng FastAPI và PostgreSQL, xử lý hơn 200,000 yêu cầu/ngày với độ ổn định 99.9%."
    }
  ],
  activitiesList: [
    {
      id: "act-1",
      organization: "CLB Lập trình Khoa CNTT - Bách Khoa",
      role: "Trưởng ban Chuyên môn",
      period: "2022 - 2023",
      description: "Tổ chức chuỗi workshop chuyên sâu về Python và Git cho hơn 300 sinh viên khóa mới."
    }
  ],
  certificatesList: [
    { id: "cert-1", time: "2025", name: "AWS Certified Solutions Architect – Associate" },
    { id: "cert-2", time: "2024", name: "IELTS Academic 7.0" }
  ],
  sectionOrder: ["objective", "education", "experience", "activities", "certificates"],
  visibleSections: {
    objective: true,
    education: true,
    experience: true,
    activities: true,
    certificates: true
  }
};

interface AutoResizeTextareaProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
  rows?: number;
}

function AutoResizeTextarea({
  value,
  onChange,
  className = "",
  style = {},
  placeholder = "",
  rows = 1
}: AutoResizeTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    adjustHeight();
  }, [value, style?.lineHeight]);

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={(e) => {
        onChange(e);
        adjustHeight();
      }}
      rows={rows}
      placeholder={placeholder}
      className={className}
      style={{
        ...style,
        overflow: "hidden",
        resize: "none"
      }}
    />
  );
}

function CVBuilderContent() {
  const router = useRouter();
  const routerParams = useParams();
  const searchParams = useSearchParams();

  const idFromParams = typeof routerParams?.id === "string" ? routerParams.id : "demo";
  const [docId, setDocId] = useState<string>(idFromParams);
  const urlTemplate = searchParams?.get("template") || idFromParams;
  const urlTheme = searchParams?.get("theme");

  // Core Undo/Redo State Machine
  const [past, setPast] = useState<CVData[]>([]);
  const [present, setPresent] = useState<CVData>(() => ({
    ...INITIAL_CV_DATA,
    template: urlTemplate || INITIAL_CV_DATA.template,
    themeColor: urlTheme || INITIAL_CV_DATA.themeColor
  }));
  const [future, setFuture] = useState<CVData[]>([]);

  // UI States
  const [activeSidebarTab, setActiveSidebarTab] = useState<
    "design" | "add_section" | "layout" | "templates" | "tips" | null
  >("design");
  const [showHintBanner, setShowHintBanner] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(100);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const typingDebounceTimer = useRef<NodeJS.Timeout | null>(null);

  const isUUID = (str: string) =>
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

  // Tải CV: Ưu tiên nạp từ cơ sở dữ liệu hệ thống PostgreSQL (hoàn toàn không qua Supabase)
  useEffect(() => {
    let isMounted = true;
    const loadCVData = async () => {
      // 1. Nếu param là UUID của CV đã lưu trong PostgreSQL, tải trực tiếp từ DB
      if (isUUID(idFromParams)) {
        try {
          const doc = await fetchApi(`/cv-builder/${idFromParams}`);
          if (doc && doc.content_json && isMounted) {
            const rawContent = doc.content_json;
            const pInfo = rawContent.personalInfo || {};

            // Chuẩn hóa danh sách học vấn nếu dữ liệu lưu dạng legacy
            let normalizedEdu = rawContent.educationList;
            if (!Array.isArray(normalizedEdu) || normalizedEdu.length === 0) {
              if (Array.isArray(rawContent.education) && rawContent.education.length > 0) {
                normalizedEdu = rawContent.education.map((e: any, idx: number) => ({
                  id: e.id || `edu-legacy-${idx}`,
                  school: e.school || "Trường Đại học",
                  degree: e.degree || e.major || "Chuyên ngành",
                  period: e.period || e.time || (e.startDate ? `${e.startDate} - ${e.endDate || "Nay"}` : "2020 - 2024"),
                  description: e.description || e.details || ""
                }));
              }
            }

            // Chuẩn hóa danh sách kinh nghiệm nếu dữ liệu lưu dạng legacy
            let normalizedExp = rawContent.experienceList;
            if (!Array.isArray(normalizedExp) || normalizedExp.length === 0) {
              const expSource = rawContent.work_experience || rawContent.experience;
              if (Array.isArray(expSource) && expSource.length > 0) {
                normalizedExp = expSource.map((e: any, idx: number) => ({
                  id: e.id || `exp-legacy-${idx}`,
                  company: e.company || "Tên công ty",
                  role: e.role || e.position || "Lập trình viên",
                  period: e.period || e.time || (e.startDate ? `${e.startDate} - ${e.endDate || "Nay"}` : "2024 - Nay"),
                  description: e.description || e.details || ""
                }));
              }
            }

            // Chuẩn hóa thứ tự section để khớp với hệ thống hiển thị của builder
            const validSections = ["objective", "education", "experience", "activities", "certificates"];
            let normalizedOrder = Array.isArray(doc.section_order) ? doc.section_order.map((s: string) => {
              if (s === "work_experience") return "experience";
              if (s === "career_objective") return "objective";
              if (s === "certifications_awards" || s === "certifications") return "certificates";
              return s;
            }).filter((s: string) => validSections.includes(s)) : [];

            if (normalizedOrder.length === 0) {
              normalizedOrder = validSections;
            } else {
              validSections.forEach(s => {
                if (!normalizedOrder.includes(s)) normalizedOrder.push(s);
              });
            }

            setPresent((current) => ({
              ...current,
              title: doc.title || current.title,
              template: doc.template_code || current.template,
              themeColor: doc.theme_color_hex || current.themeColor,
              fontFamily: doc.font_family || current.fontFamily,
              sectionOrder: normalizedOrder,
              avatarUrl: rawContent.avatarUrl || pInfo.avatarUrl || current.avatarUrl,
              personalInfo: {
                fullName: pInfo.fullName || rawContent.fullName || current.personalInfo.fullName,
                jobTitle: pInfo.jobTitle || pInfo.title || rawContent.jobTitle || current.personalInfo.jobTitle,
                dob: pInfo.dob || pInfo.birthDate || rawContent.birthDate || rawContent.dob || current.personalInfo.dob,
                gender: pInfo.gender || rawContent.gender || current.personalInfo.gender,
                phone: pInfo.phone || rawContent.phone || current.personalInfo.phone,
                email: pInfo.email || rawContent.email || current.personalInfo.email,
                website: pInfo.website || pInfo.github || rawContent.website || rawContent.github || current.personalInfo.website,
                address: pInfo.address || rawContent.address || current.personalInfo.address
              },
              objective: rawContent.objective || rawContent.career_objective || current.objective,
              educationList: normalizedEdu && normalizedEdu.length > 0 ? normalizedEdu : current.educationList,
              experienceList: normalizedExp && normalizedExp.length > 0 ? normalizedExp : current.experienceList,
              activitiesList: Array.isArray(rawContent.activitiesList) && rawContent.activitiesList.length > 0
                ? rawContent.activitiesList
                : Array.isArray(rawContent.activities) && rawContent.activities.length > 0
                ? rawContent.activities
                : current.activitiesList,
              certificatesList: Array.isArray(rawContent.certificatesList) && rawContent.certificatesList.length > 0
                ? rawContent.certificatesList
                : Array.isArray(rawContent.certificates) && rawContent.certificates.length > 0
                ? rawContent.certificates
                : current.certificatesList,
              visibleSections: rawContent.visibleSections || current.visibleSections,
              language: rawContent.language || current.language,
              fontSizeScale: rawContent.fontSizeScale || current.fontSizeScale,
              lineHeight: rawContent.lineHeight || current.lineHeight,
              bgStyle: rawContent.bgStyle || current.bgStyle,
              ...(urlTheme ? { themeColor: urlTheme } : {}),
              ...(urlTemplate && urlTemplate !== "demo" ? { template: urlTemplate } : {})
            }));
            return;
          }
        } catch (e) {
          console.warn("Could not load CV from PostgreSQL, fallback to local:", e);
        }
      }

      // 2. Fallback sang localStorage nếu là mẫu mới hoặc đang chạy offline
      try {
        const storageKey = `smarthire_cv_${idFromParams}`;
        const savedData = localStorage.getItem(storageKey) || localStorage.getItem("smarthire_cv_latest");
        if (savedData && isMounted) {
          const parsed = JSON.parse(savedData);
          if (parsed && typeof parsed === "object" && parsed.personalInfo) {
            setPresent((current) => ({
              ...current,
              ...parsed,
              ...(urlTheme ? { themeColor: urlTheme } : {}),
              ...(urlTemplate && urlTemplate !== "demo" ? { template: urlTemplate } : {})
            }));
          }
        }
      } catch (e) {
        console.warn("Could not load CV from localStorage:", e);
      }
    };

    loadCVData();
    return () => {
      isMounted = false;
    };
  }, [idFromParams, urlTemplate, urlTheme]);

  // Unified State Updater with Automatic Undo Stack Recording
  const updatePresent = (updater: Partial<CVData> | ((prev: CVData) => CVData), pushHistory = true) => {
    setPresent((current) => {
      const next = typeof updater === "function" ? updater(current) : { ...current, ...updater };
      if (pushHistory) {
        setPast((oldPast) => [...oldPast.slice(-30), current]);
        setFuture([]);
      }
      return next;
    });
  };

  // Debounced updater for rapid text inputs (typing)
  const updateTextField = (updater: (prev: CVData) => CVData) => {
    setPresent((current) => {
      if (!typingDebounceTimer.current) {
        setPast((oldPast) => [...oldPast.slice(-30), current]);
        setFuture([]);
      }
      if (typingDebounceTimer.current) {
        clearTimeout(typingDebounceTimer.current);
      }
      typingDebounceTimer.current = setTimeout(() => {
        typingDebounceTimer.current = null;
      }, 500);

      return updater(current);
    });
  };

  // Undo Handler
  const handleUndo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    const newPast = past.slice(0, past.length - 1);
    setFuture((f) => [present, ...f]);
    setPast(newPast);
    setPresent(previous);
  };

  // Redo Handler
  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    const newFuture = future.slice(1);
    setPast((p) => [...p, present]);
    setFuture(newFuture);
    setPresent(next);
  };

  // Save CV Handler (Dual Persistence: LocalStorage + Backend API)
  // Save CV Handler (Lưu dữ liệu cấu trúc vào PostgreSQL Database + LocalStorage, KHÔNG qua Supabase)
  const handleSaveCV = async () => {
    setSaving(true);
    const now = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    // 1. Luôn lưu vào LocalStorage máy khách
    try {
      const cvJson = JSON.stringify(present);
      localStorage.setItem(`smarthire_cv_${docId}`, cvJson);
      localStorage.setItem("smarthire_cv_latest", cvJson);
    } catch (e) {
      console.error("Local storage save error:", e);
    }

    // 2. Gửi lưu trữ trực tiếp vào bảng cv_builder_documents (PostgreSQL)
    try {
      const payload = {
        title: present.title || "CV chưa đặt tên",
        template_code: present.template,
        theme_color_hex: present.themeColor,
        font_family: present.fontFamily,
        section_order: present.sectionOrder,
        content_json: {
          avatarUrl: present.avatarUrl,
          personalInfo: {
            ...present.personalInfo,
            avatarUrl: present.avatarUrl
          },
          // Alias tương thích trực tiếp với CVPreviewModal, Candidate Profile & Applicant view
          fullName: present.personalInfo.fullName,
          jobTitle: present.personalInfo.jobTitle,
          title: present.personalInfo.jobTitle,
          dob: present.personalInfo.dob,
          birthDate: present.personalInfo.dob,
          gender: present.personalInfo.gender,
          phone: present.personalInfo.phone,
          email: present.personalInfo.email,
          website: present.personalInfo.website,
          github: present.personalInfo.website,
          address: present.personalInfo.address,
          objective: present.objective,
          career_objective: present.objective,
          educationList: present.educationList,
          education: present.educationList.map(e => ({
            school: e.school,
            degree: e.degree,
            major: e.degree,
            time: e.period,
            period: e.period,
            details: e.description,
            description: e.description
          })),
          experienceList: present.experienceList,
          experience: present.experienceList.map(e => ({
            company: e.company,
            role: e.role,
            position: e.role,
            time: e.period,
            period: e.period,
            description: e.description
          })),
          work_experience: present.experienceList.map(e => ({
            company: e.company,
            position: e.role,
            period: e.period,
            description: e.description
          })),
          activitiesList: present.activitiesList,
          activities: present.activitiesList.map(a => ({
            organization: a.organization,
            role: a.role,
            time: a.period,
            period: a.period,
            description: a.description
          })),
          certificatesList: present.certificatesList,
          certificates: present.certificatesList.map(c => ({
            name: c.name,
            time: c.time
          })),
          language: present.language,
          fontSizeScale: present.fontSizeScale,
          lineHeight: present.lineHeight,
          bgStyle: present.bgStyle,
          visibleSections: present.visibleSections,
          themeColor: present.themeColor,
          fontFamily: present.fontFamily,
          sectionOrder: present.sectionOrder
        }
      };

      let savedDoc;
      if (isUUID(docId)) {
        // Cập nhật bản ghi có sẵn trong PostgreSQL
        savedDoc = await fetchApi(`/cv-builder/${docId}`, {
          method: "PUT",
          body: JSON.stringify(payload)
        });
      } else {
        // Khởi tạo bản ghi mới trong PostgreSQL
        savedDoc = await fetchApi("/cv-builder", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        if (savedDoc && savedDoc.id) {
          setDocId(savedDoc.id);
          window.history.replaceState(null, "", `/cv-builder/${savedDoc.id}`);
        }
      }
      setSaveSuccessMsg(`Đã lưu CV thành công! Đang chuyển về trang Quản lý CV...`);
      setTimeout(() => {
        router.push("/cv-builder/manage");
      }, 800);
    } catch (err) {
      console.warn("Lưu qua API không thành công, đã lưu vào bộ nhớ trình duyệt:", err);
      setSaveSuccessMsg(`Đã lưu CV thành công vào bộ nhớ trình duyệt! Đang chuyển về trang Quản lý CV...`);
      setTimeout(() => {
        router.push("/cv-builder/manage");
      }, 800);
    } finally {
      setSaving(false);
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    }
  };

  // Avatar upload handler
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          updatePresent({ avatarUrl: event.target.result as string });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Section Reordering
  const moveSection = (sectionKey: string, direction: "up" | "down") => {
    const idx = present.sectionOrder.indexOf(sectionKey);
    if (idx === -1) return;
    const newOrder = [...present.sectionOrder];
    if (direction === "up" && idx > 0) {
      const temp = newOrder[idx - 1];
      newOrder[idx - 1] = newOrder[idx];
      newOrder[idx] = temp;
      updatePresent({ sectionOrder: newOrder });
    } else if (direction === "down" && idx < newOrder.length - 1) {
      const temp = newOrder[idx + 1];
      newOrder[idx + 1] = newOrder[idx];
      newOrder[idx] = temp;
      updatePresent({ sectionOrder: newOrder });
    }
  };

  // Add Item Helpers
  const addEducation = () => {
    updatePresent({
      educationList: [
        ...present.educationList,
        {
          id: `edu-${Date.now()}`,
          school: "Tên trường đại học / Cơ sở đào tạo",
          degree: "Chuyên ngành / Bằng cấp",
          period: "Bắt đầu - Kết thúc",
          description: "Điểm trung bình (GPA), học bổng hoặc đề tài nghiên cứu nổi bật."
        }
      ]
    });
  };

  const removeEducation = (id: string) => {
    updatePresent({
      educationList: present.educationList.filter((e) => e.id !== id)
    });
  };

  const addExperience = () => {
    updatePresent({
      experienceList: [
        ...present.experienceList,
        {
          id: `exp-${Date.now()}`,
          company: "Tên doanh nghiệp / Công ty",
          role: "Vị trí đảm nhiệm",
          period: "Bắt đầu - Kết thúc",
          description: "Mô tả kết quả công việc theo mô hình STAR, số liệu tăng trưởng và công nghệ sử dụng."
        }
      ]
    });
  };

  const removeExperience = (id: string) => {
    updatePresent({
      experienceList: present.experienceList.filter((e) => e.id !== id)
    });
  };

  const addActivity = () => {
    updatePresent({
      activitiesList: [
        ...present.activitiesList,
        {
          id: `act-${Date.now()}`,
          organization: "Tổ chức / Câu lạc bộ / Dự án",
          role: "Trưởng ban / Thành viên",
          period: "Bắt đầu - Kết thúc",
          description: "Mô tả vai trò và giá trị đóng góp cho cộng đồng."
        }
      ]
    });
  };

  const removeActivity = (id: string) => {
    updatePresent({
      activitiesList: present.activitiesList.filter((a) => a.id !== id)
    });
  };

  const addCertificate = () => {
    updatePresent({
      certificatesList: [
        ...present.certificatesList,
        {
          id: `cert-${Date.now()}`,
          time: "Năm",
          name: "Tên chứng chỉ nghề nghiệp hoặc giải thưởng"
        }
      ]
    });
  };

  const removeCertificate = (id: string) => {
    updatePresent({
      certificatesList: present.certificatesList.filter((c) => c.id !== id)
    });
  };

  // Language Change with Optional Content Localization
  const handleLanguageChange = (lang: "vi" | "en" | "ja" | "zh") => {
    const tLang = TRANSLATIONS[lang];
    updatePresent({
      language: lang,
      personalInfo: {
        ...present.personalInfo,
        gender: tLang.genderVal,
        jobTitle: present.personalInfo.jobTitle === TRANSLATIONS[present.language].jobTitleVal ? tLang.jobTitleVal : present.personalInfo.jobTitle,
        address: present.personalInfo.address === TRANSLATIONS[present.language].addressVal ? tLang.addressVal : present.personalInfo.address
      },
      objective: present.objective === TRANSLATIONS[present.language].objectiveVal ? tLang.objectiveVal : present.objective
    });
  };

  const t = TRANSLATIONS[present.language];
  const activeFont = FONT_OPTIONS.find((f) => f.value === present.fontFamily) || FONT_OPTIONS[0];

  // Dynamic Spacing Factor based on line-height
  const lineSpacingMultiplier = present.lineHeight;
  const sectionGapPx = Math.round(18 * (present.lineHeight / 1.4));
  const itemGapPx = Math.round(12 * (present.lineHeight / 1.4));

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans select-text">
      {/* 1. TOP HEADER TOOLBAR (TopCV Exact Image 2) */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 px-4 sm:px-6 py-2.5 flex items-center justify-between shadow-xs no-print">
        <div className="flex items-center gap-4">
          <Link
            href="/cv-builder/templates"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-emerald-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Mẫu CV</span>
          </Link>

          <div className="h-5 w-px bg-slate-200" />

          {/* Editable CV Title Input */}
          <div className="flex items-center gap-2 group">
            <span className="text-slate-400 text-sm">📄</span>
            <input
              type="text"
              value={present.title}
              onChange={(e) => updateTextField((prev) => ({ ...prev, title: e.target.value }))}
              className="font-bold text-sm text-slate-800 bg-transparent hover:bg-slate-50 focus:bg-white px-2 py-1 rounded-md border border-transparent focus:border-emerald-500 focus:outline-hidden transition-all max-w-[280px] sm:max-w-[400px]"
              placeholder="Nhập tên CV..."
            />
          </div>
        </div>

        {/* Action Buttons: Undo/Redo, Preview, Save CV */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={handleUndo}
              disabled={past.length === 0}
              className={`p-1.5 rounded-lg transition-all ${
                past.length > 0
                  ? "text-slate-700 hover:bg-white hover:text-emerald-600 cursor-pointer shadow-xs"
                  : "text-slate-300 cursor-not-allowed"
              }`}
              title="Hoàn tác (Undo)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleRedo}
              disabled={future.length === 0}
              className={`p-1.5 rounded-lg transition-all ${
                future.length > 0
                  ? "text-slate-700 hover:bg-white hover:text-emerald-600 cursor-pointer shadow-xs"
                  : "text-slate-300 cursor-not-allowed"
              }`}
              title="Làm lại (Redo)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setPreviewModalOpen(true)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4 text-slate-500" />
            <span>Xem trước</span>
          </button>

          <button
            onClick={handleSaveCV}
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs shadow-emerald-600/30 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Save className={`w-4 h-4 ${saving ? "animate-spin" : ""}`} />
            <span>{saving ? "Đang lưu..." : "Lưu CV"}</span>
          </button>
        </div>
      </header>

      {/* Save Success Alert Banner */}
      {saveSuccessMsg && (
        <div className="bg-emerald-600 text-white text-xs font-semibold py-2 px-6 text-center flex items-center justify-center gap-2 shadow-md no-print animate-in fade-in">
          <CheckCircle className="w-4 h-4" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* 2. MAIN WORKSPACE CONTAINER */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Vertical Icon Bar (TopCV exact items) */}
        <aside className="w-16 bg-white border-r border-slate-200 flex flex-col items-center py-4 space-y-4 shrink-0 z-30 no-print">
          <button
            onClick={() => setActiveSidebarTab(activeSidebarTab === "design" ? null : "design")}
            className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center text-[10px] font-semibold transition-all cursor-pointer ${
              activeSidebarTab === "design"
                ? "bg-emerald-50 text-emerald-600 shadow-2xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
            title="Thiết kế & Font"
          >
            <Palette className="w-5 h-5 mb-0.5" />
            <span>Thiết kế</span>
          </button>

          <button
            onClick={() => setActiveSidebarTab(activeSidebarTab === "add_section" ? null : "add_section")}
            className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center text-[10px] font-semibold transition-all cursor-pointer ${
              activeSidebarTab === "add_section"
                ? "bg-emerald-50 text-emerald-600 shadow-2xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
            title="Thêm mục"
          >
            <Plus className="w-5 h-5 mb-0.5" />
            <span>Thêm mục</span>
          </button>

          <button
            onClick={() => setActiveSidebarTab(activeSidebarTab === "layout" ? null : "layout")}
            className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center text-[10px] font-semibold transition-all cursor-pointer ${
              activeSidebarTab === "layout"
                ? "bg-emerald-50 text-emerald-600 shadow-2xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
            title="Bố cục"
          >
            <Layout className="w-5 h-5 mb-0.5" />
            <span>Bố cục</span>
          </button>

          <button
            onClick={() => setActiveSidebarTab(activeSidebarTab === "templates" ? null : "templates")}
            className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center text-[10px] font-semibold transition-all cursor-pointer ${
              activeSidebarTab === "templates"
                ? "bg-emerald-50 text-emerald-600 shadow-2xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
            title="Đổi mẫu CV"
          >
            <Layers className="w-5 h-5 mb-0.5" />
            <span>Đổi mẫu</span>
          </button>

          <button
            onClick={() => setActiveSidebarTab(activeSidebarTab === "tips" ? null : "tips")}
            className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center text-[10px] font-semibold transition-all cursor-pointer ${
              activeSidebarTab === "tips"
                ? "bg-emerald-50 text-emerald-600 shadow-2xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
            title="Gợi ý viết CV"
          >
            <HelpCircle className="w-5 h-5 mb-0.5" />
            <span>Gợi ý</span>
          </button>
        </aside>

        {/* Left Settings Flyout Panel (Image 2 exact panel) */}
        {activeSidebarTab && (
          <aside className="w-80 bg-white border-r border-slate-200 p-5 overflow-y-auto shrink-0 z-20 shadow-lg animate-in slide-in-from-left duration-200 flex flex-col justify-between no-print">
            <div>
              {/* Tab: THIẾT KẾ & FONT */}
              {activeSidebarTab === "design" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="font-extrabold text-sm text-slate-900 uppercase tracking-wider">
                      Thiết kế & Font
                    </h3>
                    <button
                      onClick={() => setActiveSidebarTab(null)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 1. Ngôn ngữ CV */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                      Ngôn ngữ CV
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["vi", "en", "ja", "zh"] as const).map((lang) => (
                        <button
                          key={lang}
                          onClick={() => handleLanguageChange(lang)}
                          className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                            present.language === lang
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                          }`}
                        >
                          {present.language === lang && <Check className="w-3.5 h-3.5" />}
                          <span>{TRANSLATIONS[lang].name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2. Font chữ */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                      Font chữ
                    </label>
                    <select
                      value={present.fontFamily}
                      onChange={(e) => updatePresent({ fontFamily: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-hidden focus:border-emerald-500 bg-white cursor-pointer"
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 3. Cỡ chữ (TopCV 3-step Stepper + Buttons) */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-slate-600 uppercase">
                      <span>Cỡ chữ</span>
                      <span className="text-emerald-600 capitalize">
                        {present.fontSizeScale === "small"
                          ? "Nhỏ (12px)"
                          : present.fontSizeScale === "large"
                          ? "Siêu lớn (15.5px)"
                          : "Trung bình (13.5px)"}
                      </span>
                    </div>

                    {/* Step Slider */}
                    <input
                      type="range"
                      min="1"
                      max="3"
                      step="1"
                      value={present.fontSizeScale === "small" ? 1 : present.fontSizeScale === "large" ? 3 : 2}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        updatePresent({
                          fontSizeScale: val === 1 ? "small" : val === 3 ? "large" : "medium"
                        });
                      }}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />

                    {/* 3 Button Selector */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <button
                        onClick={() => updatePresent({ fontSizeScale: "small" })}
                        className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                          present.fontSizeScale === "small"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        Nhỏ
                      </button>
                      <button
                        onClick={() => updatePresent({ fontSizeScale: "medium" })}
                        className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                          present.fontSizeScale === "medium"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        Trung bình
                      </button>
                      <button
                        onClick={() => updatePresent({ fontSizeScale: "large" })}
                        className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                          present.fontSizeScale === "large"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        Siêu lớn
                      </button>
                    </div>
                  </div>

                  {/* 4. Khoảng cách dòng slider */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-slate-600 uppercase">
                      <span>Khoảng cách dòng</span>
                      <span className="text-emerald-600 font-bold">{present.lineHeight.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min="1.0"
                      max="2.0"
                      step="0.1"
                      value={present.lineHeight}
                      onChange={(e) => updatePresent({ lineHeight: parseFloat(e.target.value) })}
                      className="w-full accent-emerald-600 cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>1.0 (Dày đặc)</span>
                      <span>1.4 (Chuẩn)</span>
                      <span>2.0 (Thoáng)</span>
                    </div>
                  </div>

                  {/* 5. Màu chủ đề */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                      Màu chủ đề
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      {["#000000", "#1e293b", "#00b14f", "#2563eb", "#e11d48", "#0f766e", "#9333ea"].map((hex) => (
                        <button
                          key={hex}
                          onClick={() => updatePresent({ themeColor: hex })}
                          className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                            present.themeColor.toLowerCase() === hex.toLowerCase()
                              ? "scale-125 ring-2 ring-offset-2 ring-emerald-500 shadow-sm"
                              : "hover:scale-110"
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="color"
                        value={present.themeColor}
                        onChange={(e) => updatePresent({ themeColor: e.target.value })}
                        className="w-8 h-8 rounded-lg cursor-pointer border-0"
                      />
                      <input
                        type="text"
                        value={present.themeColor}
                        onChange={(e) => updatePresent({ themeColor: e.target.value })}
                        className="p-1.5 rounded-lg border border-slate-200 text-xs font-mono w-24 text-center uppercase"
                      />
                    </div>
                  </div>

                  {/* 6. Hình nền CV */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                      Hình nền CV
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => updatePresent({ bgStyle: "clean" })}
                        className={`h-12 rounded-xl border flex items-center justify-center text-[10px] font-bold cursor-pointer transition-all ${
                          present.bgStyle === "clean"
                            ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        Trắng sạch
                      </button>
                      <button
                        onClick={() => updatePresent({ bgStyle: "subtle" })}
                        className={`h-12 rounded-xl border flex items-center justify-center text-[10px] font-bold cursor-pointer transition-all ${
                          present.bgStyle === "subtle"
                            ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        Vân nhẹ
                      </button>
                      <button
                        onClick={() => updatePresent({ bgStyle: "grid" })}
                        className={`h-12 rounded-xl border flex items-center justify-center text-[10px] font-bold cursor-pointer transition-all ${
                          present.bgStyle === "grid"
                            ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20"
                            : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        Grid kẻ
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab: THÊM MỤC */}
              {activeSidebarTab === "add_section" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="font-extrabold text-sm text-slate-900 uppercase tracking-wider">
                      Bật / Tắt Các Mục
                    </h3>
                    <button onClick={() => setActiveSidebarTab(null)} className="p-1 rounded-lg text-slate-400">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {[
                      { key: "objective", label: t.objectiveTitle },
                      { key: "education", label: t.educationTitle },
                      { key: "experience", label: t.experienceTitle },
                      { key: "activities", label: t.activitiesTitle },
                      { key: "certificates", label: t.certificatesTitle }
                    ].map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200"
                      >
                        <span className="text-xs font-bold text-slate-800">{item.label}</span>
                        <input
                          type="checkbox"
                          checked={present.visibleSections[item.key] ?? true}
                          onChange={(e) =>
                            updatePresent({
                              visibleSections: {
                                ...present.visibleSections,
                                [item.key]: e.target.checked
                              }
                            })
                          }
                          className="w-4 h-4 accent-emerald-600 cursor-pointer"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab: BỐ CỤC */}
              {activeSidebarTab === "layout" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="font-extrabold text-sm text-slate-900 uppercase tracking-wider">
                      Bố Cục Trang CV
                    </h3>
                    <button onClick={() => setActiveSidebarTab(null)} className="p-1 rounded-lg text-slate-400">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-3">
                    <button
                      onClick={() => updatePresent({ template: "MODERN_TWO_COL_IT" })}
                      className={`w-full p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        present.template === "MODERN_TWO_COL_IT"
                          ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-bold text-xs text-slate-900">Bố cục TopCV Chuẩn (2 Cột)</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Cột trái hiển thị thông tin & kỹ năng, cột phải kinh nghiệm
                      </div>
                    </button>
                    <button
                      onClick={() => updatePresent({ template: "HARVARD_CLASSIC" })}
                      className={`w-full p-3 rounded-xl border text-left cursor-pointer transition-all ${
                        present.template === "HARVARD_CLASSIC"
                          ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-bold text-xs text-slate-900">Bố cục Đơn Cột (Harvard ATS)</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Tối ưu 100% cho mọi máy quét bóc tách văn bản AI
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Tab: ĐỔI MẪU CV (10 Templates) */}
              {activeSidebarTab === "templates" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="font-extrabold text-sm text-slate-900 uppercase tracking-wider">
                      Đổi Mẫu CV (10 Mẫu)
                    </h3>
                    <button onClick={() => setActiveSidebarTab(null)} className="p-1 rounded-lg text-slate-400">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2.5 max-h-[calc(100vh-220px)] overflow-y-auto pr-1">
                    {TEMPLATE_PRESETS.map((tpl) => (
                      <div
                        key={tpl.code}
                        onClick={() => {
                          updatePresent({
                            template: tpl.code,
                            themeColor: tpl.color
                          });
                          setActiveSidebarTab(null);
                        }}
                        className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                          present.template === tpl.code
                            ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-500/20"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold text-emerald-700 uppercase">{tpl.category}</span>
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: tpl.color }} />
                        </div>
                        <h4 className="font-bold text-xs text-slate-900">{tpl.name}</h4>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab: GỢI Ý VIẾT CV */}
              {activeSidebarTab === "tips" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="font-extrabold text-sm text-slate-900 uppercase tracking-wider">
                      Gợi Ý Viết CV Chuẩn ATS
                    </h3>
                    <button onClick={() => setActiveSidebarTab(null)} className="p-1 rounded-lg text-slate-400">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-xs text-slate-600 space-y-3 leading-relaxed">
                    <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-900">
                      <strong>Công thức STAR:</strong> Bối cảnh $\rightarrow$ Nhiệm vụ $\rightarrow$ Hành động $\rightarrow$ Kết quả. Gắn số liệu đo lường cụ thể để tăng 80% sức thuyết phục.
                    </div>
                    <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl text-blue-900">
                      <strong>Từ khóa kỹ thuật:</strong> Đảm bảo các kỹ năng lập trình hoặc nghiệp vụ khớp chính xác với bản mô tả công việc (JD).
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* 3. CENTER LIVE A4 CANVAS WORKSPACE */}
        <main className="flex-1 overflow-y-auto bg-slate-200/70 p-6 flex flex-col items-center justify-start relative">
          {/* Top Green Hint Banner (Exact as Image 2) */}
          {showHintBanner && (
            <div className="w-full max-w-[780px] mb-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs px-4 py-2.5 rounded-xl flex items-center justify-between shadow-2xs no-print">
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Gợi ý: Bấm trực tiếp vào các ô chữ có nét đứt đỏ để chỉnh sửa nhanh nội dung!</span>
              </span>
              <button
                onClick={() => setShowHintBanner(false)}
                className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Simulated Real A4 Paper Sheet (Image 2 TopCV Layout) */}
          <div
            id="cv-paper-canvas"
            className={`cv-paper-container w-full max-w-[780px] min-h-[1100px] rounded-lg shadow-2xl p-8 sm:p-12 text-slate-800 transition-all duration-200 relative mb-20 ${
              present.bgStyle === "clean"
                ? "bg-white"
                : present.bgStyle === "subtle"
                ? "bg-gradient-to-b from-white to-slate-50"
                : "bg-white bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px]"
            }`}
            style={{
              fontFamily: activeFont.fontFace,
              lineHeight: present.lineHeight,
              fontSize:
                present.fontSizeScale === "small"
                  ? "12px"
                  : present.fontSizeScale === "large"
                  ? "15.5px"
                  : "13.5px",
              transform: `scale(${zoomLevel / 100})`,
              transformOrigin: "top center"
            }}
          >
            {/* Hidden Avatar file input */}
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarChange}
              className="hidden"
            />

            {/* Profile Header Block */}
            <div
              className="grid grid-cols-12 gap-6 pb-6 border-b-2"
              style={{
                borderColor: present.themeColor,
                marginBottom: `${sectionGapPx}px`
              }}
            >
              {/* Avatar Box (Click to upload) */}
              <div className="col-span-3 flex flex-col items-center">
                <div
                  onClick={() => avatarInputRef.current?.click()}
                  className="w-28 h-36 bg-slate-100 rounded-lg border-2 border-dashed border-slate-300 hover:border-emerald-500 flex flex-col items-center justify-center cursor-pointer overflow-hidden group relative transition-colors shadow-2xs"
                >
                  {present.avatarUrl ? (
                    <img src={present.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <div className="flex flex-col items-center text-slate-400 group-hover:text-emerald-600">
                      <User className="w-12 h-12 stroke-[1.5]" />
                      <span className="text-[10px] mt-1 font-semibold">{t.uploadPhoto}</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                    <Camera className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Name & Contact Info in red dashed outline boxes (Image 2 exact style) */}
              <div className="col-span-9 space-y-2">
                {/* Full Name */}
                <input
                  type="text"
                  value={present.personalInfo.fullName}
                  onChange={(e) =>
                    updateTextField((prev) => ({
                      ...prev,
                      personalInfo: { ...prev.personalInfo, fullName: e.target.value }
                    }))
                  }
                  className="w-full font-black text-2xl tracking-tight uppercase border-b border-transparent hover:border-dashed hover:border-rose-400 focus:border-rose-500 focus:outline-hidden bg-transparent"
                  style={{ color: present.themeColor, fontFamily: "inherit" }}
                  placeholder="HỌ VÀ TÊN ỨNG VIÊN"
                />

                {/* Job Title */}
                <input
                  type="text"
                  value={present.personalInfo.jobTitle}
                  onChange={(e) =>
                    updateTextField((prev) => ({
                      ...prev,
                      personalInfo: { ...prev.personalInfo, jobTitle: e.target.value }
                    }))
                  }
                  className="w-full font-bold text-sm text-slate-600 border border-transparent hover:border-dashed hover:border-rose-400 focus:border-rose-500 focus:outline-hidden bg-transparent px-1 rounded-sm"
                  style={{ fontFamily: "inherit" }}
                  placeholder="Vị trí ứng tuyển"
                />

                {/* Contact Fields with TopCV Icons (TopCV Exact) */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-600 pt-1">
                  {/* Date of Birth */}
                  <div className="flex items-center gap-1.5 border border-transparent hover:border-dashed hover:border-rose-400 px-1 rounded-sm">
                    <Calendar className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="font-semibold text-slate-400 shrink-0">{t.dobLabel}:</span>
                    <input
                      type="text"
                      value={present.personalInfo.dob}
                      onChange={(e) =>
                        updateTextField((prev) => ({
                          ...prev,
                          personalInfo: { ...prev.personalInfo, dob: e.target.value }
                        }))
                      }
                      className="bg-transparent focus:outline-hidden w-full font-medium"
                      style={{ fontFamily: "inherit" }}
                    />
                  </div>

                  {/* Gender */}
                  <div className="flex items-center gap-1.5 border border-transparent hover:border-dashed hover:border-rose-400 px-1 rounded-sm">
                    <User className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="font-semibold text-slate-400 shrink-0">{t.genderLabel}:</span>
                    <input
                      type="text"
                      value={present.personalInfo.gender}
                      onChange={(e) =>
                        updateTextField((prev) => ({
                          ...prev,
                          personalInfo: { ...prev.personalInfo, gender: e.target.value }
                        }))
                      }
                      className="bg-transparent focus:outline-hidden w-full font-medium"
                      style={{ fontFamily: "inherit" }}
                    />
                  </div>

                  {/* Phone */}
                  <div className="flex items-center gap-1.5 border border-transparent hover:border-dashed hover:border-rose-400 px-1 rounded-sm">
                    <Phone className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="font-semibold text-slate-400 shrink-0">{t.phoneLabel}:</span>
                    <input
                      type="text"
                      value={present.personalInfo.phone}
                      onChange={(e) =>
                        updateTextField((prev) => ({
                          ...prev,
                          personalInfo: { ...prev.personalInfo, phone: e.target.value }
                        }))
                      }
                      className="bg-transparent focus:outline-hidden w-full font-medium"
                      style={{ fontFamily: "inherit" }}
                    />
                  </div>

                  {/* Email */}
                  <div className="flex items-center gap-1.5 border border-transparent hover:border-dashed hover:border-rose-400 px-1 rounded-sm">
                    <Mail className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="font-semibold text-slate-400 shrink-0">{t.emailLabel}:</span>
                    <input
                      type="text"
                      value={present.personalInfo.email}
                      onChange={(e) =>
                        updateTextField((prev) => ({
                          ...prev,
                          personalInfo: { ...prev.personalInfo, email: e.target.value }
                        }))
                      }
                      className="bg-transparent focus:outline-hidden w-full font-medium"
                      style={{ fontFamily: "inherit" }}
                    />
                  </div>

                  {/* Website */}
                  <div className="flex items-center gap-1.5 border border-transparent hover:border-dashed hover:border-rose-400 px-1 rounded-sm">
                    <Globe className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="font-semibold text-slate-400 shrink-0">{t.websiteLabel}:</span>
                    <input
                      type="text"
                      value={present.personalInfo.website}
                      onChange={(e) =>
                        updateTextField((prev) => ({
                          ...prev,
                          personalInfo: { ...prev.personalInfo, website: e.target.value }
                        }))
                      }
                      className="bg-transparent focus:outline-hidden w-full font-medium"
                      style={{ fontFamily: "inherit" }}
                    />
                  </div>

                  {/* Address */}
                  <div className="flex items-center gap-1.5 border border-transparent hover:border-dashed hover:border-rose-400 px-1 rounded-sm">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="font-semibold text-slate-400 shrink-0">{t.addressLabel}:</span>
                    <input
                      type="text"
                      value={present.personalInfo.address}
                      onChange={(e) =>
                        updateTextField((prev) => ({
                          ...prev,
                          personalInfo: { ...prev.personalInfo, address: e.target.value }
                        }))
                      }
                      className="bg-transparent focus:outline-hidden w-full font-medium"
                      style={{ fontFamily: "inherit" }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* SECTIONS BODY (Reorderable according to sectionOrder) */}
            <div style={{ display: "flex", flexDirection: "column", gap: `${sectionGapPx}px` }}>
              {present.sectionOrder.map((sectionKey) => {
                if (!present.visibleSections[sectionKey]) return null;

                // 1. MỤC TIÊU NGHỀ NGHIỆP
                if (sectionKey === "objective") {
                  return (
                    <div
                      key="objective"
                      className="group relative border border-transparent hover:border-dashed hover:border-slate-300 p-2 rounded-xl transition-all"
                    >
                      <div
                        className="flex items-center justify-between border-b pb-1 mb-2"
                        style={{ borderColor: present.themeColor }}
                      >
                        <h3
                          className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5"
                          style={{ color: present.themeColor, fontFamily: "inherit" }}
                        >
                          <Target className="w-3.5 h-3.5" />
                          <span>{t.objectiveTitle}</span>
                        </h3>

                        {/* Mini hover toolbar (Image 2) */}
                        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 bg-slate-900 text-white rounded-md px-1.5 py-0.5 text-[10px] transition-opacity no-print">
                          <button
                            onClick={() => moveSection("objective", "up")}
                            className="hover:text-emerald-400 p-0.5 cursor-pointer"
                            title="Di chuyển lên"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => moveSection("objective", "down")}
                            className="hover:text-emerald-400 p-0.5 cursor-pointer"
                            title="Di chuyển xuống"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() =>
                              updatePresent({
                                visibleSections: { ...present.visibleSections, objective: false }
                              })
                            }
                            className="hover:text-rose-400 p-0.5 cursor-pointer"
                            title="Xóa mục"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <AutoResizeTextarea
                        value={present.objective}
                        onChange={(e) =>
                          updateTextField((prev) => ({ ...prev, objective: e.target.value }))
                        }
                        rows={1}
                        className="w-full bg-transparent border-0 focus:outline-hidden resize-none leading-relaxed text-slate-700"
                        style={{ fontFamily: "inherit", lineHeight: present.lineHeight }}
                        placeholder="Mục tiêu nghề nghiệp..."
                      />
                    </div>
                  );
                }

                // 2. HỌC VẤN
                if (sectionKey === "education") {
                  return (
                    <div
                      key="education"
                      className="group relative border border-transparent hover:border-dashed hover:border-slate-300 p-2 rounded-xl transition-all"
                    >
                      <div
                        className="flex items-center justify-between border-b pb-1 mb-2"
                        style={{ borderColor: present.themeColor }}
                      >
                        <h3
                          className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5"
                          style={{ color: present.themeColor, fontFamily: "inherit" }}
                        >
                          <GraduationCap className="w-3.5 h-3.5" />
                          <span>{t.educationTitle}</span>
                        </h3>

                        {/* Mini hover toolbar */}
                        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 bg-slate-900 text-white rounded-md px-1.5 py-0.5 text-[10px] transition-opacity no-print">
                          <button
                            onClick={addEducation}
                            className="hover:text-emerald-400 flex items-center gap-0.5 p-0.5 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> {t.addItem}
                          </button>
                          <span className="text-slate-600">|</span>
                          <button
                            onClick={() => moveSection("education", "up")}
                            className="hover:text-emerald-400 p-0.5 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => moveSection("education", "down")}
                            className="hover:text-emerald-400 p-0.5 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() =>
                              updatePresent({
                                visibleSections: { ...present.visibleSections, education: false }
                              })
                            }
                            className="hover:text-rose-400 p-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: `${itemGapPx}px` }}>
                        {present.educationList.map((edu, idx) => (
                          <div key={edu.id} className="relative group/item space-y-1">
                            <div className="flex justify-between items-baseline">
                              <input
                                type="text"
                                value={edu.school}
                                onChange={(e) =>
                                  updateTextField((prev) => {
                                    const updated = [...prev.educationList];
                                    updated[idx].school = e.target.value;
                                    return { ...prev, educationList: updated };
                                  })
                                }
                                className="font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-dashed hover:border-rose-400 focus:outline-hidden w-2/3"
                                style={{ fontFamily: "inherit" }}
                                placeholder="Tên trường học"
                              />
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={edu.period}
                                  onChange={(e) =>
                                    updateTextField((prev) => {
                                      const updated = [...prev.educationList];
                                      updated[idx].period = e.target.value;
                                      return { ...prev, educationList: updated };
                                    })
                                  }
                                  className="text-right text-xs text-slate-500 bg-transparent border-b border-transparent hover:border-dashed hover:border-rose-400 focus:outline-hidden w-32"
                                  style={{ fontFamily: "inherit" }}
                                  placeholder="Thời gian"
                                />
                                <button
                                  onClick={() => removeEducation(edu.id)}
                                  className="opacity-0 group-hover/item:opacity-100 text-slate-400 hover:text-rose-600 no-print cursor-pointer"
                                  title="Xóa dòng này"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <input
                              type="text"
                              value={edu.degree}
                              onChange={(e) =>
                                updateTextField((prev) => {
                                  const updated = [...prev.educationList];
                                  updated[idx].degree = e.target.value;
                                  return { ...prev, educationList: updated };
                                })
                              }
                              className="font-semibold text-slate-700 bg-transparent border-b border-transparent hover:border-dashed hover:border-rose-400 focus:outline-hidden w-full text-xs"
                              style={{ fontFamily: "inherit" }}
                              placeholder="Ngành học / Bằng cấp"
                            />

                            <AutoResizeTextarea
                              value={edu.description}
                              onChange={(e) =>
                                updateTextField((prev) => {
                                  const updated = [...prev.educationList];
                                  updated[idx].description = e.target.value;
                                  return { ...prev, educationList: updated };
                                })
                              }
                              rows={1}
                              className="w-full bg-transparent border-0 focus:outline-hidden text-xs text-slate-600 resize-none leading-relaxed"
                              style={{ fontFamily: "inherit", lineHeight: present.lineHeight }}
                              placeholder="Mô tả quá trình học tập hoặc thành tích..."
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                // 3. KINH NGHIỆM LÀM VIỆC
                if (sectionKey === "experience") {
                  return (
                    <div
                      key="experience"
                      className="group relative border border-transparent hover:border-dashed hover:border-slate-300 p-2 rounded-xl transition-all"
                    >
                      <div
                        className="flex items-center justify-between border-b pb-1 mb-2"
                        style={{ borderColor: present.themeColor }}
                      >
                        <h3
                          className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5"
                          style={{ color: present.themeColor, fontFamily: "inherit" }}
                        >
                          <Briefcase className="w-3.5 h-3.5" />
                          <span>{t.experienceTitle}</span>
                        </h3>

                        {/* Mini hover toolbar */}
                        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 bg-slate-900 text-white rounded-md px-1.5 py-0.5 text-[10px] transition-opacity no-print">
                          <button
                            onClick={addExperience}
                            className="hover:text-emerald-400 flex items-center gap-0.5 p-0.5 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> {t.addItem}
                          </button>
                          <span className="text-slate-600">|</span>
                          <button
                            onClick={() => moveSection("experience", "up")}
                            className="hover:text-emerald-400 p-0.5 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => moveSection("experience", "down")}
                            className="hover:text-emerald-400 p-0.5 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() =>
                              updatePresent({
                                visibleSections: { ...present.visibleSections, experience: false }
                              })
                            }
                            className="hover:text-rose-400 p-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: `${itemGapPx}px` }}>
                        {present.experienceList.map((exp, idx) => (
                          <div key={exp.id} className="relative group/item space-y-1">
                            <div className="flex justify-between items-baseline">
                              <input
                                type="text"
                                value={exp.company}
                                onChange={(e) =>
                                  updateTextField((prev) => {
                                    const updated = [...prev.experienceList];
                                    updated[idx].company = e.target.value;
                                    return { ...prev, experienceList: updated };
                                  })
                                }
                                className="font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-dashed hover:border-rose-400 focus:outline-hidden w-2/3"
                                style={{ fontFamily: "inherit" }}
                                placeholder="Tên công ty"
                              />
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={exp.period}
                                  onChange={(e) =>
                                    updateTextField((prev) => {
                                      const updated = [...prev.experienceList];
                                      updated[idx].period = e.target.value;
                                      return { ...prev, experienceList: updated };
                                    })
                                  }
                                  className="text-right text-xs text-slate-500 bg-transparent border-b border-transparent hover:border-dashed hover:border-rose-400 focus:outline-hidden w-32"
                                  style={{ fontFamily: "inherit" }}
                                  placeholder="Thời gian"
                                />
                                <button
                                  onClick={() => removeExperience(exp.id)}
                                  className="opacity-0 group-hover/item:opacity-100 text-slate-400 hover:text-rose-600 no-print cursor-pointer"
                                  title="Xóa kinh nghiệm này"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <input
                              type="text"
                              value={exp.role}
                              onChange={(e) =>
                                updateTextField((prev) => {
                                  const updated = [...prev.experienceList];
                                  updated[idx].role = e.target.value;
                                  return { ...prev, experienceList: updated };
                                })
                              }
                              className="font-semibold text-emerald-800 bg-transparent border-b border-transparent hover:border-dashed hover:border-rose-400 focus:outline-hidden w-full text-xs"
                              style={{ fontFamily: "inherit" }}
                              placeholder="Vị trí công việc"
                            />

                            <AutoResizeTextarea
                              value={exp.description}
                              onChange={(e) =>
                                updateTextField((prev) => {
                                  const updated = [...prev.experienceList];
                                  updated[idx].description = e.target.value;
                                  return { ...prev, experienceList: updated };
                                })
                              }
                              rows={1}
                              className="w-full bg-transparent border-0 focus:outline-hidden text-xs text-slate-600 resize-none leading-relaxed"
                              style={{ fontFamily: "inherit", lineHeight: present.lineHeight }}
                              placeholder="Mô tả công việc và các thành tích nổi bật..."
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                // 4. HOẠT ĐỘNG
                if (sectionKey === "activities") {
                  return (
                    <div
                      key="activities"
                      className="group relative border border-transparent hover:border-dashed hover:border-slate-300 p-2 rounded-xl transition-all"
                    >
                      <div
                        className="flex items-center justify-between border-b pb-1 mb-2"
                        style={{ borderColor: present.themeColor }}
                      >
                        <h3
                          className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5"
                          style={{ color: present.themeColor, fontFamily: "inherit" }}
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>{t.activitiesTitle}</span>
                        </h3>

                        {/* Mini hover toolbar */}
                        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 bg-slate-900 text-white rounded-md px-1.5 py-0.5 text-[10px] transition-opacity no-print">
                          <button
                            onClick={addActivity}
                            className="hover:text-emerald-400 flex items-center gap-0.5 p-0.5 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> {t.addItem}
                          </button>
                          <span className="text-slate-600">|</span>
                          <button
                            onClick={() => moveSection("activities", "up")}
                            className="hover:text-emerald-400 p-0.5 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => moveSection("activities", "down")}
                            className="hover:text-emerald-400 p-0.5 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() =>
                              updatePresent({
                                visibleSections: { ...present.visibleSections, activities: false }
                              })
                            }
                            className="hover:text-rose-400 p-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div style={{ display: "flex", flexDirection: "column", gap: `${itemGapPx}px` }}>
                        {present.activitiesList.map((act, idx) => (
                          <div key={act.id} className="relative group/item space-y-1">
                            <div className="flex justify-between items-baseline">
                              <input
                                type="text"
                                value={act.organization}
                                onChange={(e) =>
                                  updateTextField((prev) => {
                                    const updated = [...prev.activitiesList];
                                    updated[idx].organization = e.target.value;
                                    return { ...prev, activitiesList: updated };
                                  })
                                }
                                className="font-bold text-slate-900 bg-transparent border-b border-transparent hover:border-dashed hover:border-rose-400 focus:outline-hidden w-2/3"
                                style={{ fontFamily: "inherit" }}
                                placeholder="Tên tổ chức / CLB"
                              />
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={act.period}
                                  onChange={(e) =>
                                    updateTextField((prev) => {
                                      const updated = [...prev.activitiesList];
                                      updated[idx].period = e.target.value;
                                      return { ...prev, activitiesList: updated };
                                    })
                                  }
                                  className="text-right text-xs text-slate-500 bg-transparent border-b border-transparent hover:border-dashed hover:border-rose-400 focus:outline-hidden w-32"
                                  style={{ fontFamily: "inherit" }}
                                  placeholder="Thời gian"
                                />
                                <button
                                  onClick={() => removeActivity(act.id)}
                                  className="opacity-0 group-hover/item:opacity-100 text-slate-400 hover:text-rose-600 no-print cursor-pointer"
                                  title="Xóa hoạt động này"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <AutoResizeTextarea
                              value={act.description}
                              onChange={(e) =>
                                updateTextField((prev) => {
                                  const updated = [...prev.activitiesList];
                                  updated[idx].description = e.target.value;
                                  return { ...prev, activitiesList: updated };
                                })
                              }
                              rows={1}
                              className="w-full bg-transparent border-0 focus:outline-hidden text-xs text-slate-600 resize-none leading-relaxed"
                              style={{ fontFamily: "inherit", lineHeight: present.lineHeight }}
                              placeholder="Mô tả vai trò và hoạt động..."
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                // 5. CHỨNG CHỈ
                if (sectionKey === "certificates") {
                  return (
                    <div
                      key="certificates"
                      className="group relative border border-transparent hover:border-dashed hover:border-slate-300 p-2 rounded-xl transition-all"
                    >
                      <div
                        className="flex items-center justify-between border-b pb-1 mb-2"
                        style={{ borderColor: present.themeColor }}
                      >
                        <h3
                          className="font-bold text-xs uppercase tracking-wider flex items-center gap-1.5"
                          style={{ color: present.themeColor, fontFamily: "inherit" }}
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>{t.certificatesTitle}</span>
                        </h3>

                        {/* Mini hover toolbar */}
                        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 bg-slate-900 text-white rounded-md px-1.5 py-0.5 text-[10px] transition-opacity no-print">
                          <button
                            onClick={addCertificate}
                            className="hover:text-emerald-400 flex items-center gap-0.5 p-0.5 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" /> {t.addItem}
                          </button>
                          <span className="text-slate-600">|</span>
                          <button
                            onClick={() => moveSection("certificates", "up")}
                            className="hover:text-emerald-400 p-0.5 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => moveSection("certificates", "down")}
                            className="hover:text-emerald-400 p-0.5 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() =>
                              updatePresent({
                                visibleSections: { ...present.visibleSections, certificates: false }
                              })
                            }
                            className="hover:text-rose-400 p-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {present.certificatesList.map((cert, idx) => (
                          <div key={cert.id} className="flex items-center gap-3 group/item">
                            <input
                              type="text"
                              value={cert.time}
                              onChange={(e) =>
                                updateTextField((prev) => {
                                  const updated = [...prev.certificatesList];
                                  updated[idx].time = e.target.value;
                                  return { ...prev, certificatesList: updated };
                                })
                              }
                              className="font-semibold text-slate-500 w-16 bg-transparent border-b border-transparent hover:border-dashed hover:border-rose-400 focus:outline-hidden text-xs"
                              style={{ fontFamily: "inherit" }}
                              placeholder="Năm"
                            />
                            <span className="text-slate-300">•</span>
                            <input
                              type="text"
                              value={cert.name}
                              onChange={(e) =>
                                updateTextField((prev) => {
                                  const updated = [...prev.certificatesList];
                                  updated[idx].name = e.target.value;
                                  return { ...prev, certificatesList: updated };
                                })
                              }
                              className="font-medium text-slate-800 flex-1 bg-transparent border-b border-transparent hover:border-dashed hover:border-rose-400 focus:outline-hidden text-xs"
                              style={{ fontFamily: "inherit" }}
                              placeholder="Tên chứng chỉ"
                            />
                            <button
                              onClick={() => removeCertificate(cert.id)}
                              className="opacity-0 group-hover/item:opacity-100 text-slate-400 hover:text-rose-600 no-print cursor-pointer"
                              title="Xóa chứng chỉ"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                return null;
              })}
            </div>
          </div>

          {/* Bottom Right Zoom Widget */}
          <div className="fixed bottom-6 right-8 bg-white rounded-2xl shadow-xl border border-slate-200 px-3 py-1.5 flex items-center gap-2 text-xs font-bold text-slate-700 z-30 no-print">
            <button
              onClick={() => setZoomLevel(Math.max(70, zoomLevel - 10))}
              className="p-1 hover:text-emerald-600 cursor-pointer"
              title="Thu nhỏ (-)"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span
              onClick={() => setZoomLevel(100)}
              className="w-12 text-center cursor-pointer hover:text-emerald-600"
              title="Nhấn để về 100%"
            >
              {zoomLevel}%
            </span>
            <button
              onClick={() => setZoomLevel(Math.min(140, zoomLevel + 10))}
              className="p-1 hover:text-emerald-600 cursor-pointer"
              title="Phóng to (+)"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </main>
      </div>

      {/* 4. FULLSCREEN REALISTIC PREVIEW MODAL */}
      {previewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 no-print animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">{present.title} (Bản xem trước A4)</h3>
                  <p className="text-[11px] text-slate-500">Chuẩn hóa theo định dạng in ấn & máy quét ATS</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>In / Xuất PDF</span>
                </button>
                <button
                  onClick={() => setPreviewModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Body Preview Sheet */}
            <div className="flex-1 min-h-0 p-4 sm:p-8 overflow-y-auto bg-slate-200 flex justify-center items-start">
              <div
                className={`w-full max-w-[760px] min-h-[1050px] my-auto sm:my-4 rounded-lg shadow-2xl p-8 sm:p-12 text-slate-800 transition-all shrink-0 ${
                  present.bgStyle === "clean"
                    ? "bg-white"
                    : present.bgStyle === "subtle"
                    ? "bg-gradient-to-b from-white to-slate-50"
                    : "bg-white bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px]"
                }`}
                style={{
                  fontFamily: activeFont.fontFace,
                  lineHeight: present.lineHeight,
                  fontSize:
                    present.fontSizeScale === "small"
                      ? "12px"
                      : present.fontSizeScale === "large"
                      ? "15.5px"
                      : "13.5px"
                }}
              >
                {/* Header Profile */}
                <div
                  className="grid grid-cols-12 gap-6 pb-6 border-b-2"
                  style={{
                    borderColor: present.themeColor,
                    marginBottom: `${sectionGapPx}px`
                  }}
                >
                  <div className="col-span-3 flex flex-col items-center">
                    <div className="w-24 h-32 bg-slate-100 rounded-lg overflow-hidden border border-slate-200 flex items-center justify-center">
                      {present.avatarUrl ? (
                        <img src={present.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-10 h-10 text-slate-300" />
                      )}
                    </div>
                  </div>
                  <div className="col-span-9 space-y-1.5">
                    <h1
                      className="font-black text-2xl uppercase tracking-tight"
                      style={{ color: present.themeColor }}
                    >
                      {present.personalInfo.fullName}
                    </h1>
                    <p className="font-bold text-sm text-slate-700">{present.personalInfo.jobTitle}</p>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600 pt-1">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <strong className="text-slate-500">{t.dobLabel}:</strong> {present.personalInfo.dob}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <strong className="text-slate-500">{t.genderLabel}:</strong> {present.personalInfo.gender}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <strong className="text-slate-500">{t.phoneLabel}:</strong> {present.personalInfo.phone}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <strong className="text-slate-500">{t.emailLabel}:</strong> {present.personalInfo.email}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <strong className="text-slate-500">{t.websiteLabel}:</strong> {present.personalInfo.website}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <strong className="text-slate-500">{t.addressLabel}:</strong> {present.personalInfo.address}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Body Sections */}
                <div style={{ display: "flex", flexDirection: "column", gap: `${sectionGapPx}px` }}>
                  {present.sectionOrder.map((sectionKey) => {
                    if (!present.visibleSections[sectionKey]) return null;

                    if (sectionKey === "objective") {
                      return (
                        <div key="prev-obj">
                          <h4
                            className="font-bold text-xs uppercase tracking-wider border-b pb-1 mb-2 flex items-center gap-1.5"
                            style={{ borderColor: present.themeColor, color: present.themeColor }}
                          >
                            <Target className="w-3.5 h-3.5" />
                            <span>{t.objectiveTitle}</span>
                          </h4>
                          <p className="text-slate-700 leading-relaxed whitespace-pre-line">{present.objective}</p>
                        </div>
                      );
                    }

                    if (sectionKey === "education") {
                      return (
                        <div key="prev-edu">
                          <h4
                            className="font-bold text-xs uppercase tracking-wider border-b pb-1 mb-2 flex items-center gap-1.5"
                            style={{ borderColor: present.themeColor, color: present.themeColor }}
                          >
                            <GraduationCap className="w-3.5 h-3.5" />
                            <span>{t.educationTitle}</span>
                          </h4>
                          <div style={{ display: "flex", flexDirection: "column", gap: `${itemGapPx}px` }}>
                            {present.educationList.map((edu) => (
                              <div key={edu.id}>
                                <div className="flex justify-between font-bold text-slate-900">
                                  <span>{edu.school}</span>
                                  <span className="text-slate-500 font-normal">{edu.period}</span>
                                </div>
                                <div className="font-semibold text-slate-700 text-xs">{edu.degree}</div>
                                <p className="text-slate-600 text-xs mt-0.5 whitespace-pre-line">{edu.description}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    if (sectionKey === "experience") {
                      return (
                        <div key="prev-exp">
                          <h4
                            className="font-bold text-xs uppercase tracking-wider border-b pb-1 mb-2 flex items-center gap-1.5"
                            style={{ borderColor: present.themeColor, color: present.themeColor }}
                          >
                            <Briefcase className="w-3.5 h-3.5" />
                            <span>{t.experienceTitle}</span>
                          </h4>
                          <div style={{ display: "flex", flexDirection: "column", gap: `${itemGapPx}px` }}>
                            {present.experienceList.map((exp) => (
                              <div key={exp.id}>
                                <div className="flex justify-between font-bold text-slate-900">
                                  <span>{exp.company}</span>
                                  <span className="text-slate-500 font-normal">{exp.period}</span>
                                </div>
                                <div className="font-semibold text-emerald-800 text-xs">{exp.role}</div>
                                <p className="text-slate-600 text-xs mt-0.5 whitespace-pre-line">{exp.description}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    if (sectionKey === "activities") {
                      return (
                        <div key="prev-act">
                          <h4
                            className="font-bold text-xs uppercase tracking-wider border-b pb-1 mb-2 flex items-center gap-1.5"
                            style={{ borderColor: present.themeColor, color: present.themeColor }}
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>{t.activitiesTitle}</span>
                          </h4>
                          <div style={{ display: "flex", flexDirection: "column", gap: `${itemGapPx}px` }}>
                            {present.activitiesList.map((act) => (
                              <div key={act.id}>
                                <div className="flex justify-between font-bold text-slate-900">
                                  <span>{act.organization}</span>
                                  <span className="text-slate-500 font-normal">{act.period}</span>
                                </div>
                                <p className="text-slate-600 text-xs mt-0.5 whitespace-pre-line">{act.description}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    if (sectionKey === "certificates") {
                      return (
                        <div key="prev-cert">
                          <h4
                            className="font-bold text-xs uppercase tracking-wider border-b pb-1 mb-2 flex items-center gap-1.5"
                            style={{ borderColor: present.themeColor, color: present.themeColor }}
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>{t.certificatesTitle}</span>
                          </h4>
                          <div className="space-y-1.5 text-xs">
                            {present.certificatesList.map((cert) => (
                              <div key={cert.id} className="flex items-center gap-3">
                                <span className="font-semibold text-slate-500">{cert.time}</span>
                                <span>•</span>
                                <span className="font-medium text-slate-800">{cert.name}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }

                    return null;
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CVBuilderPage() {
  return (
    <RequireAuthGuard
      actionTitle="thiết kế và chỉnh sửa CV"
      description="Vui lòng đăng nhập tài khoản SmartHire để sử dụng trình chỉnh sửa CV và lưu bản thiết kế của bạn."
    >
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-slate-300">Đang tải trình tạo CV chuẩn TopCV...</span>
            </div>
          </div>
        }
      >
        <CVBuilderContent />
      </Suspense>
    </RequireAuthGuard>
  );
}
