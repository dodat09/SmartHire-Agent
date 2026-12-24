"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Search,
  MapPin,
  Briefcase,
  DollarSign,
  Heart,
  Sparkles,
  CheckCircle,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  User,
  Shield,
  MessageSquare,
  ArrowRight,
  MoreHorizontal,
  X,
  Share2,
  Check,
  Lock,
  LogIn,
  ThumbsUp,
  ThumbsDown,
  EyeOff,
  FileText,
  AlertCircle,
  RotateCcw,
  Bookmark,
  Ban
} from "lucide-react";
import { fetchApi } from "@/lib/api";
import {
  HANOI_ADMINISTRATIVE_GROUPS,
  HANOI_DISTRICTS_DATA,
  searchHanoiLocations,
  HanoiDistrict,
  WardSearchResult
} from "@/lib/hanoiLocations";
import ApplyModal from "./ApplyModal";
import AuthRequiredModal from "./AuthRequiredModal";

// Danh sách các tùy chọn filter chuẩn Hình 1
const SALARY_OPTIONS = [
  { label: "Tất cả mức lương", min: null, max: null },
  { label: "Dưới 10 triệu", min: null, max: 10 },
  { label: "10 - 15 triệu", min: 10, max: 15 },
  { label: "15 - 20 triệu", min: 15, max: 20 },
  { label: "20 - 30 triệu", min: 20, max: 30 },
  { label: "Trên 30 triệu", min: 30, max: null },
  { label: "Thỏa thuận", min: 0, max: 0, isNegotiable: true }
];

const TIME_OPTIONS = [
  "Tất cả thời gian",
  "Hôm nay",
  "3 ngày gần nhất",
  "7 ngày gần nhất",
  "14 ngày gần nhất",
  "30 ngày gần nhất"
];

const WORK_MODE_OPTIONS = [
  "Tất cả loại hình",
  "Toàn thời gian",
  "Bán thời gian",
  "Thực tập",
  "Làm việc từ xa (Remote)",
  "Hybrid"
];

const LEVEL_OPTIONS = [
  "Tất cả cấp bậc",
  "Thực tập sinh",
  "Fresher",
  "Junior",
  "Middle",
  "Senior",
  "Trưởng phòng / Lead"
];

const EXPERIENCE_OPTIONS = [
  "Tất cả kinh nghiệm",
  "Chưa có kinh nghiệm",
  "Dưới 1 năm",
  "1 năm",
  "2 năm",
  "3 năm",
  "4 năm",
  "Trên 5 năm"
];

const POST_TYPE_OPTIONS = [
  "Tất cả loại tin",
  "Tin mới nhất",
  "Lương cao nhất",
  "Tin tuyển gấp"
];

const TIME_DAYS_MAP: Record<string, number> = {
  "Hôm nay": 1,
  "3 ngày gần nhất": 3,
  "7 ngày gần nhất": 7,
  "14 ngày gần nhất": 14,
  "30 ngày gần nhất": 30,
};

const LEVEL_API_MAP: Record<string, string> = {
  "Thực tập sinh": "INTERN",
  "Fresher": "FRESHER",
  "Junior": "JUNIOR",
  "Middle": "MIDDLE",
  "Senior": "SENIOR",
  "Trưởng phòng / Lead": "LEAD",
};

const WORK_MODE_API_MAP: Record<string, { workMode?: string; employmentType?: string }> = {
  "Toàn thời gian": { employmentType: "Toàn thời gian" },
  "Bán thời gian": { employmentType: "Bán thời gian" },
  "Thực tập": { employmentType: "Thực tập" },
  "Làm việc từ xa (Remote)": { workMode: "REMOTE" },
  "Hybrid": { workMode: "HYBRID" },
};

const EXPERIENCE_RANGE_MAP: Record<string, { min?: number; max?: number }> = {
  "Chưa có kinh nghiệm": { max: 0 },
  "Dưới 1 năm": { max: 0.99 },
  "1 năm": { min: 1, max: 1 },
  "2 năm": { min: 2, max: 2 },
  "3 năm": { min: 3, max: 3 },
  "4 năm": { min: 4, max: 4 },
  "Trên 5 năm": { min: 5 },
};

const HANOI_DISTRICTS = ["Tất cả địa điểm", "Hà Nội", ...HANOI_DISTRICTS_DATA.map((d) => d.name)];

const CATEGORIES = [
  "Tất cả ngành nghề",
  "IT - Phần mềm",
  "Trí tuệ nhân tạo (AI / Machine Learning)",
  "Lập trình viên Backend",
  "Lập trình viên Frontend",
  "Fullstack Developer",
  "Lập trình viên Mobile",
  "DevOps / Cloud Engineer",
  "Data Engineer / Phân tích dữ liệu",
  "QA / QC / Software Tester",
  "Quản trị hệ thống & Bảo mật"
];

