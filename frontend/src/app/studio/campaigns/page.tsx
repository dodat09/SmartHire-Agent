"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import CustomSelect from "@/components/CustomSelect";
import HanoiLocationSelect from "@/components/HanoiLocationSelect";
import { fetchApi, getApiBaseUrl } from "@/lib/api";
import {
  Building2,
  Briefcase,
  Plus,
  Users,
  Sparkles,
  MapPin,
  Calendar,
  Eye,
  CheckCircle2,
  AlertCircle,
  Coins,
  ShieldCheck,
  Edit3,
  ExternalLink,
  ChevronRight,
  TrendingUp,
  Tag,
  DollarSign,
  Layers,
  X,
  Loader2,
  Clock,
  FileText,
  UserCheck,
  Mail,
  Phone,
  Info,
  Gift,
  GraduationCap,
  Award,
  LogIn,
  RefreshCw
} from "lucide-react";

interface JobItem {
  id: string;
  campaign_id?: string;
  campaign_name?: string;
  title: string;
  level: string;
  work_mode: string;
  district_hanoi: string;
  salary_min?: number;
  salary_max?: number;
  is_salary_negotiable?: boolean;
  min_experience_years: number;
  must_have_skills: string[];
  nice_to_have_skills: string[];
  description: string;
  requirements: string;
  benefits?: string;
  work_address_detail?: string;
  work_time?: string;
  target_hires?: number;
  education_level?: string;
  employment_type?: string;
  age_range?: string;
  deadline?: string;
  category?: string;
  status: string;
  created_at: string;
  applicants_count: number;
}

interface CampaignItem {
  id: string;
  name: string;
  target_hires: number;
  status: string;
  created_at: string;
  active_jobs_count: number;
  total_applicants_count: number;
}

interface RecruiterProfile {
  user_id: string;
  email: string;
  full_name: string;
  phone?: string;
  user_district_hanoi?: string;
  company_id: string;
  company_name: string;
  company_type?: string;
  size_range?: string;
  company_district_hanoi: string;
  address_detail?: string;
  tech_stack: string[];
  description?: string;
  logo_url?: string;
  tax_code?: string;
  is_verified: boolean;
  cv_unlock_credits: number;
}

const HANOI_DISTRICTS = [
  "Cầu Giấy",
  "Nam Từ Liêm",
  "Bắc Từ Liêm",
  "Ba Đình",
  "Đống Đa",
  "Hai Bà Trưng",
  "Thanh Xuân",
  "Hoàn Kiếm",
  "Tây Hồ",
  "Long Biên",
  "Hà Đông",
  "Hoàng Mai",
  "Hoà Lạc (Thạch Thất)",
];

const JOB_LEVELS = [
  { value: "INTERN", label: "Thực tập sinh (Intern)" },
  { value: "FRESHER", label: "Fresher" },
  { value: "JUNIOR", label: "Junior" },
  { value: "MIDDLE", label: "Middle" },
  { value: "SENIOR", label: "Senior" },
  { value: "LEAD", label: "Tech Lead / Manager" },
];

const WORK_MODE_OPTIONS = [
  { value: "ONSITE", label: "Làm việc tại văn phòng / Onsite" },
  { value: "HYBRID", label: "Hybrid (Linh hoạt)" },
  { value: "REMOTE", label: "Remote (Từ xa)" },
];

const JOB_CATEGORIES = [
  "IT - Phần mềm",
  "Trí tuệ nhân tạo (AI / Machine Learning)",
  "Lập trình viên Backend",
  "Lập trình viên Frontend",
  "Fullstack Developer",
  "Lập trình viên Mobile",
  "DevOps / Cloud Engineer",
  "Data Engineer / Phân tích dữ liệu",
  "QA / QC / Software Tester",
  "Quản trị hệ thống & Bảo mật",
  "Business Analyst / Product Owner (IT)",
  "Embedded / IoT / Automotive",
];

function formatIsoToVnDate(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || "").trim());
  if (!m) return isoDate;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const POPULAR_SKILLS = [
  "Python",
  "FastAPI",
  "React",
  "Next.js",
  "TypeScript",
  "Node.js",
  "PostgreSQL",
  "Docker",
  "Redis",
  "Kubernetes",
  "AWS",
  "Java",
  "Spring Boot",
  "Golang",
  "Vue.js",
  "Flutter",
  "AI / LLM",
  "Kafka",
  "Microservices",
  "DevOps"
];

function StudioDashboardContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const tabParam = searchParams.get("tab") || "jobs";
  const actionParam = searchParams.get("action");

  const [activeTab, setActiveTab] = useState<"jobs" | "campaigns" | "profile">(
    tabParam === "campaigns" ? "campaigns" : tabParam === "profile" ? "profile" : "jobs"
  );

  // States dữ liệu
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [profile, setProfile] = useState<RecruiterProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Modal states
  const [isCreateJobOpen, setIsCreateJobOpen] = useState(false);
  const [isCreateCampaignOpen, setIsCreateCampaignOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form Đăng tin tuyển dụng chuẩn TopCV đầy đủ
  const [jobForm, setJobForm] = useState({
    title: "",
    campaign_id: "",
    level: JOB_LEVELS[0].value, // Mặc định giá trị đầu tiên: "INTERN" (Thực tập sinh)
    work_mode: "ONSITE", // Mặc định giá trị ONSITE
    district_hanoi: HANOI_DISTRICTS[0], // Mặc định giá trị đầu tiên: "Cầu Giấy"
    is_salary_negotiable: false,
    salary_min: "" as string | number,
    salary_max: "" as string | number,
    min_experience_years: "" as string | number,
    target_hires: "" as string | number,
    education_level: "Đại Học trở lên", // Mặc định giá trị đầu tiên
    employment_type: "Toàn thời gian", // Mặc định giá trị đầu tiên
    age_range: "",
    deadline: "",
    category: JOB_CATEGORIES[0],
    work_address_detail: "",
    work_time: "",
    must_have_skills: [] as string[],
    nice_to_have_skills: [] as string[],
    description: "",
    requirements: "",
    benefits: "",
  });
  const [skillInput, setSkillInput] = useState("");

  const resetJobForm = () => {
    setJobForm({
      title: "",
      campaign_id: "",
      level: JOB_LEVELS[0].value,
      work_mode: "ONSITE",
      district_hanoi: HANOI_DISTRICTS[0],
      is_salary_negotiable: false,
      salary_min: "",
      salary_max: "",
      min_experience_years: "",
      target_hires: "",
      education_level: "Đại Học trở lên",
      employment_type: "Toàn thời gian",
      age_range: "",
      deadline: "",
      category: JOB_CATEGORIES[0],
      work_address_detail: "",
      work_time: "",
      must_have_skills: [],
      nice_to_have_skills: [],
      description: "",
      requirements: "",
      benefits: "",
    });
    setSkillInput("");
    setModalError(null);
  };

  // Form Tạo chiến dịch
  const [campaignForm, setCampaignForm] = useState({
    name: "",
    target_hires: 2,
  });

  // Form Hồ sơ Công ty & Cá nhân
  const [profileForm, setProfileForm] = useState({
    full_name: "",
    phone: "",
    user_district_hanoi: "Cầu Giấy",
    company_name: "",
    company_type: "PRODUCT",
    size_range: "50-100",
    company_district_hanoi: "Cầu Giấy",
    address_detail: "",
    tax_code: "",
    description: "",
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4500);
  };


  // Nạp dữ liệu
  const loadData = async () => {
    setLoading(true);
    try {
      const [jobsRes, campsRes, profRes] = await Promise.allSettled([
        fetchApi("/studio/jobs"),
        fetchApi("/studio/campaigns"),
        fetchApi("/studio/profile"),
      ]);

      if (jobsRes.status === "fulfilled" && jobsRes.value) {
        setJobs(jobsRes.value);
      }
      if (campsRes.status === "fulfilled" && campsRes.value) {
        setCampaigns(campsRes.value);
      }
      if (profRes.status === "fulfilled" && profRes.value) {
        setProfile(profRes.value);
        setProfileForm({
          full_name: profRes.value.full_name || "",
          phone: profRes.value.phone || "",
          user_district_hanoi: profRes.value.user_district_hanoi || "Cầu Giấy",
          company_name: profRes.value.company_name || "",
          company_type: profRes.value.company_type || "PRODUCT",
          size_range: profRes.value.size_range || "50-100",
          company_district_hanoi: profRes.value.company_district_hanoi || "Cầu Giấy",
          address_detail: profRes.value.address_detail || "",
          tax_code: profRes.value.tax_code || "",
          description: profRes.value.description || "",
        });
      }
    } catch (err) {
      console.error("Lỗi nạp dữ liệu Studio:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (tabParam === "campaigns") setActiveTab("campaigns");
    else if (tabParam === "profile") setActiveTab("profile");
    else if (tabParam === "jobs") setActiveTab("jobs");

    if (actionParam === "create_job") {
      setIsCreateJobOpen(true);
    }
  }, [tabParam, actionParam]);

  // Xử lý nạp lại phiên đăng nhập nhanh nếu token bị hết hạn
  const handleQuickReloginRecruiter = async () => {
    try {
      const res = await fetchApi("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: "hr@techcombank.com.vn",
          password: "password123",
        }),
      });
      if (res && res.access_token) {
        localStorage.setItem("smarthire_access_token", res.access_token);
        localStorage.setItem("smarthire_refresh_token", res.refresh_token);
        localStorage.setItem("smarthire_user", JSON.stringify(res.user));
        window.dispatchEvent(new Event("auth_state_change"));
        setModalError(null);
        showToast("Đã kích hoạt lại phiên đăng nhập Nhà tuyển dụng thành công!");
        loadData();
      }
    } catch (err: any) {
      setModalError("Không thể làm mới phiên đăng nhập: " + err.message);
    }
  };

  // Xử lý thêm skill
  const handleAddSkill = (skill: string) => {
    const s = skill.trim();
    if (s && !jobForm.must_have_skills.includes(s)) {
      setJobForm((prev) => ({
        ...prev,
        must_have_skills: [...prev.must_have_skills, s],
      }));
      setSkillInput("");
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setJobForm((prev) => ({
      ...prev,
      must_have_skills: prev.must_have_skills.filter((s) => s !== skillToRemove),
    }));
  };

  // Submit Tạo tin tuyển dụng
  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    // Kiểm tra sơ bộ token
    const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
    if (!token) {
      setModalError("Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập tài khoản Nhà tuyển dụng. Vui lòng bấm nút 'Kích hoạt lại phiên đăng nhập' bên dưới.");
      return;
    }

    if (!jobForm.title.trim()) {
      setModalError("Vui lòng nhập Tiêu đề công việc.");
      return;
    }
    if (jobForm.must_have_skills.length === 0) {
      setModalError("Vui lòng thêm ít nhất 1 kỹ năng bắt buộc (nhập tên và nhấn Enter hoặc chọn từ gợi ý nhanh).");
      return;
    }
    if (!jobForm.description.trim() || jobForm.description.trim().length < 20) {
      setModalError("Vui lòng nhập Mô tả công việc (JD) tối thiểu 20 ký tự.");
      return;
    }
    if (!jobForm.requirements.trim() || jobForm.requirements.trim().length < 20) {
      setModalError("Vui lòng nhập Yêu cầu ứng viên tối thiểu 20 ký tự.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: jobForm.title.trim(),
        campaign_id: jobForm.campaign_id ? jobForm.campaign_id : null,
        level: jobForm.level || JOB_LEVELS[0].value,
        work_mode: jobForm.work_mode || "ONSITE",
        district_hanoi: jobForm.district_hanoi || HANOI_DISTRICTS[0],
        is_salary_negotiable: jobForm.is_salary_negotiable,
        salary_min: jobForm.is_salary_negotiable ? null : (jobForm.salary_min !== "" ? Number(jobForm.salary_min) : null),
        salary_max: jobForm.is_salary_negotiable ? null : (jobForm.salary_max !== "" ? Number(jobForm.salary_max) : null),
        min_experience_years: jobForm.min_experience_years !== "" ? Number(jobForm.min_experience_years) : 0,
        target_hires: jobForm.target_hires !== "" ? Number(jobForm.target_hires) : 1,
        education_level: jobForm.education_level || "Đại Học trở lên",
        employment_type: jobForm.employment_type || "Toàn thời gian",
        age_range: jobForm.age_range.trim() || "Không yêu cầu",
        deadline: jobForm.deadline.trim() ? formatIsoToVnDate(jobForm.deadline.trim()) : null,
        category: jobForm.category.trim() || "IT - Phần mềm",
        work_address_detail: jobForm.work_address_detail.trim() || null,
        work_time: jobForm.work_time.trim() || "Thứ 2 - Thứ 6: 08:30 - 18:00",
        must_have_skills: jobForm.must_have_skills,
        nice_to_have_skills: jobForm.nice_to_have_skills,
        description: jobForm.description.trim(),
        requirements: jobForm.requirements.trim(),
        benefits: jobForm.benefits.trim() || null,
      };

      const res = await fetchApi("/studio/jobs", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      showToast("Đăng tin tuyển dụng thành công! Tin tuyển dụng đã hiển thị trên hệ thống TopCV.");
      setIsCreateJobOpen(false);
      resetJobForm();
      setModalError(null);
      loadData();

      // Nếu có job_id trả về, có thể mở trang chi tiết
      if (res && res.job_id) {
        router.push(`/jobs/${res.job_id}`);
      }
    } catch (err: any) {
      console.error("Lỗi đăng tin tuyển dụng:", err);
      setModalError(err.message || "Không thể đăng tin tuyển dụng. Vui lòng kiểm tra lại thông tin.");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Tạo Chiến dịch mới
  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignForm.name.trim()) {
      showToast("Vui lòng nhập tên chiến dịch.");
      return;
    }

    setSubmitting(true);
    try {
      await fetchApi("/studio/campaigns", {
        method: "POST",
        body: JSON.stringify(campaignForm),
      });
      showToast("Tạo chiến dịch tuyển dụng mới thành công!");
      setIsCreateCampaignOpen(false);
      setCampaignForm({ name: "", target_hires: 2 });
      loadData();
    } catch (err: any) {
      showToast(err.message || "Không thể tạo chiến dịch tuyển dụng.");
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Cập nhật Profile
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetchApi("/studio/profile", {
        method: "PUT",
        body: JSON.stringify(profileForm),
      });
      if (res) {
        setProfile(res);
        showToast("Cập nhật thông tin Nhà tuyển dụng & Công ty thành công!");
      }
    } catch (err: any) {
      showToast(err.message || "Cập nhật hồ sơ thất bại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/60 flex flex-col font-sans">
      <Navbar />

      {/* Toast Alert với z-[100] không bị che */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-[100] animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 text-sm font-semibold border border-slate-700">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Header Hub Banner */}
      <section className="bg-gradient-to-b from-white to-slate-50/90 border-b border-slate-200 pt-8 pb-6 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                SmartHire Studio ATS
              </span>
              {profile?.is_verified && (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                  Doanh nghiệp đã xác thực E-KYC
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
              <span>{profile?.company_name || "Trung tâm Tuyển dụng Doanh nghiệp"}</span>
            </h1>

            <p className="text-slate-500 text-xs sm:text-sm flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                {profile?.size_range || "50-100"} nhân sự
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {profile?.company_district_hanoi || "Cầu Giấy, Hà Nội"}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 font-semibold text-emerald-700">
                <Coins className="w-3.5 h-3.5 text-emerald-600" />
                {profile?.cv_unlock_credits ?? 20} Credits mở khóa CV
              </span>
            </p>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/studio/talent-pool"
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-2 shadow-2xs transition-colors"
            >
              <Users className="w-4 h-4 text-emerald-600" />
              Kho ứng viên chủ động
            </Link>

            <button
              onClick={() => setIsCreateCampaignOpen(true)}
              className="px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold flex items-center gap-2 transition-colors"
            >
              <Layers className="w-4 h-4 text-emerald-600" />
              + Tạo chiến dịch
            </button>

            <button
              onClick={() => {
                setModalError(null);
                setIsCreateJobOpen(true);
              }}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-emerald-600/20 transition-all hover:scale-[1.02]"
            >
              <Plus className="w-4 h-4" />
              Đăng tin tuyển dụng mới
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="max-w-7xl mx-auto mt-8 flex items-center gap-2 border-b border-slate-200/80 -mb-6">
          <button
            onClick={() => {
              setActiveTab("jobs");
              router.replace("/studio/campaigns?tab=jobs");
            }}
            className={`flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-bold border-b-2 transition-all ${
              activeTab === "jobs"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Tin tuyển dụng ({jobs.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("campaigns");
              router.replace("/studio/campaigns?tab=campaigns");
            }}
            className={`flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-bold border-b-2 transition-all ${
              activeTab === "campaigns"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Chiến dịch tuyển dụng ({campaigns.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab("profile");
              router.replace("/studio/campaigns?tab=profile");
            }}
            className={`flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-bold border-b-2 transition-all ${
              activeTab === "profile"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Thông tin cá nhân & Công ty</span>
          </button>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            <p className="text-xs font-medium">Đang đồng bộ dữ liệu tuyển dụng...</p>
          </div>
        ) : (
          <>
            {/* TAB 1: TIN TUYỂN DỤNG (JOBS) */}
            {activeTab === "jobs" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
                      Danh sách Tin Tuyển Dụng
                    </h2>
                    <p className="text-xs text-slate-500">
                      Quản lý tất cả các vị trí đang mở, xem trước hiển thị TopCV và theo dõi số lượng hồ sơ nộp.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setModalError(null);
                      setIsCreateJobOpen(true);
                    }}
                    className="sm:hidden px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Đăng tin
                  </button>
                </div>

                {jobs.length === 0 ? (
                  <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-slate-200 max-w-xl mx-auto space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                      <Briefcase className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">Chưa có tin tuyển dụng nào</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Hãy tạo tin tuyển dụng đầu tiên với định dạng chuẩn TopCV để thu hút ứng viên CNTT tiềm năng tại Hà Nội.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setModalError(null);
                        setIsCreateJobOpen(true);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      Đăng tin tuyển dụng ngay
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {jobs.map((job) => (
                      <div
                        key={job.id}
                        className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-emerald-400 hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-5"
                      >
                        <div className="space-y-2.5 max-w-2xl">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                                job.status === "PUBLISHED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {job.status === "PUBLISHED" ? "Đang nhận hồ sơ" : job.status}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700">
                              {job.level}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700">
                              {job.work_mode}
                            </span>
                            {job.target_hires && job.target_hires > 1 && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-50 text-teal-800">
                                Tuyển {job.target_hires} người
                              </span>
                            )}
                            {job.campaign_name && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-800">
                                Chiến dịch: {job.campaign_name}
                              </span>
                            )}
                          </div>

                          <h3 className="text-base font-bold text-slate-900 hover:text-emerald-700 transition-colors">
                            <Link href={`/jobs/${job.id}`}>{job.title}</Link>
                          </h3>

                          <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-slate-500">
                            <span className="flex items-center gap-1 font-bold text-[#00b14f]">
                              <DollarSign className="w-3.5 h-3.5" />
                              {job.is_salary_negotiable || (!job.salary_min && !job.salary_max)
                                ? "Thoả thuận"
                                : `${job.salary_min} - ${job.salary_max} triệu VNĐ`}
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              {job.district_hanoi}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {job.min_experience_years > 0
                                ? `${job.min_experience_years} năm KN`
                                : "Không yêu cầu KN"}
                            </span>
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              Hạn nộp: {job.deadline || new Date(job.created_at).toLocaleDateString("vi-VN")}
                            </span>
                          </div>

                          {/* Skill Tags */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {job.must_have_skills?.map((s, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium"
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Right stats and CTA */}
                        <div className="flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100 gap-3 shrink-0">
                          <div className="text-left sm:text-right">
                            <div className="text-lg font-extrabold text-slate-900">
                              {job.applicants_count}{" "}
                              <span className="text-xs font-normal text-slate-500">ứng viên</span>
                            </div>
                            <span className="text-[11px] text-[#00b14f] font-semibold">
                              Sàng lọc XAI tự động
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Nút xem giao diện TopCV */}
                            <Link
                              href={`/jobs/${job.id}`}
                              target="_blank"
                              className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 text-[#00b14f] text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs"
                              title="Xem hiển thị tin tuyển dụng giao diện chuẩn TopCV"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Xem tin TopCV
                            </Link>

                            {/* Nút xem Kanban (nếu có chiến dịch) */}
                            {job.campaign_id && (
                              <Link
                                href={`/studio/campaigns/${job.campaign_id}/kanban`}
                                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Bảng Kanban
                              </Link>
                            )}

                            {/* Nút Xem ứng viên */}
                            <Link
                              href={`/studio/jobs/${job.id}/applicants`}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs"
                            >
                              <Users className="w-3.5 h-3.5" />
                              <span>Xem ứng viên ({job.applicants_count})</span>
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: CHIẾN DỊCH TUYỂN DỤNG (CAMPAIGNS) */}
            {activeTab === "campaigns" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
                      Chiến Dịch Tuyển Dụng
                    </h2>
                    <p className="text-xs text-slate-500">
                      Tập hợp các vị trí tuyển dụng theo từng dự án hoặc quý, quản trị phễu Kanban 6 cột chuẩn ATS.
                    </p>
                  </div>
                  <button
                    onClick={() => setIsCreateCampaignOpen(true)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tạo chiến dịch mới
                  </button>
                </div>

                {campaigns.length === 0 ? (
                  <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-slate-200 max-w-xl mx-auto space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                      <Layers className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">Chưa có chiến dịch tuyển dụng</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Chiến dịch giúp bạn gom nhóm các vị trí tuyển dụng và quản lý luồng phỏng vấn Kanban trực quan.
                      </p>
                    </div>
                    <button
                      onClick={() => setIsCreateCampaignOpen(true)}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 shadow-xs"
                    >
                      <Plus className="w-4 h-4" />
                      Tạo chiến dịch đầu tiên
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {campaigns.map((camp) => (
                      <div
                        key={camp.id}
                        className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-emerald-300 hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase">
                              {camp.status}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(camp.created_at).toLocaleDateString("vi-VN")}
                            </span>
                          </div>

                          <h3 className="text-base font-bold text-slate-900 leading-snug">{camp.name}</h3>
                        </div>

                        <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-100 text-center">
                          <div className="bg-slate-50 rounded-xl p-2.5">
                            <div className="text-xs text-slate-500 font-medium">Mục tiêu tuyển</div>
                            <div className="text-lg font-extrabold text-slate-900 mt-0.5">
                              {camp.target_hires} <span className="text-xs font-normal">người</span>
                            </div>
                          </div>
                          <div className="bg-emerald-50/70 rounded-xl p-2.5">
                            <div className="text-xs text-emerald-700 font-medium">Ứng viên đã nộp</div>
                            <div className="text-lg font-extrabold text-emerald-800 mt-0.5">
                              {camp.total_applicants_count} <span className="text-xs font-normal">hồ sơ</span>
                            </div>
                          </div>
                        </div>

                        <Link
                          href={`/studio/campaigns/${camp.id}/kanban`}
                          className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-2xs"
                        >
                          <Eye className="w-4 h-4 text-emerald-400" />
                          <span>Mở Bảng Phễu Kanban ATS</span>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: THÔNG TIN CÁ NHÂN & CÔNG TY (PROFILE) */}
            {activeTab === "profile" && (
              <div className="max-w-4xl mx-auto space-y-8">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">
                    Hồ Sơ Nhà Tuyển Dụng & Doanh Nghiệp
                  </h2>
                  <p className="text-xs text-slate-500">
                    Cập nhật thông tin đại diện tuyển dụng và doanh nghiệp của bạn để gia tăng độ uy tín với ứng viên.
                  </p>
                </div>

                <form onSubmit={handleUpdateProfile} className="space-y-6">
                  {/* Card 1: Thông tin người liên hệ / Nhà tuyển dụng */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-2xs">
                    <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <UserCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm">Thông tin Người đại diện / HR</h3>
                        <p className="text-[11px] text-slate-400">Thông tin cá nhân quản lý tài khoản</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Họ và tên Nhà tuyển dụng
                        </label>
                        <input
                          type="text"
                          value={profileForm.full_name}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, full_name: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          placeholder="VD: Nguyễn Thu Trang (HR Lead)"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Email đăng nhập (Cố định)
                        </label>
                        <input
                          type="email"
                          value={profile?.email || ""}
                          disabled
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-xs cursor-not-allowed"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Số điện thoại liên hệ
                        </label>
                        <input
                          type="tel"
                          value={profileForm.phone}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, phone: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          placeholder="VD: 0988 123 456"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Địa bàn phụ trách tại Hà Nội
                        </label>
                        <HanoiLocationSelect
                          value={profileForm.user_district_hanoi}
                          onChange={(val) =>
                            setProfileForm({ ...profileForm, user_district_hanoi: val })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Thông tin Công ty */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-2xs">
                    <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm">Hồ sơ Doanh nghiệp Tuyển dụng</h3>
                        <p className="text-[11px] text-slate-400">Thông tin xuất hiện trên các tin tuyển dụng</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Tên doanh nghiệp / Công ty
                        </label>
                        <input
                          type="text"
                          value={profileForm.company_name}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, company_name: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          placeholder="VD: Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank)"
                          required
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Mã số thuế (MST)
                        </label>
                        <input
                          type="text"
                          value={profileForm.tax_code}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, tax_code: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          placeholder="VD: 0100230800"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Loại hình doanh nghiệp
                        </label>
                        <CustomSelect
                          value={profileForm.company_type}
                          onChange={(val) =>
                            setProfileForm({ ...profileForm, company_type: val })
                          }
                          options={[
                            { value: "PRODUCT", label: "Sản phẩm (Product)" },
                            { value: "OUTSOURCING", label: "Gia công (Outsourcing)" },
                            { value: "STARTUP", label: "Khởi nghiệp (Startup)" },
                            { value: "HYBRID", label: "Hybrid (Product + Outsource)" },
                          ]}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Quy mô nhân sự
                        </label>
                        <CustomSelect
                          value={profileForm.size_range}
                          onChange={(val) =>
                            setProfileForm({ ...profileForm, size_range: val })
                          }
                          options={[
                            { value: "1-50", label: "1 - 50 nhân viên" },
                            { value: "50-100", label: "50 - 100 nhân viên" },
                            { value: "100-500", label: "100 - 500 nhân viên" },
                            { value: "500+", label: "500+ nhân viên" },
                          ]}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Quận/Huyện trụ sở tại Hà Nội
                        </label>
                        <HanoiLocationSelect
                          value={profileForm.company_district_hanoi}
                          onChange={(val) =>
                            setProfileForm({ ...profileForm, company_district_hanoi: val })
                          }
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Địa chỉ chi tiết văn phòng
                        </label>
                        <input
                          type="text"
                          value={profileForm.address_detail}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, address_detail: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          placeholder="VD: Tòa nhà Techcombank, Số 6 Quang Trung, Hoàn Kiếm, Hà Nội"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          Giới thiệu về công ty và môi trường làm việc
                        </label>
                        <textarea
                          rows={3}
                          value={profileForm.description}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, description: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          placeholder="Mô tả văn hóa, chế độ phúc lợi, công nghệ và tầm nhìn doanh nghiệp..."
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-xs transition-colors disabled:opacity-50"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Đang lưu thay đổi...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Lưu thông tin hồ sơ</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}
          </>
        )}
      </main>

      {/* MODAL: ĐĂNG TIN TUYỂN DỤNG MỚI CHUẨN TOPCV (Ảnh 1 & Ảnh 2) */}
      {isCreateJobOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-8 shadow-2xl border border-slate-100 my-8 space-y-6 animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#00b14f] flex items-center justify-center">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">
                    Đăng Tin Tuyển Dụng Mới
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tin đăng sẽ được hiển thị đầy đủ thông tin và tự động chấm điểm độ khớp CV bằng AI
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsCreateJobOpen(false);
                  resetJobForm();
                }}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Banner Lỗi hiển thị trực tiếp trong Modal nếu có */}
            {modalError && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start justify-between gap-3 animate-in fade-in duration-150">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-rose-900 mb-0.5">Không thể xuất bản tin tuyển dụng</div>
                    <div>{modalError}</div>
                  </div>
                </div>
                {modalError.includes("hết hạn") || modalError.includes("401") ? (
                  <button
                    type="button"
                    onClick={handleQuickReloginRecruiter}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Kích hoạt lại phiên HR
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setModalError(null)}
                    className="text-rose-400 hover:text-rose-700 text-sm font-bold"
                  >
                    ✕
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleCreateJob} className="space-y-6">
              {/* KHỐI 1: THÔNG TIN CHUNG VỊ TRÍ */}
              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 uppercase tracking-wider border-b border-slate-200/80 pb-2">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span>1. Thông tin vị trí tuyển dụng</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Tiêu đề công việc <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={jobForm.title}
                      onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                      placeholder="VD: Lập Trình Viên Fullstack-Từ 3 Năm KN - Onsite Bank"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Chuyên môn / Ngành nghề
                    </label>
                    <CustomSelect
                      value={jobForm.category || JOB_CATEGORIES[0]}
                      onChange={(val) => setJobForm({ ...jobForm, category: val })}
                      options={JOB_CATEGORIES}
                      placeholder="Chọn chuyên môn / ngành nghề"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Cấp bậc</label>
                    <CustomSelect
                      value={jobForm.level}
                      onChange={(val) => setJobForm({ ...jobForm, level: val })}
                      options={JOB_LEVELS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Hình thức làm việc</label>
                    <CustomSelect
                      value={jobForm.work_mode}
                      onChange={(val) => setJobForm({ ...jobForm, work_mode: val })}
                      options={WORK_MODE_OPTIONS}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Loại hình làm việc</label>
                    <CustomSelect
                      value={jobForm.employment_type}
                      onChange={(val) => setJobForm({ ...jobForm, employment_type: val })}
                      options={["Toàn thời gian", "Bán thời gian", "Thực tập"]}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Số lượng cần tuyển (người)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={jobForm.target_hires}
                      onChange={(e) => setJobForm({ ...jobForm, target_hires: e.target.value })}
                      placeholder="VD: 1, 5, 10..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Chiến dịch liên kết
                    </label>
                    <CustomSelect
                      value={jobForm.campaign_id}
                      onChange={(val) => setJobForm({ ...jobForm, campaign_id: val })}
                      options={[
                        { value: "", label: "-- Mặc định (Tự do) --" },
                        ...campaigns.map((c) => ({ value: c.id, label: c.name })),
                      ]}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Hạn ứng tuyển (Deadline)
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        min={getTodayIsoDate()}
                        value={jobForm.deadline}
                        onChange={(e) => setJobForm({ ...jobForm, deadline: e.target.value })}
                        onClick={(e) => {
                          try {
                            (e.currentTarget as HTMLInputElement).showPicker?.();
                          } catch {
                            // fallback native behavior
                          }
                        }}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* KHỐI 2: MỨC LƯƠNG, ĐỊA ĐIỂM & THỜI GIAN LÀM VIỆC */}
              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 uppercase tracking-wider border-b border-slate-200/80 pb-2">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  <span>2. Mức lương, Địa điểm & Thời gian</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Lương */}
                  <div className="md:col-span-3 flex flex-wrap items-center gap-4 bg-white p-3.5 rounded-xl border border-slate-200">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={jobForm.is_salary_negotiable}
                        onChange={(e) => setJobForm({ ...jobForm, is_salary_negotiable: e.target.checked })}
                        className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                      />
                      <span>Mức lương: Thoả thuận</span>
                    </label>

                    {!jobForm.is_salary_negotiable && (
                      <div className="flex items-center gap-2 ml-auto">
                        <span className="text-xs text-slate-500 font-medium">Từ:</span>
                        <input
                          type="number"
                          min={0}
                          value={jobForm.salary_min}
                          onChange={(e) => setJobForm({ ...jobForm, salary_min: e.target.value })}
                          placeholder="20"
                          className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-center font-bold"
                        />
                        <span className="text-xs text-slate-500 font-medium">Đến:</span>
                        <input
                          type="number"
                          min={0}
                          value={jobForm.salary_max}
                          onChange={(e) => setJobForm({ ...jobForm, salary_max: e.target.value })}
                          placeholder="35"
                          className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-center font-bold"
                        />
                        <span className="text-xs font-bold text-emerald-700">Triệu VNĐ</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Khu vực Hà Nội</label>
                    <HanoiLocationSelect
                      value={jobForm.district_hanoi}
                      onChange={(val) => setJobForm({ ...jobForm, district_hanoi: val })}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Địa chỉ văn phòng làm việc chi tiết
                    </label>
                    <input
                      type="text"
                      value={jobForm.work_address_detail}
                      onChange={(e) => setJobForm({ ...jobForm, work_address_detail: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                      placeholder="VD: Tầng 25, Viwaseen Tower, 48 Tố Hữu, Nam Từ Liêm, Hà Nội"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Thời gian làm việc
                    </label>
                    <input
                      type="text"
                      value={jobForm.work_time}
                      onChange={(e) => setJobForm({ ...jobForm, work_time: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                      placeholder="VD: Thứ 2 - Thứ 6 (từ 08:30 đến 18:00, nghỉ trưa 1.5h), Nghỉ Thứ 7 & CN"
                    />
                  </div>
                </div>
              </div>

              {/* KHỐI 3: YÊU CẦU ỨNG VIÊN & KỸ NĂNG */}
              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 uppercase tracking-wider border-b border-slate-200/80 pb-2">
                  <GraduationCap className="w-4 h-4 text-emerald-600" />
                  <span>3. Học vấn, Kinh nghiệm & Kỹ năng yêu cầu</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Học vấn</label>
                    <CustomSelect
                      value={jobForm.education_level}
                      onChange={(val) => setJobForm({ ...jobForm, education_level: val })}
                      options={["Đại Học trở lên", "Cao đẳng trở lên", "Không yêu cầu bằng cấp"]}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Kinh nghiệm tối thiểu (năm)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={jobForm.min_experience_years}
                      onChange={(e) => setJobForm({ ...jobForm, min_experience_years: e.target.value })}
                      placeholder="VD: 1, 2, 3..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Độ tuổi yêu cầu</label>
                    <input
                      type="text"
                      value={jobForm.age_range}
                      onChange={(e) => setJobForm({ ...jobForm, age_range: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                      placeholder="VD: Tuổi 22 - 32 hoặc Không yêu cầu"
                    />
                  </div>

                  {/* Kỹ năng bắt buộc */}
                  <div className="md:col-span-3">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Kỹ năng bắt buộc (Hard Match) <span className="text-rose-500">*</span>
                    </label>
                    {jobForm.must_have_skills.length === 0 ? (
                      <div className="p-3 bg-white rounded-xl border border-dashed border-slate-300 text-center mb-2">
                        <p className="text-xs text-slate-400">
                          Chưa có kỹ năng nào. Nhập tên kỹ năng bên dưới hoặc bấm gợi ý nhanh để thêm.
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 mb-2">
                        {jobForm.must_have_skills.map((s) => (
                          <span
                            key={s}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5"
                          >
                            {s}
                            <button
                              type="button"
                              onClick={() => handleRemoveSkill(s)}
                              className="hover:text-rose-600 font-bold"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={skillInput}
                        onChange={(e) => setSkillInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddSkill(skillInput);
                          }
                        }}
                        placeholder="Gõ tên kỹ năng và bấm Enter (VD: Java, Spring Boot, React...)"
                        className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSkill(skillInput)}
                        className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        Thêm
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="text-[10px] text-slate-400 font-medium">Gợi ý nhanh:</span>
                      {POPULAR_SKILLS.slice(0, 10).map((ps) => (
                        <button
                          key={ps}
                          type="button"
                          onClick={() => handleAddSkill(ps)}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 text-slate-600 transition-colors cursor-pointer"
                        >
                          + {ps}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* KHỐI 4: NỘI DUNG CHI TIẾT (MÔ TẢ, YÊU CẦU, QUYỀN LỢI CHUẨN TOPCV) */}
              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200/80 space-y-4">
                <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 uppercase tracking-wider border-b border-slate-200/80 pb-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>4. Nội dung chi tiết chuẩn TopCV</span>
                </div>

                {/* Mô tả công việc */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Mô tả công việc (JD) <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[11px] text-slate-400">Định dạng gạch đầu dòng rõ ràng</span>
                  </div>
                  <textarea
                    rows={6}
                    value={jobForm.description}
                    onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
                    placeholder={`• Tham gia phát triển và triển khai các dự án phần mềm trong lĩnh vực tài chính, thương mại điện tử...\n• Phân tích yêu cầu, nghiên cứu, thiết kế và tối ưu hệ thống cho từng dự án...\n• Phát triển API phục vụ ứng dụng Mobile, Web và tích hợp hệ thống...\n• Chi tiết công việc sẽ được trao đổi thêm trong buổi phỏng vấn.`}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-normal leading-relaxed"
                    required
                  />
                </div>

                {/* Yêu cầu ứng viên */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Yêu cầu ứng viên <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[11px] text-slate-400">Kỹ năng, kinh nghiệm chuyên môn</span>
                  </div>
                  <textarea
                    rows={6}
                    value={jobForm.requirements}
                    onChange={(e) => setJobForm({ ...jobForm, requirements: e.target.value })}
                    placeholder={`• Tốt nghiệp Đại học chuyên ngành CNTT hoặc tương đương...\n• Có ít nhất 1-3 năm kinh nghiệm chuyên môn với các công nghệ yêu cầu...\n• Kỹ năng lập trình tốt, nắm vững kiến thức về cơ sở dữ liệu và RESTful API...\n• Có khả năng làm việc độc lập, làm việc nhóm, trách nhiệm cao trong công việc.`}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-normal leading-relaxed"
                    required
                  />
                </div>

                {/* Quyền lợi ứng viên */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-bold text-slate-700">
                      Quyền lợi ứng viên (Benefits)
                    </label>
                    <span className="text-[11px] text-slate-400">Chế độ đãi ngộ, BHXH, thưởng tháng 13, du lịch</span>
                  </div>
                  <textarea
                    rows={5}
                    value={jobForm.benefits}
                    onChange={(e) => setJobForm({ ...jobForm, benefits: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-normal leading-relaxed"
                    placeholder={`• Mức lương cạnh tranh hoặc Thỏa thuận theo năng lực...\n• Khám sức khỏe định kỳ hàng năm tại bệnh viện quốc tế...\n• Tổ chức du lịch, Team Building hàng năm...\n• Lương, Thưởng các kỳ lễ tết + Lương tháng 13...\n• Được hưởng các quyền lợi và chế độ theo luật quy định (BHXH, BHYT)...`}
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateJobOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-semibold transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-8 py-3 rounded-xl bg-[#00b14f] hover:bg-[#009643] text-white text-xs font-extrabold flex items-center gap-2 shadow-sm shadow-[#00b14f]/30 transition-all hover:scale-[1.01] disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang xuất bản tin...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Xuất bản Tin Tuyển Dụng Ngay</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TẠO CHIẾN DỊCH TUYỂN DỤNG */}
      {isCreateCampaignOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900">Tạo Chiến Dịch Tuyển Dụng</h3>
              </div>
              <button
                onClick={() => setIsCreateCampaignOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCampaign} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tên chiến dịch <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={campaignForm.name}
                  onChange={(e) => setCampaignForm({ ...campaignForm, name: e.target.value })}
                  placeholder="VD: Chiến dịch Tuyển Kỹ sư AI & Backend Q4/2026"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Mục tiêu số lượng cần tuyển (người)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={campaignForm.target_hires}
                  onChange={(e) =>
                    setCampaignForm({
                      ...campaignForm,
                      target_hires: parseInt(e.target.value) || 1,
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCreateCampaignOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  {submitting ? "Đang tạo..." : "Xác nhận tạo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StudioCampaignsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="flex items-center gap-2 text-slate-400 text-xs">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Đang tải SmartHire Studio...</span>
          </div>
        </div>
      }
    >
      <StudioDashboardContent />
    </Suspense>
  );
}