export default function CandidateJobBoard() {
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab");
  const activeTab: "all" | "saved" | "recommended" =
    rawTab === "saved" ? "saved" : rawTab === "recommended" ? "recommended" : "all";

  // Search inputs
  const [keyword, setKeyword] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("Tất cả địa điểm");
  const [selectedCategory, setSelectedCategory] = useState("Tất cả ngành nghề");
  const [locationSearch, setLocationSearch] = useState("");
  const [activeDrillDistrict, setActiveDrillDistrict] = useState<HanoiDistrict | null>(null);
  const [categorySearch, setCategorySearch] = useState("");

  // Quick Filter dropdown states
  const [selectedTime, setSelectedTime] = useState("Tất cả thời gian");
  const [selectedWorkMode, setSelectedWorkMode] = useState("Tất cả loại hình");
  const [selectedSalary, setSelectedSalary] = useState("Mức lương");
  const [selectedLevel, setSelectedLevel] = useState("Tất cả cấp bậc");
  const [selectedExperience, setSelectedExperience] = useState("Tất cả kinh nghiệm");
  const [selectedPostType, setSelectedPostType] = useState("Tất cả loại tin");

  // Open dropdown toggles
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  // Job data state
  const PAGE_SIZE = 15;
  const [jobs, setJobs] = useState<any[]>([]);
  const [totalJobs, setTotalJobs] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [savedJobIds, setSavedJobIds] = useState<Set<string>>(new Set());
  const [appliedJobIds, setAppliedJobIds] = useState<Set<string>>(new Set());
  const [viewedJobIds, setViewedJobIds] = useState<Set<string>>(new Set());
  const [hiddenJobIds, setHiddenJobIds] = useState<Set<string>>(new Set());
  const [openCardMenuJobId, setOpenCardMenuJobId] = useState<string | null>(null);

  // Recommendation state (exclude applied, feedback, recMeta)
  const [excludeApplied, setExcludeApplied] = useState(false);
  const [recMeta, setRecMeta] = useState<{
    source_cv_id: string | null;
    source_cv_title: string | null;
    source_cv_type: string | null;
    cv_status: string | null;
    tampered_warning: string | null;
    fallback_mode: string | null;
    available_cvs: Array<{
      id: string;
      source_type: string;
      title: string;
      is_primary: boolean;
      is_tampered: boolean;
      total_exp_years?: number;
    }>;
  } | null>(null);
  const [dismissTargetJob, setDismissTargetJob] = useState<any | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{ jobId: string; title: string } | null>(null);

  // Apply modal state
  const [applyingJob, setApplyingJob] = useState<any | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    type: "APPLY" | "SAVE";
    job: any;
  } | null>(null);

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);

  const checkIsLoggedIn = () => {
    if (typeof window === "undefined") return false;
    return Boolean(localStorage.getItem("smarthire_access_token") && localStorage.getItem("smarthire_user"));
  };

  useEffect(() => {
    const syncAuth = () => {
      const logged = checkIsLoggedIn();
      setIsLoggedIn(logged);
      setAuthChecked(true);
    };
    syncAuth();
    window.addEventListener("auth_state_change", syncAuth);
    window.addEventListener("storage", syncAuth);
    return () => {
      window.removeEventListener("auth_state_change", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  useEffect(() => {
    if (!authChecked) return;
    if (activeTab !== "all" && !isLoggedIn) {
      setPendingAction(null);
      setIsAuthModalOpen(true);
    }
  }, [activeTab, authChecked, isLoggedIn]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const rawViewed = localStorage.getItem("smarthire_viewed_jobs");
        if (rawViewed) {
          const arr = JSON.parse(rawViewed);
          if (Array.isArray(arr)) setViewedJobIds(new Set(arr.map(String)));
        }
      } catch {
        // ignore
      }
      try {
        const rawHidden = localStorage.getItem("smarthire_hidden_jobs");
        if (rawHidden) {
          const arr = JSON.parse(rawHidden);
          if (Array.isArray(arr)) setHiddenJobIds(new Set(arr.map(String)));
        }
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    if (!isLoggedIn) {
      setSavedJobIds(new Set());
      setAppliedJobIds(new Set());
      return;
    }
    fetchApi("/candidate/jobs/saved?page_size=50")
      .then((res) => {
        if (res && Array.isArray(res.saved_ids)) {
          setSavedJobIds(new Set(res.saved_ids));
        }
      })
      .catch(() => {});

    // Đồng bộ danh sách job đã ứng tuyển (chỉ gọi với tài khoản CANDIDATE)
    try {
      const userStr = typeof window !== "undefined" ? localStorage.getItem("smarthire_user") : null;
      const u = userStr ? JSON.parse(userStr) : null;
      if (u?.role === "CANDIDATE" || u?.role === "ADMIN") {
        fetchApi("/candidate/applications")
          .then((apps) => {
            if (Array.isArray(apps)) {
              setAppliedJobIds(new Set(apps.map((a: any) => String(a.job_id)).filter(Boolean)));
            }
          })
          .catch(() => {});
      }
    } catch {
      // ignore
    }
  }, [isLoggedIn]);

  const handleTriggerApply = (job: any) => {
    if (job?.is_expired) return;
    if (!checkIsLoggedIn()) {
      setPendingAction({ type: "APPLY", job });
      setIsAuthModalOpen(true);
      return;
    }
    setApplyingJob(job);
  };

  const handleTriggerSave = (jobId: string, jobObj?: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!checkIsLoggedIn()) {
      const targetJob = jobObj || jobs.find((j) => j.job_id === jobId) || activeJob;
      setPendingAction({ type: "SAVE", job: targetJob });
      setIsAuthModalOpen(true);
      return;
    }
    handleToggleSaveJob(jobId, e);
  };

  const handleAuthSuccess = () => {
    setIsLoggedIn(true);
    setAuthChecked(true);
    if (!pendingAction) return;
    if (pendingAction.type === "APPLY") {
      setApplyingJob(pendingAction.job);
    } else if (pendingAction.type === "SAVE" && pendingAction.job?.job_id) {
      handleToggleSaveJob(pendingAction.job.job_id);
    }
    setPendingAction(null);
  };

  // Close dropdown on click outside
  const searchFormRef = useRef<HTMLFormElement | null>(null);
  const filterBarRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        searchFormRef.current &&
        !searchFormRef.current.contains(target) &&
        filterBarRef.current &&
        !filterBarRef.current.contains(target)
      ) {
        setOpenDropdown(null);
      }
      const el = e.target as HTMLElement | null;
      if (!el?.closest?.("[data-card-menu]")) {
        setOpenCardMenuJobId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const latestRequestIdRef = useRef(0);

  // Fetch jobs from backend API (supports initial load & "Xem thêm việc làm")
  const fetchJobs = async (pageArg: number | unknown = 1, append: boolean = false) => {
    const pageToFetch = typeof pageArg === "number" && pageArg >= 1 ? pageArg : 1;
    if (activeTab !== "all" && !checkIsLoggedIn()) {
      setJobs([]);
      setTotalJobs(0);
      setCurrentPage(1);
      setHasMore(false);
      setActiveJobId(null);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    const requestId = ++latestRequestIdRef.current;
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    try {
      const params = new URLSearchParams();
      params.append("page", pageToFetch.toString());
      params.append("page_size", PAGE_SIZE.toString());
      if (keyword.trim()) params.append("keyword", keyword.trim());

      if (selectedLocation && selectedLocation !== "Tất cả địa điểm" && selectedLocation !== "Hà Nội") {
        if (selectedLocation.includes(" - ")) {
          const [dist, ward] = selectedLocation.split(" - ");
          params.append("districts_hanoi", dist.trim());
          params.append("ward", ward.trim());
        } else {
          params.append("districts_hanoi", selectedLocation);
        }
      }

      if (selectedCategory && selectedCategory !== "Tất cả ngành nghề") {
        params.append("categories", selectedCategory);
      }

      const postedDays = TIME_DAYS_MAP[selectedTime];
      if (postedDays) {
        params.append("posted_within_days", postedDays.toString());
      }

      const workFilter = WORK_MODE_API_MAP[selectedWorkMode];
      if (workFilter?.workMode) {
        params.append("work_modes", workFilter.workMode);
      }
      if (workFilter?.employmentType) {
        params.append("employment_types", workFilter.employmentType);
      }

      if (selectedSalary !== "Mức lương" && selectedSalary !== "Tất cả mức lương") {
        const opt = SALARY_OPTIONS.find((s) => s.label === selectedSalary);
        if (opt?.isNegotiable) {
          params.append("is_negotiable", "true");
        } else {
          if (opt?.min !== null && opt?.min !== undefined) {
            params.append("min_salary_million", opt.min.toString());
          }
          if (opt?.max !== null && opt?.max !== undefined) {
            params.append("max_salary_million", opt.max.toString());
          }
        }
      }

      const mappedLevel = LEVEL_API_MAP[selectedLevel];
      if (mappedLevel) {
        params.append("levels", mappedLevel);
      }

      const expRange = EXPERIENCE_RANGE_MAP[selectedExperience];
      if (expRange) {
        if (expRange.min !== undefined) params.append("min_experience_years", expRange.min.toString());
        if (expRange.max !== undefined) params.append("max_experience_years", expRange.max.toString());
      }

      if (selectedPostType === "Lương cao nhất") {
        params.append("sort_by", "SALARY_DESC");
      } else if (selectedPostType === "Tin mới nhất" || selectedPostType === "Tin tuyển gấp") {
        params.append("sort_by", "NEWEST");
      } else {
        params.append("sort_by", "AI_MATCH");
      }

      let endpoint = `/jobs/search?${params.toString()}`;
      if (activeTab === "saved") {
        endpoint = `/candidate/jobs/saved?${params.toString()}`;
      } else if (activeTab === "recommended") {
        if (excludeApplied) {
          params.append("exclude_applied", "true");
        }
        endpoint = `/jobs/recommended?${params.toString()}`;
      }

      const res = await fetchApi(endpoint);
      if (requestId !== latestRequestIdRef.current) return;

      const rawList = res.items || (res.data && res.data.items) || [];
      const apiTotal = Number(res.total ?? (res.data && res.data.total) ?? rawList.length);
      const baseList =
        activeTab === "recommended"
          ? rawList.filter(
              (j: any) => typeof j.match_percentage === "number" && j.match_percentage > 70
            )
          : rawList;
      const jobList = baseList.filter((j: any) => !hiddenJobIds.has(String(j.job_id)));

      if (append) {
        setJobs((prev) => {
          const seen = new Set(prev.map((p: any) => p.job_id));
          const merged = [...prev];
          for (const item of jobList) {
            if (!seen.has(item.job_id)) {
              seen.add(item.job_id);
              merged.push(item);
            }
          }
          return merged;
        });
      } else {
        setJobs(jobList);
      }

      setCurrentPage(pageToFetch);
      setTotalJobs(apiTotal);
      setHasMore(rawList.length > 0 && pageToFetch * PAGE_SIZE < apiTotal);

      if (activeTab === "recommended") {
        const metaSrc = res.data && typeof res.data === "object" ? res.data : res;
        setRecMeta({
          source_cv_id: res.source_cv_id ?? metaSrc.source_cv_id ?? null,
          source_cv_title: res.source_cv_title ?? metaSrc.source_cv_title ?? null,
          source_cv_type: res.source_cv_type ?? metaSrc.source_cv_type ?? null,
          cv_status: res.cv_status ?? metaSrc.cv_status ?? null,
          tampered_warning: res.tampered_warning ?? metaSrc.tampered_warning ?? null,
          fallback_mode: res.fallback_mode ?? metaSrc.fallback_mode ?? null,
          available_cvs: res.available_cvs ?? metaSrc.available_cvs ?? [],
        });
      } else {
        setRecMeta(null);
      }

      // Auto select first job for detail panel on fresh load
      if (!append) {
        if (jobList.length > 0) {
          if (!activeJobId || !jobList.find((j: any) => j.job_id === activeJobId)) {
            setActiveJobId(jobList[0].job_id);
          }
        } else {
          setActiveJobId(null);
        }
      }
    } catch (err) {
      if (requestId === latestRequestIdRef.current) {
        console.error(err);
      }
    } finally {
      if (requestId === latestRequestIdRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  };

  const handleLoadMoreJobs = () => {
    if (loading || loadingMore || !hasMore) return;
    fetchJobs(currentPage + 1, true);
  };

  const [filterResetTick, setFilterResetTick] = useState(0);

  useEffect(() => {
    if (!authChecked) return;
    fetchJobs();
  }, [activeTab, authChecked, isLoggedIn, selectedLocation, selectedCategory, selectedTime, selectedWorkMode, selectedSalary, selectedLevel, selectedExperience, selectedPostType, excludeApplied, filterResetTick]);

  const handleClearFilters = () => {
    setKeyword("");
    setSelectedLocation("Tất cả địa điểm");
    setSelectedCategory("Tất cả ngành nghề");
    setLocationSearch("");
    setActiveDrillDistrict(null);
    setCategorySearch("");
    setSelectedTime("Tất cả thời gian");
    setSelectedWorkMode("Tất cả loại hình");
    setSelectedSalary("Mức lương");
    setSelectedLevel("Tất cả cấp bậc");
    setSelectedExperience("Tất cả kinh nghiệm");
    setSelectedPostType("Tất cả loại tin");
    setOpenDropdown(null);
    setFilterResetTick((v) => v + 1);
  };

  const handleToggleSaveJob = async (jobId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await fetchApi(`/candidate/jobs/${jobId}/save`, { method: "POST" });
      setSavedJobIds((prev) => {
        const next = new Set(prev);
        if (next.has(jobId)) next.delete(jobId);
        else next.add(jobId);
        return next;
      });
    } catch {
      alert("Vui lòng đăng nhập tài khoản ứng viên để lưu công việc.");
    }
  };

  const handleSendFeedback = async (
    jobId: string,
    feedbackType: "THUMBS_UP" | "THUMBS_DOWN" | "DISMISS",
    reason?: string,
    jobTitle?: string,
    e?: React.MouseEvent
  ) => {
    if (e) e.stopPropagation();
    const currentJob = jobs.find((j) => j.job_id === jobId);
    const isToggleOff =
      feedbackType !== "DISMISS" && currentJob?.user_feedback === feedbackType;

    try {
      if (isToggleOff) {
        await fetchApi(`/recommendations/feedback/${jobId}`, { method: "DELETE" });
        setJobs((prev) =>
          prev.map((j) => (j.job_id === jobId ? { ...j, user_feedback: null } : j))
        );
        return;
      }

      await fetchApi("/recommendations/feedback", {
        method: "POST",
        body: JSON.stringify({
          job_id: jobId,
          feedback_type: feedbackType,
          reason: reason || null,
          resume_id: recMeta?.source_cv_id || null,
        }),
      });

      if (feedbackType === "DISMISS") {
        setDismissTargetJob(null);
        setFeedbackBanner({ jobId, title: jobTitle || currentJob?.title || "tin tuyển dụng" });
        setJobs((prev) => {
          const remaining = prev.filter((j) => j.job_id !== jobId);
          if (activeJobId === jobId) {
            setActiveJobId(remaining.length > 0 ? remaining[0].job_id : null);
          }
          return remaining;
        });
      } else {
        setJobs((prev) =>
          prev.map((j) => (j.job_id === jobId ? { ...j, user_feedback: feedbackType } : j))
        );
      }
    } catch {
      alert("Không thể lưu phản hồi lúc này. Vui lòng thử lại sau.");
    }
  };

  const markJobViewed = (jobId: string) => {
    if (!jobId) return;
    setViewedJobIds((prev) => {
      if (prev.has(jobId)) return prev;
      const next = new Set(prev);
      next.add(jobId);
      try {
        localStorage.setItem("smarthire_viewed_jobs", JSON.stringify(Array.from(next).slice(-300)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSelectJobCard = (jobId: string) => {
    setActiveJobId(jobId);
    setOpenCardMenuJobId(null);
    markJobViewed(jobId);
  };

  const handleHideJob = async (job: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const jobId = String(job.job_id);
    setOpenCardMenuJobId(null);

    setHiddenJobIds((prev) => {
      const next = new Set(prev);
      next.add(jobId);
      try {
        localStorage.setItem("smarthire_hidden_jobs", JSON.stringify(Array.from(next).slice(-300)));
      } catch {
        // ignore
      }
      return next;
    });

    setFeedbackBanner({ jobId, title: job.title || "tin tuyển dụng" });
    setJobs((prev) => {
      const remaining = prev.filter((j) => j.job_id !== jobId);
      if (activeJobId === jobId) {
        setActiveJobId(remaining.length > 0 ? remaining[0].job_id : null);
      }
      return remaining;
    });

    if (isLoggedIn) {
      fetchApi("/recommendations/feedback", {
        method: "POST",
        body: JSON.stringify({
          job_id: jobId,
          feedback_type: "DISMISS",
          reason: "Ẩn từ danh sách việc làm",
          resume_id: recMeta?.source_cv_id || null,
        }),
      }).catch(() => {});
    }
  };

  const handleUndoDismiss = async (jobId: string) => {
    setHiddenJobIds((prev) => {
      const next = new Set(prev);
      next.delete(jobId);
      try {
        localStorage.setItem("smarthire_hidden_jobs", JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
    try {
      if (isLoggedIn) {
        await fetchApi(`/recommendations/feedback/${jobId}`, { method: "DELETE" });
      }
      setFeedbackBanner(null);
      fetchJobs(1, false);
    } catch {
      setFeedbackBanner(null);
      fetchJobs(1, false);
    }
  };

  const activeJob = jobs.find((j) => j.job_id === activeJobId) || jobs[0] || null;

  return (
    <div className="w-full bg-[#f4f6fa] min-h-screen flex flex-col font-sans">
      {/* ============================================================ */}
      {/* 1. HEADER BANNER TÌM KIẾM (NAVY BLUE - CHUẨN 100% ẢNH 1) */}
      {/* ============================================================ */}
      <section className="bg-[#183a82] text-white pt-6 pb-4 px-4 sm:px-6 lg:px-8 shadow-md relative z-30">
        <div className="max-w-7xl mx-auto space-y-3.5">
          {/* Main Search Bar Card */}
          <form
            ref={searchFormRef}
            onSubmit={(e) => {
              e.preventDefault();
              setOpenDropdown(null);
              fetchJobs();
            }}
            className="bg-white rounded-2xl p-1.5 shadow-xl flex flex-col md:flex-row items-center divide-y md:divide-y-0 md:divide-x divide-slate-200"
          >
            {/* Input Từ khóa */}
            <div className="flex items-center gap-2.5 px-4 py-2 w-full md:flex-1">
              <Search className="w-5 h-5 text-emerald-600 shrink-0" />
              <input
                type="text"
                placeholder="Từ khóa, chức danh hoặc công ty"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onFocus={() => setOpenDropdown(null)}
                className="w-full text-sm text-slate-800 placeholder:text-slate-400 bg-transparent focus:outline-hidden"
              />
            </div>

            {/* Custom Select 1: Địa điểm */}
            <div className="w-full md:w-56 shrink-0 relative p-1">
              <button
                type="button"
                onClick={() => {
                  setOpenDropdown(openDropdown === "location" ? null : "location");
                  setLocationSearch("");
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl transition-all cursor-pointer group text-left ${
                  openDropdown === "location"
                    ? "bg-emerald-50/80 ring-1 ring-emerald-500/30"
                    : "hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      selectedLocation !== "Tất cả địa điểm"
                        ? "text-emerald-600"
                        : "text-slate-400 group-hover:text-emerald-500"
                    }`}
                  />
                  <span
                    className={`text-xs sm:text-sm truncate ${
                      selectedLocation !== "Tất cả địa điểm"
                        ? "font-bold text-slate-900"
                        : "font-medium text-slate-700"
                    }`}
                  >
                    {selectedLocation}
                  </span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
                    openDropdown === "location" ? "rotate-180 text-emerald-600" : "group-hover:text-slate-600"
                  }`}
                />
              </button>

              {/* Dropdown Menu Địa điểm Phân Cấp (Hierarchical Cascading Drill-down) */}
              {openDropdown === "location" && (() => {
                const searchResults = locationSearch.trim() ? searchHanoiLocations(locationSearch) : null;

                return (
                  <div className="absolute top-[calc(100%+8px)] left-0 w-full min-w-[320px] sm:min-w-[370px] bg-white rounded-2xl shadow-2xl border border-slate-100 py-2.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                    {/* Header: Tiêu đề hoặc Nút Quay lại Drill-down */}
                    {activeDrillDistrict ? (
                      <div className="px-3 pb-2 pt-0.5 border-b border-slate-100 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setActiveDrillDistrict(null)}
                          className="flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-emerald-700 transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4 text-emerald-600" />
                          <span>Quay lại quận/huyện</span>
                        </button>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                          {activeDrillDistrict.wards.length} phường/xã
                        </span>
                      </div>
                    ) : (
                      <div className="px-3 pb-2 pt-0.5 border-b border-slate-100 flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-500 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-emerald-600" /> Khu vực Hà Nội
                        </span>
                        {selectedLocation !== "Tất cả địa điểm" && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLocation("Tất cả địa điểm");
                              setOpenDropdown(null);
                              setActiveDrillDistrict(null);
                            }}
                            className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 transition-colors cursor-pointer"
                          >
                            Đặt lại
                          </button>
                        )}
                      </div>
                    )}

                    {/* Search Input: Hỗ trợ tìm nhanh cả Quận, Huyện lẫn Phường, Xã */}
                    <div className="p-2">
                      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs focus-within:bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100 transition-all">
                        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <input
                          type="text"
                          placeholder={
                            activeDrillDistrict
                              ? `Tìm phường/xã thuộc ${activeDrillDistrict.name}...`
                              : "Tìm kiếm quận, huyện, thị xã, phường, xã..."
                          }
                          value={locationSearch}
                          onChange={(e) => setLocationSearch(e.target.value)}
                          className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden"
                          onClick={(e) => e.stopPropagation()}
                        />
                        {locationSearch && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setLocationSearch("");
                            }}
                            className="p-0.5 text-slate-400 hover:text-slate-600 rounded-full"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Danh sách phân cấp cuộn linh hoạt */}
                    <div className="max-h-72 overflow-y-auto px-2 space-y-2">
                      {/* TRƯỜNG HỢP 1: Có từ khóa tìm kiếm */}
                      {searchResults ? (
                        <div className="space-y-3">
                          {/* Phường / Xã trùng khớp */}
                          {searchResults.matchedWards.length > 0 && (
                            <div>
                              <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Phường / Xã khớp ({searchResults.matchedWards.length})
                              </div>
                              <div className="space-y-0.5">
                                {searchResults.matchedWards.slice(0, 20).map((w, idx) => {
                                  const isSelected = selectedLocation === w.fullLabel;
                                  return (
                                    <button
                                      key={`${w.fullLabel}-${idx}`}
                                      type="button"
                                      onClick={() => {
                                        setSelectedLocation(w.fullLabel);
                                        setOpenDropdown(null);
                                        setLocationSearch("");
                                        setActiveDrillDistrict(null);
                                      }}
                                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                        isSelected
                                          ? "bg-emerald-50 text-emerald-700 font-bold"
                                          : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                                      }`}
                                    >
                                      <div className="flex flex-col truncate">
                                        <span className="font-semibold text-slate-800">{w.wardName}</span>
                                        <span className="text-[10px] text-slate-400">{w.displayBreadcrumb}</span>
                                      </div>
                                      {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Quận / Huyện trùng khớp */}
                          {searchResults.matchedDistricts.length > 0 && (
                            <div>
                              <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Quận / Huyện / Thị xã khớp ({searchResults.matchedDistricts.length})
                              </div>
                              <div className="space-y-0.5">
                                {searchResults.matchedDistricts.map((dist) => {
                                  const isSelected = selectedLocation === dist.name;
                                  return (
                                    <div
                                      key={dist.id}
                                      className={`group flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-slate-50 transition-colors ${
                                        isSelected ? "bg-emerald-50/80" : ""
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedLocation(dist.name);
                                          setOpenDropdown(null);
                                          setLocationSearch("");
                                          setActiveDrillDistrict(null);
                                        }}
                                        className="flex-1 text-left px-1.5 py-0.5 text-xs flex items-center gap-2 cursor-pointer min-w-0"
                                      >
                                        <span
                                          className={`truncate ${
                                            isSelected
                                              ? "font-bold text-emerald-700"
                                              : "font-semibold text-slate-800 group-hover:text-emerald-700"
                                          }`}
                                        >
                                          {dist.prefix} {dist.name}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        title={`Xem ${dist.wards.length} phường/xã thuộc ${dist.name}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setActiveDrillDistrict(dist);
                                          setLocationSearch("");
                                        }}
                                        className="px-2 py-1 rounded-lg hover:bg-emerald-100/70 text-slate-400 hover:text-emerald-700 flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer shrink-0"
                                      >
                                        <span className="text-[10px] text-slate-400 group-hover:text-emerald-600">
                                          {dist.wards.length} xã/phường
                                        </span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {searchResults.matchedWards.length === 0 && searchResults.matchedDistricts.length === 0 && (
                            <div className="py-6 text-center text-xs text-slate-400">
                              Không tìm thấy địa điểm nào khớp với &quot;{locationSearch}&quot;.
                            </div>
                          )}
                        </div>
                      ) : activeDrillDistrict ? (
                        /* TRƯỜNG HỢP 2: Chế độ Drill-down xem Phường/Xã của Quận được chọn */
                        <div className="space-y-1">
                          {/* Option chọn toàn bộ Quận này */}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLocation(activeDrillDistrict.name);
                              setOpenDropdown(null);
                              setLocationSearch("");
                              setActiveDrillDistrict(null);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer border border-emerald-100/70 ${
                              selectedLocation === activeDrillDistrict.name
                                ? "bg-emerald-50 text-emerald-700 font-bold"
                                : "bg-emerald-50/30 text-emerald-800 hover:bg-emerald-50 font-semibold"
                            }`}
                          >
                            <span className="truncate flex items-center gap-1.5">
                              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                              Tất cả {activeDrillDistrict.prefix} {activeDrillDistrict.name}
                            </span>
                            {selectedLocation === activeDrillDistrict.name && (
                              <Check className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />
                            )}
                          </button>

                          <div className="px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Danh sách Phường / Xã trực thuộc
                          </div>

                          <div className="space-y-0.5">
                            {activeDrillDistrict.wards.map((ward) => {
                              const fullLoc = `${activeDrillDistrict.name} - ${ward}`;
                              const isSelected = selectedLocation === fullLoc;
                              return (
                                <button
                                  key={ward}
                                  type="button"
                                  onClick={() => {
                                    setSelectedLocation(fullLoc);
                                    setOpenDropdown(null);
                                    setLocationSearch("");
                                    setActiveDrillDistrict(null);
                                  }}
                                  className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                    isSelected
                                      ? "bg-emerald-50 text-emerald-700 font-bold"
                                      : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium"
                                  }`}
                                >
                                  <div className="flex items-center gap-2 truncate">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                                    <span className="truncate">{ward}</span>
                                  </div>
                                  {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        /* TRƯỜNG HỢP 3: Cấp 1 - Danh sách nhóm Quận, Thị xã, Huyện */
                        <div className="space-y-3">
                          {/* Option Tất cả địa điểm */}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLocation("Tất cả địa điểm");
                              setOpenDropdown(null);
                              setLocationSearch("");
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer ${
                              selectedLocation === "Tất cả địa điểm"
                                ? "bg-emerald-50 text-emerald-700 font-bold"
                                : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-semibold"
                            }`}
                          >
                            <span className="truncate">Tất cả địa điểm (Toàn Hà Nội)</span>
                            {selectedLocation === "Tất cả địa điểm" && (
                              <Check className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />
                            )}
                          </button>

                          {/* 3 Nhóm Hành Chính: 12 Quận, 1 Thị Xã, 17 Huyện */}
                          {HANOI_ADMINISTRATIVE_GROUPS.map((group) => (
                            <div key={group.key} className="space-y-1">
                              <div className="px-2 pt-1.5 pb-0.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                <span>{group.label}</span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-500 font-normal">
                                  {group.districts.length}
                                </span>
                              </div>

                              <div className="space-y-0.5">
                                {group.districts.map((dist) => {
                                  const isSelected = selectedLocation === dist.name;
                                  const isWardSelected = selectedLocation.startsWith(`${dist.name} - `);
                                  return (
                                    <div
                                      key={dist.id}
                                      className={`group flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-slate-50 transition-colors ${
                                        isSelected || isWardSelected ? "bg-emerald-50/80" : ""
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedLocation(dist.name);
                                          setOpenDropdown(null);
                                          setLocationSearch("");
                                        }}
                                        className="flex-1 text-left px-1.5 py-0.5 text-xs flex items-center gap-2 cursor-pointer min-w-0"
                                      >
                                        <span
                                          className={`truncate ${
                                            isSelected || isWardSelected
                                              ? "font-bold text-emerald-700"
                                              : "font-medium text-slate-800 group-hover:text-emerald-700"
                                          }`}
                                        >
                                          {dist.name}
                                        </span>
                                      </button>

                                      <button
                                        type="button"
                                        title={`Xem ${dist.wards.length} phường/xã thuộc ${dist.name}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setActiveDrillDistrict(dist);
                                        }}
                                        className="px-2 py-1 rounded-lg hover:bg-emerald-100/70 text-slate-400 hover:text-emerald-700 flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer shrink-0"
                                      >
                                        <span className="hidden sm:inline text-[10px] text-slate-400 group-hover:text-emerald-600">
                                          {dist.wards.length} xã/phường
                                        </span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Custom Select 2: Ngành nghề */}
            <div className="w-full md:w-64 shrink-0 relative p-1">
              <button
                type="button"
                onClick={() => {
                  setOpenDropdown(openDropdown === "category" ? null : "category");
                  setCategorySearch("");
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl transition-all cursor-pointer group text-left ${
                  openDropdown === "category"
                    ? "bg-emerald-50/80 ring-1 ring-emerald-500/30"
                    : "hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Briefcase
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      selectedCategory !== "Tất cả ngành nghề"
                        ? "text-emerald-600"
                        : "text-slate-400 group-hover:text-emerald-500"
                    }`}
                  />
                  <span
                    className={`text-xs sm:text-sm truncate ${
                      selectedCategory !== "Tất cả ngành nghề"
                        ? "font-bold text-slate-900"
                        : "font-medium text-slate-700"
                    }`}
                  >
                    {selectedCategory}
                  </span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
                    openDropdown === "category" ? "rotate-180 text-emerald-600" : "group-hover:text-slate-600"
                  }`}
                />
              </button>

              {/* Dropdown Menu Ngành nghề */}
              {openDropdown === "category" && (
                <div className="absolute top-[calc(100%+8px)] left-0 md:right-0 md:left-auto lg:left-0 lg:right-auto w-full min-w-[280px] sm:min-w-[320px] bg-white rounded-2xl shadow-2xl border border-slate-100 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3 pb-2 pt-1 border-b border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-500 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-emerald-600" /> Ngành nghề & Vị trí
                    </span>
                    {selectedCategory !== "Tất cả ngành nghề" && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory("Tất cả ngành nghề");
                          setOpenDropdown(null);
                        }}
                        className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 transition-colors cursor-pointer"
                      >
                        Đặt lại
                      </button>
                    )}
                  </div>

                  <div className="p-2">
                    <div className="flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs focus-within:bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100 transition-all">
                      <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <input
                        type="text"
                        placeholder="Tìm nhanh ngành nghề..."
                        value={categorySearch}
                        onChange={(e) => setCategorySearch(e.target.value)}
                        className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden"
                        onClick={(e) => e.stopPropagation()}
                      />
                      {categorySearch && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCategorySearch("");
                          }}
                          className="p-0.5 text-slate-400 hover:text-slate-600 rounded-full"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-64 overflow-y-auto px-1.5 space-y-0.5">
                    {CATEGORIES.filter((c) =>
                      c.toLowerCase().includes(categorySearch.trim().toLowerCase())
                    ).map((c) => {
                      const isSelected = selectedCategory === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setSelectedCategory(c);
                            setOpenDropdown(null);
                            setCategorySearch("");
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs sm:text-sm flex items-center justify-between transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-emerald-50 text-emerald-700 font-bold"
                              : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium"
                          }`}
                        >
                          <span className="truncate">{c}</span>
                          {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Nút Xanh Lá: TÌM VIỆC */}
            <div className="w-full md:w-auto p-1">
              <button
                type="submit"
                className="w-full md:w-auto px-8 py-3 rounded-xl bg-[#00b14f] hover:bg-[#009b45] text-white text-sm font-black tracking-wide uppercase shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                TÌM VIỆC
              </button>
            </div>
          </form>

          {/* Quick Filter Dropdowns Row (Chuẩn Ảnh 1) */}
          <div
            ref={filterBarRef}
            className="flex flex-wrap items-center gap-2 pt-1 text-xs select-none"
          >
            {/* 1. Tất cả thời gian */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "time" ? null : "time")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                  selectedTime !== "Tất cả thời gian"
                    ? "bg-[#0e2759] border-emerald-400 text-emerald-300"
                    : "bg-[#25468f] border-[#385cae] text-white hover:bg-[#2e529f]"
                }`}
              >
                <span>{selectedTime}</span>
                <ChevronDown className="w-3 h-3 text-slate-300" />
              </button>
              {openDropdown === "time" && (
                <div className="absolute top-full left-0 mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-50 text-slate-800">
                  {TIME_OPTIONS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setSelectedTime(t);
                        setOpenDropdown(null);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-xs hover:bg-emerald-50 hover:text-emerald-700 transition-colors ${
                        selectedTime === t ? "font-bold text-emerald-600 bg-emerald-50/50" : ""
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Tất cả loại hình */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "work_mode" ? null : "work_mode")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                  selectedWorkMode !== "Tất cả loại hình"
                    ? "bg-[#0e2759] border-emerald-400 text-emerald-300"
                    : "bg-[#25468f] border-[#385cae] text-white hover:bg-[#2e529f]"
                }`}
              >
                <span>{selectedWorkMode}</span>
                <ChevronDown className="w-3 h-3 text-slate-300" />
              </button>
              {openDropdown === "work_mode" && (
                <div className="absolute top-full left-0 mt-1.5 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-50 text-slate-800">
                  {WORK_MODE_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setSelectedWorkMode(m);
                        setOpenDropdown(null);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-xs hover:bg-emerald-50 hover:text-emerald-700 transition-colors ${
                        selectedWorkMode === m ? "font-bold text-emerald-600 bg-emerald-50/50" : ""
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3. Mức lương (Dropdown mở như trong Ảnh 1) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "salary" ? null : "salary")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                  selectedSalary !== "Mức lương"
                    ? "bg-[#0e2759] border-emerald-400 text-emerald-300"
                    : "bg-[#25468f] border-[#385cae] text-white hover:bg-[#2e529f]"
                }`}
              >
                <span>{selectedSalary}</span>
                <ChevronDown className="w-3 h-3 text-slate-300" />
              </button>
              {openDropdown === "salary" && (
                <div className="absolute top-full left-0 mt-1.5 w-44 bg-white rounded-xl shadow-2xl border border-slate-100 py-1.5 z-50 text-slate-800 animate-in fade-in zoom-in-95 duration-100">
                  {SALARY_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        setSelectedSalary(opt.label);
                        setOpenDropdown(null);
                      }}
                      className={`w-full text-left px-3.5 py-2 text-xs hover:bg-emerald-50 hover:text-emerald-700 transition-colors ${
                        selectedSalary === opt.label ? "font-bold text-emerald-600 bg-emerald-50/60" : "text-slate-700"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Tất cả cấp bậc */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "level" ? null : "level")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                  selectedLevel !== "Tất cả cấp bậc"
                    ? "bg-[#0e2759] border-emerald-400 text-emerald-300"
                    : "bg-[#25468f] border-[#385cae] text-white hover:bg-[#2e529f]"
                }`}
              >
                <span>{selectedLevel}</span>
                <ChevronDown className="w-3 h-3 text-slate-300" />
              </button>
              {openDropdown === "level" && (
                <div className="absolute top-full left-0 mt-1.5 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-50 text-slate-800">
                  {LEVEL_OPTIONS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        setSelectedLevel(lvl);
                        setOpenDropdown(null);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-xs hover:bg-emerald-50 hover:text-emerald-700 transition-colors ${
                        selectedLevel === lvl ? "font-bold text-emerald-600 bg-emerald-50/50" : ""
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 5. Tất cả kinh nghiệm */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "exp" ? null : "exp")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                  selectedExperience !== "Tất cả kinh nghiệm"
                    ? "bg-[#0e2759] border-emerald-400 text-emerald-300"
                    : "bg-[#25468f] border-[#385cae] text-white hover:bg-[#2e529f]"
                }`}
              >
                <span>{selectedExperience}</span>
                <ChevronDown className="w-3 h-3 text-slate-300" />
              </button>
              {openDropdown === "exp" && (
                <div className="absolute top-full left-0 mt-1.5 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-50 text-slate-800">
                  {EXPERIENCE_OPTIONS.map((e) => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => {
                        setSelectedExperience(e);
                        setOpenDropdown(null);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-xs hover:bg-emerald-50 hover:text-emerald-700 transition-colors ${
                        selectedExperience === e ? "font-bold text-emerald-600 bg-emerald-50/50" : ""
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 6. Tất cả loại tin */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "post_type" ? null : "post_type")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                  selectedPostType !== "Tất cả loại tin"
                    ? "bg-[#0e2759] border-emerald-400 text-emerald-300"
                    : "bg-[#25468f] border-[#385cae] text-white hover:bg-[#2e529f]"
                }`}
              >
                <span>{selectedPostType}</span>
                <ChevronDown className="w-3 h-3 text-slate-300" />
              </button>
              {openDropdown === "post_type" && (
                <div className="absolute top-full left-0 mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-50 text-slate-800">
                  {POST_TYPE_OPTIONS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setSelectedPostType(p);
                        setOpenDropdown(null);
                      }}
                      className={`w-full text-left px-3.5 py-1.5 text-xs hover:bg-emerald-50 hover:text-emerald-700 transition-colors ${
                        selectedPostType === p ? "font-bold text-emerald-600 bg-emerald-50/50" : ""
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 7. Nút Xóa lọc */}
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-3.5 py-1.5 rounded-lg border border-[#385cae] text-slate-200 hover:text-white hover:border-white text-xs font-medium transition-colors"
            >
              Xóa lọc
            </button>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. NỘI DUNG CHÍNH (MASTER-DETAIL SPLIT-VIEW CHUẨN 100% ẢNH 1) */}
      {/* ============================================================ */}
      {activeTab !== "all" && authChecked && !isLoggedIn ? (
        <main className="max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-16 flex-1 flex items-center justify-center">
          <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-7 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-emerald-600">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-extrabold text-slate-900">
                {activeTab === "saved" ? "Đăng nhập để xem Việc làm đã lưu" : "Đăng nhập để xem Việc làm phù hợp"}
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {activeTab === "saved"
                  ? "Vui lòng đăng nhập tài khoản Ứng viên để xem lại danh sách các tin tuyển dụng bạn đã lưu."
                  : "Vui lòng đăng nhập để hệ thống AI phân tích CV và đề xuất những việc làm phù hợp nhất với bạn."}
              </p>
            </div>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPendingAction(null);
                  setIsAuthModalOpen(true);
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập ngay</span>
              </button>
              <Link
                href="/jobs"
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center transition-all"
              >
                Xem tất cả việc làm
              </Link>
            </div>
          </div>
        </main>
      ) : (
      <main className="max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-5 flex-1 flex flex-col">
        {/* Tiêu đề & Thanh CV nguồn + Thông báo trạng thái */}
        <div className="mb-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-slate-800">
              {activeTab === "saved"
                ? "Việc làm đã lưu"
                : activeTab === "recommended"
                ? "Việc làm phù hợp với bạn"
                : "Tìm việc làm IT tại Hà Nội"}{" "}
              <span className="text-slate-500 font-normal">
                ({(activeTab === "recommended" ? jobs.length : Math.max(totalJobs, jobs.length)).toLocaleString()} việc)
              </span>
            </h2>

            {activeTab === "recommended" && recMeta && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {recMeta.source_cv_title ? (
                  <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-emerald-900 shadow-xs">
                    <span className="text-amber-500 font-bold">⭐ CV Chính:</span>
                    <span className="font-bold text-slate-800 max-w-[200px] truncate" title={recMeta.source_cv_title}>
                      {recMeta.source_cv_title}
                    </span>
                    <Link
                      href="/cv-builder/manage"
                      className="text-emerald-700 hover:text-emerald-800 underline font-semibold ml-1 shrink-0"
                    >
                      Đổi CV Chính
                    </Link>
                  </div>
                ) : (
                  <Link
                    href="/cv-builder/manage"
                    className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 text-amber-800 hover:bg-amber-100 font-semibold shadow-xs transition-colors"
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Chưa có CV Chính - Cài đặt ngay</span>
                  </Link>
                )}
                <label className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 cursor-pointer select-none shadow-xs">
                  <input
                    type="checkbox"
                    checked={excludeApplied}
                    onChange={(e) => setExcludeApplied(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Ẩn việc đã ứng tuyển</span>
                </label>
              </div>
            )}
          </div>

          {activeTab === "recommended" && (recMeta?.cv_status === "NO_CV" || recMeta?.cv_status === "NO_PRIMARY_CV") ? (
            <div className="p-3.5 px-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    {recMeta?.cv_status === "NO_PRIMARY_CV"
                      ? "Bạn chưa cài đặt CV Chính để hệ thống tính Việc làm phù hợp"
                      : "Bạn chưa có CV trên hệ thống để AI đối soát điểm phù hợp"}
                  </p>
                  <p className="text-amber-800 mt-0.5">
                    {recMeta?.cv_status === "NO_PRIMARY_CV"
                      ? "Tính năng Việc làm phù hợp chỉ đối soát với CV Chính của bạn. Vui lòng chọn một CV làm CV Chính tại trang Quản lý CV."
                      : "Hệ thống chỉ hiển thị các công việc có tỷ lệ phù hợp trên 70%. Hãy tạo hoặc tải CV lên để nhận gợi ý việc làm phù hợp nhất với bạn."}
                  </p>
                </div>
              </div>
              <Link
                href="/cv-builder/manage"
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors shrink-0"
              >
                {recMeta?.cv_status === "NO_PRIMARY_CV" ? "Cài đặt CV Chính ngay" : "Tạo / Tải CV ngay"}
              </Link>
            </div>
          ) : activeTab === "recommended" && recMeta?.tampered_warning ? (
            <div className="p-2.5 px-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                {recMeta.tampered_warning}
              </span>
              <Link href="/cv-builder/manage" className="font-bold underline hover:text-amber-700 shrink-0">
                Quản lý CV
              </Link>
            </div>
          ) : activeTab === "recommended" && recMeta?.cv_status === "SPARSE_CV" ? (
            <div className="p-2.5 px-4 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-center justify-between gap-2">
              <span>
                CV hiện tại còn ít thông tin kỹ năng/kinh nghiệm nên độ chính xác gợi ý bị giới hạn. Hãy bổ sung kỹ năng chuyên môn để AI gợi ý chuẩn hơn.
              </span>
              <Link href="/cv-builder/manage" className="font-bold underline hover:text-sky-700 shrink-0">
                Cập nhật CV
              </Link>
            </div>
          ) : (
            <div className="p-2.5 px-4 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-900 text-xs flex items-center justify-between gap-2">
              <p>
                {activeTab === "recommended"
                  ? "Đang lọc chỉ hiển thị các việc làm có độ phù hợp trên 70% với CV của bạn. Muốn mở rộng thêm cơ hội, hãy cập nhật CV "
                  : "Nếu việc làm chưa phù hợp với bạn, vui lòng cập nhật CV tìm việc của bạn "}
                <Link href="/cv-builder/manage" className="font-bold underline hover:text-amber-700">
                  tại đây
                </Link>
              </p>
            </div>
          )}

          {feedbackBanner && (
            <div className="p-2.5 px-4 rounded-xl bg-slate-800 text-white text-xs flex items-center justify-between gap-3">
              <span>Đã ẩn tin &ldquo;{feedbackBanner.title}&rdquo; khỏi danh sách việc làm của bạn.</span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => handleUndoDismiss(feedbackBanner.jobId)}
                  className="inline-flex items-center gap-1 font-bold text-emerald-400 hover:text-emerald-300"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Hoàn tác
                </button>
                <button
                  type="button"
                  onClick={() => setFeedbackBanner(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bố cục 2 cột Master - Detail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1 items-start">
          {/* ========================================================== */}
          {/* CỘT TRÁI: DANH SÁCH THẺ VIỆC LÀM (MASTER LIST - 5 COLS)    */}
          {/* ========================================================== */}
          <div className="lg:col-span-5 space-y-3 max-h-[820px] overflow-y-auto pr-1">
            {loading ? (
              <div className="py-16 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 text-xs">
                Đang tìm việc làm IT phù hợp với bạn...
              </div>
            ) : jobs.length === 0 ? (
              <div className="py-16 text-center bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
                <Briefcase className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="font-bold text-sm text-slate-800">
                  {activeTab === "recommended"
                    ? "Chưa có công việc nào phù hợp trên 70%"
                    : "Không tìm thấy việc làm phù hợp"}
                </h3>
                <p className="text-xs text-slate-500">
                  {activeTab === "recommended"
                    ? "Hệ thống chỉ hiển thị việc làm đạt tỷ lệ phù hợp trên 70% với CV đã chọn. Hãy thử đổi CV khác, xóa bộ lọc hoặc bổ sung kỹ năng trong CV."
                    : "Hãy thử mở rộng bộ lọc hoặc xóa lọc để xem thêm việc làm."}
                </p>
              </div>
            ) : (
              jobs.map((job) => {
                const isActive = activeJobId === job.job_id;
                const isSaved = savedJobIds.has(job.job_id);
                const isApplied = appliedJobIds.has(String(job.job_id)) || Boolean(job.is_applied);
                const isViewed = viewedJobIds.has(String(job.job_id));
                const isMenuOpen = openCardMenuJobId === job.job_id;

                return (
                  <div
                    key={job.job_id}
                    onClick={() => handleSelectJobCard(job.job_id)}
                    className={`bg-white rounded-2xl p-4 border transition-all cursor-pointer relative group ${
                      isMenuOpen ? "z-30" : ""
                    } ${
                      isActive
                        ? "border-emerald-500 shadow-md ring-1 ring-emerald-500/30"
                        : "border-slate-200 hover:border-slate-300 hover:shadow-xs"
                    }`}
                  >
                    {/* Badge UP màu cam & Menu ... góc phải (Chuẩn ảnh mẫu) */}
                    <div className="flex items-center justify-between mb-2">
                      <span className="px-1.5 py-0.5 rounded-sm bg-[#ff7a00] text-white text-[9px] font-black uppercase tracking-wider">
                        UP
                      </span>
                      <div className="relative" data-card-menu>
                        <button
                          type="button"
                          aria-label="Tùy chọn tin tuyển dụng"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenCardMenuJobId((prev) => (prev === job.job_id ? null : job.job_id));
                          }}
                          className={`p-1 rounded-md transition-colors cursor-pointer ${
                            isMenuOpen
                              ? "bg-slate-100 text-slate-800"
                              : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>

                        {isMenuOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 top-full mt-1 w-40 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1.5 z-40 animate-in fade-in zoom-in-95 duration-150"
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                setOpenCardMenuJobId(null);
                                handleTriggerSave(job.job_id, job, e);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                            >
                              <Bookmark
                                className={`w-4 h-4 shrink-0 ${
                                  isSaved ? "text-amber-500 fill-amber-500" : "text-slate-500"
                                }`}
                              />
                              <span>{isSaved ? "Bỏ lưu việc" : "Lưu việc"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleHideJob(job, e)}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-[#00b14f] hover:bg-emerald-50/70 flex items-center gap-2.5 transition-colors cursor-pointer"
                            >
                              <Ban className="w-4 h-4 shrink-0 text-[#00b14f]" />
                              <span>Ẩn việc</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Tiêu đề & Công ty */}
                    <div className="flex items-start gap-3">
                      {/* Logo công ty */}
                      <div className="w-12 h-12 rounded-xl border border-slate-100 bg-white shadow-xs p-1 flex items-center justify-center shrink-0 overflow-hidden">
                        {job.company_logo ? (
                          <img
                            src={job.company_logo}
                            alt={job.company_name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <Building2 className="w-6 h-6 text-slate-400" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-sm text-slate-900 group-hover:text-emerald-600 transition-colors line-clamp-1">
                          {job.title}
                        </h3>
                        <p className="text-xs text-slate-600 truncate mt-0.5 font-medium">
                          {job.company_name}
                        </p>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                          <span>{job.district_hanoi || "Hà Nội"}</span>
                        </div>
                      </div>
                    </div>

                    {/* Badge Lương & Độ phù hợp */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-semibold">
                        {job.salary_min && job.salary_max
                          ? `${job.salary_min}tr - ${job.salary_max}tr`
                          : job.salary_min
                          ? `Từ ${job.salary_min} triệu`
                          : "Thỏa thuận"}
                      </span>
                      {typeof job.match_percentage === "number" && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-bold flex items-center gap-1 ${
                            job.match_percentage >= 75
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : job.match_percentage >= 50
                              ? "bg-sky-50 text-sky-700 border border-sky-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          Phù hợp {Math.round(job.match_percentage)}%
                        </span>
                      )}
                      {job.is_applied && (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] font-bold">
                          Đã ứng tuyển
                        </span>
                      )}
                    </div>

                    {/* Kỹ năng nổi bật khớp CV + Lý do 1 dòng (XAI) */}
                    {Array.isArray(job.matched_skills) && job.matched_skills.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {job.matched_skills.slice(0, 3).map((sk: string) => (
                          <span
                            key={sk}
                            className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[10px] font-semibold"
                          >
                            ✓ {sk}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Mô tả tóm tắt / Lý do gợi ý */}
                    <div className="mt-2 text-[11px] text-slate-600 space-y-1 line-clamp-2">
                      {activeTab === "recommended" && job.match_reason ? (
                        <p className="text-slate-700 font-medium">{job.match_reason}</p>
                      ) : (
                        <p>• {job.description?.slice(0, 110) || "Phát triển và tối ưu ứng dụng CNTT hiệu năng cao..."}</p>
                      )}
                    </div>

                    {/* Hạn nộp + Trạng thái Đã xem / Đã ứng tuyển + Nút phản hồi & Lưu */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                        {job.is_expired ? (
                          <span className="text-rose-600 font-bold flex items-center gap-1">
                            <Clock className="w-3 h-3 text-rose-500" />
                            Hạn nộp: {job.deadline || "Đã hết hạn"} (Hết hạn)
                          </span>
                        ) : (
                          <span>{job.deadline ? `Hạn nộp: ${job.deadline}` : "Tuyển liên tục"}</span>
                        )}

                        {isApplied ? (
                          <span className="inline-flex items-center gap-1.5 text-[#00b14f] font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#00b14f] shrink-0" />
                            Đã ứng tuyển
                          </span>
                        ) : isViewed ? (
                          <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full border border-slate-400 shrink-0" />
                            Đã xem
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        {activeTab === "recommended" && (
                          <>
                            <button
                              type="button"
                              title="Gợi ý chuẩn"
                              onClick={(e) => handleSendFeedback(job.job_id, "THUMBS_UP", undefined, job.title, e)}
                              className={`p-1 rounded hover:bg-emerald-50 transition-colors ${
                                job.user_feedback === "THUMBS_UP" ? "text-emerald-600" : "text-slate-400 hover:text-emerald-600"
                              }`}
                            >
                              <ThumbsUp className={`w-3.5 h-3.5 ${job.user_feedback === "THUMBS_UP" ? "fill-emerald-100" : ""}`} />
                            </button>
                            <button
                              type="button"
                              title="Không quan tâm / Ẩn tin này"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveJobId(job.job_id);
                                setDismissTargetJob(job);
                              }}
                              className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-500 transition-colors"
                            >
                              <EyeOff className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleTriggerSave(job.job_id, job, e)}
                          className={`hover:text-rose-500 transition-colors ${
                            isSaved ? "text-rose-500 font-bold" : ""
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${isSaved ? "fill-rose-500" : ""}`} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {!loading && jobs.length > 0 && hasMore && (
              <div className="pt-2 pb-4 flex justify-center">
                <button
                  type="button"
                  onClick={handleLoadMoreJobs}
                  disabled={loadingMore}
                  className="w-full py-2.5 px-4 rounded-xl border border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-700 font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed shadow-xs"
                >
                  {loadingMore ? (
                    <>
                      <span className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                      Đang tải thêm việc làm...
                    </>
                  ) : (
                    <>
                      Xem thêm việc làm
                      {totalJobs > jobs.length && activeTab !== "recommended" && (
                        <span className="text-xs font-normal text-emerald-600">
                          (còn {(totalJobs - jobs.length).toLocaleString()} việc)
                        </span>
                      )}
                    </>
                  )}
                </button>
              </div>
            )}

            {!loading && jobs.length > PAGE_SIZE && !hasMore && (
              <p className="text-center text-xs text-slate-400 py-3">
                Đã hiển thị tất cả {jobs.length.toLocaleString()} việc làm
              </p>
            )}
          </div>

          {/* ========================================================== */}
          {/* CỘT PHẢI: CHI TIẾT CÔNG VIỆC (DETAIL VIEW - 7 COLS)        */}
          {/* ========================================================== */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs sticky top-20 max-h-[820px] overflow-y-auto space-y-6">
            {activeJob ? (
              <>
                {/* 1. Header chi tiết công việc (Chuẩn Ảnh 1) */}
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
                  <div className="space-y-3 flex-1">
                    <h1 className="text-xl font-bold text-slate-900 leading-snug">
                      {activeJob.title}
                    </h1>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Nút to màu cam: ỨNG TUYỂN */}
                      {!activeJob.is_expired ? (
                        <button
                          type="button"
                          onClick={() => handleTriggerApply(activeJob)}
                          className="px-8 py-2.5 rounded-xl bg-[#ff9900] hover:bg-[#e68a00] text-white text-sm font-bold shadow-xs transition-transform hover:scale-[1.02] cursor-pointer"
                        >
                          {appliedJobIds.has(String(activeJob.job_id)) || activeJob.is_applied
                            ? "Ứng tuyển lại"
                            : "Ứng tuyển"}
                        </button>
                      ) : (
                        <div className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-500 text-sm font-semibold flex items-center gap-2 border border-slate-200">
                          <Clock className="w-4 h-4 text-slate-400" />
                          <span>Đã hết hạn ứng tuyển</span>
                        </div>
                      )}

                      {/* Nút Lưu việc */}
                      <button
                        type="button"
                        onClick={() => handleTriggerSave(activeJob.job_id, activeJob)}
                        className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors flex items-center gap-1.5"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            savedJobIds.has(activeJob.job_id)
                              ? "fill-rose-500 text-rose-500"
                              : "text-slate-400"
                          }`}
                        />
                        <span>Lưu việc</span>
                      </button>

                      {activeTab === "recommended" && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleSendFeedback(activeJob.job_id, "THUMBS_UP", undefined, activeJob.title)
                            }
                            className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-colors ${
                              activeJob.user_feedback === "THUMBS_UP"
                                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                                : "border-slate-200 text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span>Phù hợp</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDismissTargetJob(
                                dismissTargetJob?.job_id === activeJob.job_id ? null : activeJob
                              )
                            }
                            className="px-3 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-xs font-semibold flex items-center gap-1 transition-colors"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                            <span>Không quan tâm</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {activeTab === "recommended" && dismissTargetJob?.job_id === activeJob.job_id && (
                      <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 text-xs space-y-2">
                        <div className="flex items-center justify-between font-semibold text-rose-900">
                          <span>Chọn lý do để hệ thống lọc tốt hơn lần sau:</span>
                          <button
                            type="button"
                            onClick={() => setDismissTargetJob(null)}
                            className="text-rose-500 hover:text-rose-700"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {["WRONG_SKILLS", "WRONG_LEVEL", "LOW_SALARY", "FAR_LOCATION"].map((code) => {
                            const labelMap: Record<string, string> = {
                              WRONG_SKILLS: "Không đúng kỹ năng",
                              WRONG_LEVEL: "Sai cấp bậc",
                              LOW_SALARY: "Lương chưa phù hợp",
                              FAR_LOCATION: "Địa điểm xa",
                            };
                            return (
                              <button
                                key={code}
                                type="button"
                                onClick={() =>
                                  handleSendFeedback(activeJob.job_id, "DISMISS", code, activeJob.title)
                                }
                                className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-600 hover:text-white font-medium transition-colors"
                              >
                                {labelMap[code]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <Link
                        href={`/jobs/${activeJob.job_id}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:underline"
                      >
                        <span>Xem chi tiết công việc</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Logo công ty to nằm bên phải */}
                  <div className="w-24 h-24 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs shrink-0 flex items-center justify-center overflow-hidden">
                    {activeJob.company_logo ? (
                      <img
                        src={activeJob.company_logo}
                        alt={activeJob.company_name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Building2 className="w-10 h-10 text-slate-400" />
                    )}
                  </div>
                </div>

                {/* 2. Khung kết nối OMess Nhà tuyển dụng (Chuẩn 100% Ảnh 1) */}
                <div className="p-3.5 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/40 flex items-center justify-between gap-4">
                  <div className="text-xs text-slate-700 leading-relaxed">
                    Kết nối với Nhà tuyển dụng để tìm hiểu thêm thông tin và gia tăng cơ hội trúng tuyển
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
                      if (!token) {
                        setIsAuthModalOpen(true);
                        return;
                      }
                      try {
                        const res = await fetchApi("/messages/conversations/start", {
                          method: "POST",
                          body: JSON.stringify({ job_id: activeJob.job_id }),
                        });
                        const convId = res?.data?.conversation?.id;
                        window.location.href = convId ? `/messages?conversation=${convId}` : "/messages";
                      } catch (err: any) {
                        alert(err?.message || "Không thể kết nối hộp thư OMess. Vui lòng thử lại.");
                      }
                    }}
                    className="px-5 py-2 rounded-xl border-2 border-blue-500 text-blue-600 hover:bg-blue-50 font-bold text-xs transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>OMess</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  </button>
                </div>

                {/* 3. Lưới 4 thông tin tóm tắt (Thu nhập, Loại hình, Hạn nộp, Kinh nghiệm) */}
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div className="flex items-center gap-2.5">
                    <DollarSign className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="text-slate-400">Thu nhập: </span>
                      <strong className="text-slate-800">
                        {activeJob.salary_min && activeJob.salary_max
                          ? `${activeJob.salary_min}tr - ${activeJob.salary_max}tr`
                          : activeJob.salary_min
                          ? `Từ ${activeJob.salary_min} triệu`
                          : "Thỏa thuận"}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <User className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="text-slate-400">Chức vụ: </span>
                      <strong className="text-slate-800">{activeJob.level || "Nhân viên"}</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Briefcase className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="text-slate-400">Loại hình: </span>
                      <strong className="text-slate-800">{activeJob.employment_type || activeJob.work_mode || "Toàn thời gian"}</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="text-slate-400">Kinh nghiệm: </span>
                      <strong className="text-slate-800">
                        {activeJob.min_experience_years === 0
                          ? "Không yêu cầu"
                          : activeJob.min_experience_years
                          ? `${activeJob.min_experience_years} năm`
                          : "Không yêu cầu"}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* 3b. Thẻ Phân tích AI độ phù hợp (chỉ hiển thị ở tab Việc làm phù hợp khi có điểm) */}
                {activeTab === "recommended" && typeof activeJob.match_percentage === "number" && (
                  <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-emerald-600" />
                        <span className="text-xs font-bold text-emerald-900">
                          Phân tích mức độ phù hợp AI: {Math.round(activeJob.match_percentage)}%
                        </span>
                      </div>
                      {activeJob.deadline && (
                        <span className="text-[11px] font-medium text-slate-600 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Hạn nộp: {activeJob.deadline}
                        </span>
                      )}
                    </div>
                    {activeJob.match_reason && (
                      <p className="text-xs text-emerald-950 font-medium">{activeJob.match_reason}</p>
                    )}
                    {activeJob.score_breakdown && Object.keys(activeJob.score_breakdown).length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1 text-[11px]">
                        {[
                          { k: "skill", label: "Kỹ năng" },
                          { k: "semantic", label: "Ngữ nghĩa" },
                          { k: "experience", label: "Kinh nghiệm" },
                          { k: "seniority", label: "Cấp bậc" },
                          { k: "location", label: "Địa điểm" },
                          { k: "education", label: "Học vấn" },
                        ].map((dim) => (
                          <div key={dim.k} className="bg-white/90 rounded-lg px-2 py-1 border border-emerald-100 text-center">
                            <div className="text-[10px] text-slate-500">{dim.label}</div>
                            <div className="font-bold text-emerald-700">
                              {Math.round(Number(activeJob.score_breakdown?.[dim.k] || 0))}%
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 4. Tags kỹ năng (nổi bật kỹ năng trùng khớp CV) */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(activeJob.must_have_skills || ["CNTT", "Kỹ năng lập trình", "Giao tiếp"]).map(
                    (s: string) => {
                      const isMatched =
                        Array.isArray(activeJob.matched_skills) &&
                        activeJob.matched_skills.some(
                          (ms: string) => ms.toLowerCase() === s.toLowerCase()
                        );
                      return (
                        <span
                          key={s}
                          className={`px-2.5 py-1 rounded-full text-[11px] ${
                            isMatched
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold"
                              : "bg-slate-100 text-slate-700 font-medium"
                          }`}
                        >
                          {isMatched ? `✓ ${s}` : s}
                        </span>
                      );
                    }
                  )}
                </div>

                {/* 5. Mô tả chi tiết công việc */}
                <div className="space-y-4 pt-3 border-t border-slate-100 text-xs leading-relaxed text-slate-700">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 mb-2">Mô tả công việc</h4>
                    <div className="whitespace-pre-line space-y-1">
                      {activeJob.description || (
                        <>
                          <p>Chúng tôi đang tìm kiếm đồng đội nhiệt huyết và tư duy linh hoạt, sáng tạo.</p>
                          <p>• Nghiên cứu thị trường, đối thủ và chủ đề chuyên môn.</p>
                          <p>• Triển khai kế hoạch phát triển hệ thống và tính năng mới.</p>
                          <p>• Phối hợp chặt chẽ với team kỹ thuật để tối ưu hóa hiệu năng sản phẩm.</p>
                        </>
                      )}
                    </div>
                  </div>

                  {activeJob.requirements && (
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 mb-2">Yêu cầu ứng viên</h4>
                      <div className="whitespace-pre-line space-y-1">
                        {activeJob.requirements}
                      </div>
                    </div>
                  )}

                  {activeJob.benefits && (
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 mb-2">Quyền lợi được hưởng</h4>
                      <div className="whitespace-pre-line space-y-1">
                        {activeJob.benefits}
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="py-20 text-center text-slate-400">
                Vui lòng chọn một công việc từ danh sách bên trái để xem chi tiết.
              </div>
            )}
          </div>
        </div>
      </main>
      )}

      {/* ============================================================ */}
      {/* 3. MODAL ỨNG TUYỂN CHUẨN 100% ẢNH 2 (KÈM XEM CV CHI TIẾT)    */}
      {/* ============================================================ */}
      <ApplyModal
        job={applyingJob}
        isOpen={Boolean(applyingJob)}
        onClose={() => setApplyingJob(null)}
        onApplySuccess={() => {
          if (applyingJob?.job_id) {
            const jid = String(applyingJob.job_id);
            setAppliedJobIds((prev) => {
              const next = new Set(prev);
              next.add(jid);
              return next;
            });
            markJobViewed(jid);
          }
          fetchJobs(1, false);
        }}
      />

      {/* MODAL YÊU CẦU ĐĂNG NHẬP KHI CHƯA ĐĂNG NHẬP */}
      <AuthRequiredModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setPendingAction(null);
        }}
        onLoginSuccess={handleAuthSuccess}
        actionTitle={
          pendingAction?.type === "SAVE"
            ? "lưu tin tuyển dụng này"
            : pendingAction?.type === "APPLY"
            ? "ứng tuyển vị trí này"
            : activeTab === "saved"
            ? "xem danh sách việc làm đã lưu"
            : "xem gợi ý việc làm phù hợp"
        }
        jobTitle={pendingAction?.job?.title}
        companyName={pendingAction?.job?.company_name}
      />
    </div>
  );
}
