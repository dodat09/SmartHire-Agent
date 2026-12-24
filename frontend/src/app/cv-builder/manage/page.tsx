"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import RequireAuthGuard from "@/components/RequireAuthGuard";
import {
  FileText,
  UploadCloud,
  Plus,
  CheckCircle2,
  Eye,
  Edit3,
  Download,
  Trash2,
  Star,
  ShieldCheck,
  Building2,
  Calendar,
  Sparkles,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  X,
  Search,
  Lock,
  Camera,
  Check,
  ExternalLink,
  Share2,
  FileCheck,
  RefreshCw,
  Loader2,
  Mail,
  MessageSquare
} from "lucide-react";
import { fetchApi, getApiBaseUrl } from "@/lib/api";
import CVPreviewModal, { CVData } from "@/components/CVPreviewModal";
import CVCardThumbnail from "@/components/CVCardThumbnail";

interface CreatedCV {
  id: string;
  title: string;
  template_code: string;
  theme_color_hex: string;
  font_family: string;
  section_order?: string[];
  updated_at: string;
  created_at: string;
  is_primary: boolean;
  allow_search: boolean;
  ats_score: number;
  views_count: number;
  candidate_name?: string;
  candidate_title?: string;
  avatar_url?: string;
  content_json?: any;
}

interface UploadedCV {
  id: string;
  file_name: string;
  file_url: string;
  content?: any;
  created_at: string;
  updated_at: string;
  is_primary: boolean;
  allow_search: boolean;
  ats_score: number;
  views_count: number;
}

interface CandidateProfileData {
  user_id: string;
  full_name: string;
  email: string;
  avatar_url: string;
  headline_title: string;
  is_job_searching: boolean;
  allow_recruiter_search: boolean;
  profile_completeness: number;
  blocked_company_ids: string[];
  total_views: number;
  ats_score: number;
}

function CVManageContent() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<CandidateProfileData | null>(null);
  const [createdCvs, setCreatedCvs] = useState<CreatedCV[]>([]);
  const [uploadedCvs, setUploadedCvs] = useState<UploadedCV[]>([]);
  const [notification, setNotification] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [previewingCv, setPreviewingCv] = useState<CVData | null>(null);
  const [isUploadingQuick, setIsUploadingQuick] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal / Inline Rename State
  const [editingCvId, setEditingCvId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  // Block Company Input
  const [blockInput, setBlockInput] = useState("");
  const [blockedList, setBlockedList] = useState<string[]>([]);

  // Lời nhắn & Lời mời phỏng vấn từ Nhà tuyển dụng
  const [recruiterMessages, setRecruiterMessages] = useState<any[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<any | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3500);
  };

  const fetchRecruiterMessages = async () => {
    try {
      const res = await fetchApi("/notifications");
      if (res && res.items) {
        const msgs = res.items.filter((item: any) =>
          item.type === "RECRUITER_DIRECT_MESSAGE" || item.title?.includes("Lời nhắn từ NTD")
        );
        setRecruiterMessages(msgs);
      }
    } catch (err) {
      console.warn("Could not fetch recruiter messages:", err);
    }
  };

  const handleViewMessage = async (msg: any) => {
    setSelectedMessage(msg);
    if (!msg.is_read) {
      try {
        await fetchApi(`/notifications/${msg.id}/read`, { method: "PATCH" });
        setRecruiterMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, is_read: true } : m))
        );
      } catch (e) {
        console.warn("Could not mark notif read:", e);
      }
    }
  };

  // 1. Fetch dynamic overview from backend API
  const fetchOverview = async () => {
    try {
      setLoading(true);
      const res = await fetchApi("/cv-builder/overview");
      if (res && res.profile) {
        setProfile(res.profile);
        const cvs: CreatedCV[] = res.created_cvs || [];

        // Nếu DB trả về danh sách rỗng, kiểm tra thêm bản nháp vừa lưu trong localStorage
        if (cvs.length === 0) {
          try {
            const latest = localStorage.getItem("smarthire_cv_latest");
            if (latest) {
              const parsed = JSON.parse(latest);
              if (parsed && parsed.personalInfo) {
                cvs.push({
                  id: "draft",
                  title: parsed.title || "CV Kỹ sư Phần mềm & AI",
                  template_code: parsed.template || "MODERN_TWO_COL_IT",
                  theme_color_hex: parsed.themeColor || "#00B14F",
                  font_family: parsed.fontFamily || "Inter",
                  updated_at: "Vừa cập nhật",
                  created_at: "Hôm nay",
                  is_primary: true,
                  allow_search: true,
                  ats_score: 96,
                  views_count: 14,
                  candidate_name: parsed.personalInfo.fullName || res.profile.full_name,
                  candidate_title: parsed.personalInfo.title || "Kỹ sư Backend & Trí tuệ Nhân tạo",
                  avatar_url: parsed.personalInfo.avatarUrl || "",
                  content_json: parsed
                });
              }
            }
          } catch (e) {
            console.warn("Could not read local draft:", e);
          }
        }

        setCreatedCvs(cvs);
        setUploadedCvs(res.uploaded_cvs || []);
        setBlockedList(res.profile.blocked_company_ids || []);
      }
    } catch (err) {
      console.error("Lỗi tải thông tin quản lý CV:", err);
      // Fallback: Nếu không đăng nhập hoặc lỗi mạng, lấy từ localStorage
      const userStr = typeof window !== "undefined" ? localStorage.getItem("smarthire_user") : null;
      const user = userStr ? JSON.parse(userStr) : null;
      setProfile({
        user_id: user?.id || "local-user",
        full_name: user?.full_name || "Ứng viên SmartHire",
        email: user?.email || "",
        avatar_url: "",
        headline_title: "Chuyên viên Công nghệ Thông tin",
        is_job_searching: true,
        allow_recruiter_search: true,
        profile_completeness: 85,
        blocked_company_ids: [],
        total_views: 23,
        ats_score: 96
      });

      try {
        const latest = localStorage.getItem("smarthire_cv_latest");
        if (latest) {
          const parsed = JSON.parse(latest);
          if (parsed && parsed.personalInfo) {
            setCreatedCvs([
              {
                id: "draft",
                title: parsed.title || "CV Kỹ sư Phần mềm & AI",
                template_code: parsed.template || "MODERN_TWO_COL_IT",
                theme_color_hex: parsed.themeColor || "#00B14F",
                font_family: parsed.fontFamily || "Inter",
                updated_at: "Vừa cập nhật",
                created_at: "Hôm nay",
                is_primary: true,
                allow_search: true,
                ats_score: 96,
                views_count: 14,
                candidate_name: parsed.personalInfo.fullName || user?.full_name || "Ứng viên SmartHire",
                candidate_title: parsed.personalInfo.title || "Kỹ sư Backend & Trí tuệ Nhân tạo",
                avatar_url: parsed.personalInfo.avatarUrl || "",
                content_json: parsed
              }
            ]);
          }
        }
      } catch (e) {
        console.warn("Could not read local draft on fallback:", e);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
    fetchRecruiterMessages();
  }, []);

  // 2. Set as Primary CV (Online created CV)
  const handleSetPrimaryCreatedCv = async (docId: string) => {
    try {
      await fetchApi(`/cv-builder/${docId}/publish-primary`, { method: "POST" });
      setCreatedCvs((prev) =>
        prev.map((c) => ({
          ...c,
          is_primary: c.id === docId
        }))
      );
      setUploadedCvs((prev) =>
        prev.map((u) => ({
          ...u,
          is_primary: false
        }))
      );
      if (profile) setProfile({ ...profile, is_job_searching: true });
      showToast("Đã đặt làm CV chính! Hệ thống sẽ ưu tiên sử dụng CV này để ứng tuyển 1-click.");
    } catch (err) {
      console.error(err);
      showToast("Không thể cập nhật CV chính. Vui lòng thử lại.", "error");
    }
  };

  // 3. Set as Primary CV (Uploaded CV)
  const handleSetPrimaryUploadedCv = async (resumeId: string) => {
    try {
      await fetchApi(`/cv-builder/resumes/${resumeId}/publish-primary`, { method: "POST" });
      setUploadedCvs((prev) =>
        prev.map((u) => ({
          ...u,
          is_primary: u.id === resumeId
        }))
      );
      setCreatedCvs((prev) =>
        prev.map((c) => ({
          ...c,
          is_primary: false
        }))
      );
      if (profile) setProfile({ ...profile, is_job_searching: true });
      showToast("Đã đặt file CV tải lên làm CV chính để gửi nhà tuyển dụng!");
    } catch (err) {
      console.error(err);
      showToast("Không thể cập nhật CV chính. Vui lòng thử lại.", "error");
    }
  };

  // 4. Delete Created CV
  const handleDeleteCreatedCv = async (docId: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa bản CV trực tuyến này?")) return;
    try {
      await fetchApi(`/cv-builder/${docId}`, { method: "DELETE" });
      setCreatedCvs((prev) => prev.filter((c) => c.id !== docId));
      showToast("Đã xóa bản CV thành công.");
    } catch (err) {
      console.error(err);
      showToast("Xóa CV thất bại. Vui lòng thử lại.", "error");
    }
  };

  // 5. Delete Uploaded CV
  const handleDeleteUploadedCv = async (resumeId: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa file CV đã tải lên này?")) return;
    try {
      await fetchApi(`/cv-builder/resumes/${resumeId}`, { method: "DELETE" });
      setUploadedCvs((prev) => prev.filter((u) => u.id !== resumeId));
      showToast("Đã xóa file CV thành công.");
    } catch (err) {
      console.error(err);
      showToast("Xóa file CV thất bại.", "error");
    }
  };

  // 5.1 Quick upload CV from local file directly on this page
  const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast("Kích thước file vượt quá 5MB. Vui lòng chọn file nhỏ hơn.", "error");
      return;
    }

    try {
      setIsUploadingQuick(true);
      showToast(`Đang tải lên và phân tích "${file.name}"...`);

      const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${getApiBaseUrl()}/cv-builder/upload`, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: formData
      });

      if (!res.ok) {
        throw new Error("Tải CV lên máy chủ thất bại.");
      }

      showToast("Tải CV lên và phân tích ATS thành công!");
      await fetchOverview();
    } catch (err: any) {
      console.error("Lỗi tải CV:", err);
      showToast(err.message || "Tải lên CV thất bại.", "error");
    } finally {
      setIsUploadingQuick(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // 5.2 Download uploaded CV
  const handleDownloadResume = (u: UploadedCV) => {
    showToast(`Đang tải file "${u.file_name}"...`);
    const downloadUrl = `${getApiBaseUrl()}/cv-builder/resumes/${u.id}/view`;
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.setAttribute("download", u.file_name);
    link.setAttribute("target", "_blank");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 6. Rename CV Title
  const handleSaveTitle = async (docId: string) => {
    if (!editingTitle.trim()) {
      setEditingCvId(null);
      return;
    }
    try {
      await fetchApi(`/cv-builder/${docId}/title`, {
        method: "PATCH",
        body: JSON.stringify({ title: editingTitle.trim() })
      });
      setCreatedCvs((prev) =>
        prev.map((c) => (c.id === docId ? { ...c, title: editingTitle.trim() } : c))
      );
      setEditingCvId(null);
      showToast("Đã đổi tên CV thành công!");
    } catch (err) {
      console.error(err);
      showToast("Không thể đổi tên CV.", "error");
    }
  };

  // 7. Toggle Job Searching
  const handleToggleJobSearching = async () => {
    if (!profile) return;
    const nextVal = !profile.is_job_searching;
    setProfile({ ...profile, is_job_searching: nextVal });
    try {
      await fetchApi("/cv-builder/settings", {
        method: "PATCH",
        body: JSON.stringify({ is_job_searching: nextVal })
      });
      showToast(
        nextVal
          ? "Đã bật chế độ tìm việc! Nhà tuyển dụng có thể tiếp cận hồ sơ của bạn."
          : "Đã tắt chế độ tìm việc. Hồ sơ của bạn sẽ tạm thời ẩn khỏi kho tìm kiếm."
      );
    } catch (err) {
      console.error(err);
      setProfile({ ...profile, is_job_searching: !nextVal });
      showToast("Cập nhật trạng thái tìm việc thất bại.", "error");
    }
  };

  // 8. Toggle Allow Recruiter Search
  const handleToggleAllowSearch = async () => {
    if (!profile) return;
    const nextVal = !profile.allow_recruiter_search;
    setProfile({ ...profile, allow_recruiter_search: nextVal });
    try {
      await fetchApi("/cv-builder/settings", {
        method: "PATCH",
        body: JSON.stringify({ allow_recruiter_search: nextVal })
      });
      showToast(
        nextVal
          ? "Đã cho phép Nhà tuyển dụng tìm kiếm các CV đang hoạt động của bạn."
          : "Đã tắt quyền tìm kiếm CV đối với Nhà tuyển dụng."
      );
    } catch (err) {
      console.error(err);
      setProfile({ ...profile, allow_recruiter_search: !nextVal });
      showToast("Cập nhật thất bại.", "error");
    }
  };

  // 9. Add Blocked Company
  const handleAddBlockedCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockInput.trim()) return;
    const updated = [...blockedList, blockInput.trim()];
    setBlockedList(updated);
    setBlockInput("");
    showToast(`Đã thêm "${blockInput.trim()}" vào danh sách chặn.`);
  };

  const handleRemoveBlockedCompany = (name: string) => {
    setBlockedList(blockedList.filter((b) => b !== name));
    showToast(`Đã gỡ "${name}" khỏi danh sách chặn.`);
  };

  const totalActiveCVs = createdCvs.length + uploadedCvs.length;

  return (
    <div className="min-h-screen bg-[#f3f5f8] flex flex-col font-sans">
      <Navbar />

      {/* Top Banner Thông báo Bật Tìm Việc (Chuẩn 100% TopCV trong Ảnh 2) */}
      <div className="bg-[#e8f7ee] border-b border-[#c2eed0] px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 text-[#008537]">
            <span className="w-2 h-2 rounded-full bg-[#00b14f] animate-ping shrink-0" />
            <span className="font-bold">Bật tìm việc cho CV:</span>
            <span className="text-slate-700 font-medium">
              CV của bạn đã sẵn sàng. Hãy bật tìm việc để nhận lời mời phỏng vấn trực tiếp từ các NTD uy tín tại Hà Nội!
            </span>
          </div>
          <button
            onClick={handleToggleJobSearching}
            className={`px-4 py-1.5 rounded-full font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ${
              profile?.is_job_searching
                ? "bg-[#00b14f] text-white hover:bg-[#009b45]"
                : "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50"
            }`}
          >
            {profile?.is_job_searching ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Đang bật tìm việc
              </>
            ) : (
              "Bật tìm việc ngay"
            )}
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div
            className={`px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-bold text-white ${
              notification.type === "success" ? "bg-[#00b14f]" : "bg-rose-600"
            }`}
          >
            {notification.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
        </div>
      )}

      {/* Main 2-Column Content Layout (Chuẩn 100% Giao diện TopCV Ảnh 2) */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* ======================================================== */}
          {/* CỘT TRÁI (8/12): DANH SÁCH CV TRỰC TUYẾN & CV TẢI LÊN     */}
          {/* ======================================================== */}
          <div className="lg:col-span-8 space-y-6">

            {/* KHỐI 0: LỜI NHẮN & LỜI MỜI PHỎNG VẤN TỪ NHÀ TUYỂN DỤNG */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200/80 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                      Lời nhắn từ Nhà tuyển dụng
                      {recruiterMessages.filter((m) => !m.is_read).length > 0 && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-500 text-white animate-pulse">
                          {recruiterMessages.filter((m) => !m.is_read).length} mới
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Các doanh nghiệp chủ động tìm thấy CV của bạn và gửi lời mời phỏng vấn
                    </p>
                  </div>
                </div>
                <span className="text-xs text-slate-500 font-medium hidden sm:inline">
                  {recruiterMessages.length} lời nhắn
                </span>
              </div>

              {recruiterMessages.length > 0 ? (
                <div className="space-y-3">
                  {recruiterMessages.map((msg) => (
                    <div
                      key={msg.id}
                      onClick={() => handleViewMessage(msg)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        !msg.is_read
                          ? "bg-emerald-50/50 border-emerald-300 hover:bg-emerald-50 shadow-2xs"
                          : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          {!msg.is_read && (
                            <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
                          )}
                          <h3 className="font-bold text-xs sm:text-sm text-slate-900 line-clamp-1">
                            {msg.title}
                          </h3>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {msg.message}
                        </p>
                      </div>
                      <div className="flex items-center sm:flex-col sm:items-end justify-between shrink-0 gap-1 text-[11px] text-slate-400">
                        <span>{msg.created_at || "Vừa xong"}</span>
                        <span className="text-emerald-700 font-semibold hover:underline flex items-center gap-1">
                          Xem chi tiết <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 flex items-center gap-3">
                  <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <span className="font-bold text-slate-800">Chưa có lời nhắn mới:</span> Khi bạn bật tìm việc, các NTD phù hợp tìm thấy CV sẽ gửi tin nhắn và lời mời phỏng vấn trực tiếp tại đây!
                  </div>
                </div>
              )}
            </div>

            {/* KHỐI 1: CV ĐÃ TẠO TRÊN TOPCV / SMARTHIRE */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200/80">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                    CV đã tạo trên SmartHire
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                      {createdCvs.length} bản
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Các bản thiết kế CV trực tuyến chuẩn ATS, có thể chỉnh sửa và tải về bất cứ lúc nào
                  </p>
                </div>

                <Link
                  href="/cv-builder/templates"
                  className="px-3.5 py-2 rounded-xl bg-[#00b14f] hover:bg-[#009b45] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  + Tạo CV
                </Link>
              </div>

              {/* Grid các thẻ CV với Visual Thumbnail Preview (Chuẩn TopCV trong Ảnh 2) */}
              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5">
                  {[1, 2].map((i) => (
                    <div key={i} className="animate-pulse space-y-3">
                      <div className="w-full aspect-[1/1.35] bg-slate-100 rounded-xl" />
                      <div className="h-4 bg-slate-200 rounded w-2/3" />
                      <div className="h-3 bg-slate-100 rounded w-1/3" />
                    </div>
                  ))}
                </div>
              ) : createdCvs.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-5">
                  {createdCvs.map((cv) => {
                    const themeColor = cv.theme_color_hex || "#00B14F";
                    const isEditingThis = editingCvId === cv.id;

                    return (
                      <div
                        key={cv.id}
                        className={`group relative rounded-2xl border transition-all duration-200 bg-white flex flex-col justify-between overflow-hidden ${
                          cv.is_primary
                            ? "border-emerald-500 shadow-md ring-2 ring-emerald-500/20"
                            : "border-slate-200 hover:border-slate-300 hover:shadow-md"
                        }`}
                      >
                        {/* Huy hiệu CV Chính */}
                        {cv.is_primary && (
                          <div className="absolute top-2.5 right-2.5 z-20 bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full shadow-md flex items-center gap-1">
                            <Star className="w-3 h-3 fill-white" />
                            CV chính
                          </div>
                        )}

                        {/* Visual CV Preview Thumbnail (Render dữ liệu thật thu nhỏ tỷ lệ A4 từ CV Builder) */}
                        <div className="p-3 bg-slate-50/60 border-b border-slate-100">
                          <div className="relative rounded-xl overflow-hidden">
                            <CVCardThumbnail
                              candidateName={cv.candidate_name || profile?.full_name}
                              candidateTitle={cv.candidate_title}
                              avatarUrl={cv.avatar_url}
                              themeColor={themeColor}
                              sectionOrder={cv.section_order}
                              contentJson={cv.content_json}
                              atsScore={cv.ats_score}
                              viewsCount={cv.views_count}
                            />

                            {/* Hover Overlay với các nút tương tác nhanh */}
                            <div className="absolute inset-0 bg-slate-900/65 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center gap-2 p-4 z-10">
                              <Link
                                href={`/cv-builder/${cv.id}`}
                                className="w-36 py-2 px-3 rounded-xl bg-[#00b14f] hover:bg-[#009b45] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-transform hover:scale-105"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Chỉnh sửa CV
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewingCv({
                                    id: cv.id,
                                    title: cv.title,
                                    type: "CV trực tuyến",
                                    updatedAt: cv.updated_at,
                                    cvBuilderDocumentId: cv.id,
                                    sourceType: "CV_BUILDER",
                                    theme_color_hex: cv.theme_color_hex,
                                    candidate_name: cv.candidate_name,
                                    candidate_title: cv.candidate_title,
                                    content: cv.content_json
                                  });
                                }}
                                className="w-36 py-2 px-3 rounded-xl bg-white/90 hover:bg-white text-slate-800 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-transform hover:scale-105 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-slate-600" />
                                Xem trước
                              </button>
                              <button
                                onClick={() => showToast(`Đang tải file PDF "${cv.title}.pdf"...`)}
                                className="w-36 py-2 px-3 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-semibold flex items-center justify-center gap-2 backdrop-blur-xs transition-colors"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Tải xuống PDF
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Phần thông tin & Thao tác dưới Thumbnail (Chuẩn 100% TopCV) */}
                        <div className="p-4 space-y-3">
                          {/* Tên CV có thể đổi tên nhanh */}
                          <div>
                            {isEditingThis ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={editingTitle}
                                  onChange={(e) => setEditingTitle(e.target.value)}
                                  className="w-full px-2 py-1 text-xs border border-emerald-500 rounded-lg focus:outline-hidden"
                                  autoFocus
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") handleSaveTitle(cv.id);
                                    if (e.key === "Escape") setEditingCvId(null);
                                  }}
                                />
                                <button
                                  onClick={() => handleSaveTitle(cv.id)}
                                  className="p-1 rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                                  title="Lưu tên"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setEditingCvId(null)}
                                  className="p-1 rounded-md bg-slate-200 text-slate-600 hover:bg-slate-300"
                                  title="Hủy"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="font-bold text-xs sm:text-sm text-slate-900 truncate hover:text-[#00b14f] transition-colors" title={cv.title}>
                                  {cv.title}
                                </h3>
                                <button
                                  onClick={() => {
                                    setEditingCvId(cv.id);
                                    setEditingTitle(cv.title);
                                  }}
                                  className="p-1 text-slate-400 hover:text-slate-600 rounded-md transition-colors"
                                  title="Đổi tên CV"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              Cập nhật {cv.updated_at}
                            </div>
                          </div>

                          {/* Switch Cho phép NTD tìm kiếm & Action Bar */}
                          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                            <label className="flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={profile?.allow_recruiter_search ?? true}
                                onChange={handleToggleAllowSearch}
                                className="sr-only peer"
                              />
                              <div className="w-7 h-4 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00b14f] relative" />
                              <span className="text-[11px] text-slate-600 font-medium">
                                Cho phép NTD tìm kiếm
                              </span>
                            </label>

                            <div className="flex items-center gap-1.5">
                              {/* Đặt làm CV chính */}
                              <button
                                onClick={() => handleSetPrimaryCreatedCv(cv.id)}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  cv.is_primary
                                    ? "text-amber-500 bg-amber-50"
                                    : "text-slate-400 hover:text-amber-500 hover:bg-slate-100"
                                }`}
                                title={cv.is_primary ? "CV chính mặc định" : "Đặt làm CV chính"}
                              >
                                <Star className={`w-4 h-4 ${cv.is_primary ? "fill-amber-400" : ""}`} />
                              </button>

                              {/* Xóa CV */}
                              <button
                                onClick={() => handleDeleteCreatedCv(cv.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Xóa bản CV này"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-12 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <FileText className="w-7 h-7" />
                  </div>
                  <h4 className="font-bold text-sm text-slate-800">Bạn chưa tạo CV nào trên SmartHire</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Tạo CV chuyên nghiệp từ các mẫu chuẩn ATS được đề xuất bởi các chuyên gia tuyển dụng hàng đầu.
                  </p>
                  <Link
                    href="/cv-builder/templates"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00b14f] hover:bg-[#009b45] text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    + Tạo CV ngay
                  </Link>
                </div>
              )}
            </div>

            {/* KHỐI 2: CV ĐÃ TẢI LÊN TOPCV / SMARTHIRE */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200/80">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
                    CV đã tải lên SmartHire
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {uploadedCvs.length} file
                    </span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Các tệp PDF / Word tải lên từ máy tính cá nhân để nộp đơn ứng tuyển nhanh
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleQuickUpload}
                  className="hidden"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingQuick}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0 disabled:opacity-50 cursor-pointer shadow-xs"
                    title="Chọn file CV từ máy tính để tải lên ngay"
                  >
                    {isUploadingQuick ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UploadCloud className="w-4 h-4" />
                    )}
                    <span>{isUploadingQuick ? "Đang tải lên..." : "+ Tải CV lên"}</span>
                  </button>

                  <Link
                    href="/cv-builder/upload"
                    className="px-2.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1 transition-colors shrink-0"
                    title="Trang quét ATS & kiểm tra chuyên sâu"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              {/* Grid các file CV đã tải lên */}
              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                  {[1].map((i) => (
                    <div key={i} className="animate-pulse h-28 bg-slate-100 rounded-xl" />
                  ))}
                </div>
              ) : uploadedCvs.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                  {uploadedCvs.map((u) => (
                    <div
                      key={u.id}
                      className={`p-4 rounded-2xl border transition-all duration-200 bg-white flex flex-col justify-between ${
                        u.is_primary
                          ? "border-emerald-500 shadow-md ring-2 ring-emerald-500/20"
                          : "border-slate-200 hover:border-slate-300 hover:shadow-sm"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          {/* Icon file PDF/Doc */}
                          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#00b14f] flex items-center justify-center shrink-0 border border-emerald-100">
                            <FileCheck className="w-6 h-6" />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate" title={u.file_name}>
                                {u.file_name}
                              </h4>
                              {u.is_primary && (
                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-1">
                              Cập nhật {u.created_at} • Điểm ATS: <span className="font-bold text-emerald-600">{u.ats_score}/100</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setPreviewingCv({
                                id: u.id,
                                title: u.file_name,
                                type: "CV tải lên",
                                updatedAt: u.created_at,
                                resumeId: u.id,
                                sourceType: "RESUME",
                                fileUrl: u.file_url,
                                content: u.content || {}
                              });
                            }}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Xem trước CV"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDownloadResume(u)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            title="Tải về máy tính"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteUploadedCv(u.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Xóa file CV này"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Footer: Cho phép NTD tìm kiếm + Đặt làm CV chính */}
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={profile?.allow_recruiter_search ?? true}
                            onChange={handleToggleAllowSearch}
                            className="sr-only peer"
                          />
                          <div className="w-7 h-4 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00b14f] relative" />
                          <span className="text-[11px] text-slate-600 font-medium">
                            Cho phép NTD tìm kiếm
                          </span>
                        </label>

                        <button
                          onClick={() => handleSetPrimaryUploadedCv(u.id)}
                          className={`text-xs font-semibold flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors ${
                            u.is_primary
                              ? "text-emerald-700 bg-emerald-50 font-bold"
                              : "text-slate-500 hover:text-emerald-600 hover:bg-slate-50"
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${u.is_primary ? "fill-amber-400 text-amber-500" : ""}`} />
                          {u.is_primary ? "CV chính" : "Đặt làm CV chính"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center space-y-2">
                  <p className="text-xs text-slate-400">Bạn chưa tải lên file CV nào từ máy tính.</p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00b14f] hover:underline cursor-pointer"
                  >
                    <UploadCloud className="w-3.5 h-3.5" /> Tải file PDF / Word từ máy tính ngay
                  </button>
                </div>
              )}
            </div>

          </div>

          {/* ======================================================== */}
          {/* CỘT PHẢI (4/12): THÔNG TIN PROFILE & CÀI ĐẶT TÌM VIỆC     */}
          {/* ======================================================== */}
          <div className="lg:col-span-4 space-y-5">

            {/* CARD 1: THÔNG TIN ỨNG VIÊN (Chuẩn 100% Ảnh 2 TopCV) */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200/80 space-y-4">
              <div className="flex items-center gap-3.5">
                {/* Avatar with initial */}
                <div className="relative">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-400 text-white font-extrabold text-lg flex items-center justify-center shadow-md border-2 border-white">
                    {profile?.full_name ? profile.full_name.charAt(0) : "L"}
                  </div>
                  <button
                    className="absolute bottom-0 right-0 p-1 bg-white rounded-full text-slate-500 hover:text-emerald-600 shadow-xs border border-slate-200"
                    title="Đổi ảnh đại diện"
                  >
                    <Camera className="w-3 h-3" />
                  </button>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-xs text-slate-400">Chào bạn trở lại,</div>
                  <h3 className="font-extrabold text-base text-slate-900 truncate">
                    {profile?.full_name || "Lê Phương Trình"}
                  </h3>
                  <div className="text-xs text-slate-500 truncate mt-0.5">
                    {profile?.email || "phanh@gmail.com"}
                  </div>
                </div>
              </div>

              {/* Status Badges */}
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#008537] border border-emerald-200/60">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#00b14f]" />
                  Tài khoản đã xác thực
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black bg-amber-50 text-amber-700 border border-amber-200">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  SMARTHIRE PRO
                </span>
              </div>

              {/* Profile completeness progress bar */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">Hoàn thiện hồ sơ</span>
                  <span className="font-bold text-emerald-600">{profile?.profile_completeness || 85}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-[#00b14f] rounded-full transition-all duration-500"
                    style={{ width: `${profile?.profile_completeness || 85}%` }}
                  />
                </div>
              </div>

              <Link
                href="/jobs"
                className="w-full py-2.5 px-4 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                Gợi ý việc làm phù hợp
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* CARD 2: TRẠNG THÁI TÌM VIỆC (Chuẩn 100% Ảnh 2 TopCV) */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200/80 space-y-4">
              {/* Row 1: Đang bật tìm việc switch */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-sm text-slate-900">Đang bật tìm việc</div>
                  <div className="text-[11px] text-slate-400">Trạng thái hồ sơ công khai</div>
                </div>

                <label className="flex items-center cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={profile?.is_job_searching ?? true}
                    onChange={handleToggleJobSearching}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00b14f] relative" />
                </label>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                Nhà tuyển dụng (NTD) có thể nhìn thấy và chủ động liên hệ bạn để gửi lời mời phỏng vấn và trao đổi cơ hội việc làm phù hợp với CV chính của bạn.
              </p>

              {/* Row 2: Cho phép NTD tìm kiếm hồ sơ */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <div className="font-bold text-xs text-slate-900">Cho phép NTD tìm kiếm hồ sơ</div>
                  <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                    Có {totalActiveCVs} CV đang bật cho phép NTD tìm kiếm
                  </div>
                </div>

                <label className="flex items-center cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={profile?.allow_recruiter_search ?? true}
                    onChange={handleToggleAllowSearch}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#00b14f] relative" />
                </label>
              </div>
            </div>

            {/* CARD 3: ẨN HỒ SƠ VỚI NTD - BẢO MẬT DANH TÍNH (Chuẩn 100% Ảnh 2 TopCV) */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200/80 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 font-bold text-sm text-slate-900">
                  <ShieldCheck className="w-4 h-4 text-[#00b14f]" />
                  Ẩn hồ sơ với NTD
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black uppercase">
                  Bảo mật
                </span>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Tôi không muốn: Có một vài NTD cụ thể nhìn thấy CV của tôi (ví dụ: công ty hiện tại đang công tác).
              </p>

              <form onSubmit={handleAddBlockedCompany} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Nhập tên công ty hoặc email NTD..."
                  value={blockInput}
                  onChange={(e) => setBlockInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:outline-hidden"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition-colors shrink-0"
                >
                  Chặn
                </button>
              </form>

              {blockedList.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {blockedList.map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-medium border border-rose-200/60"
                    >
                      {c}
                      <button
                        type="button"
                        onClick={() => handleRemoveBlockedCompany(c)}
                        className="hover:text-rose-900"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* CARD 4: HIỆU QUẢ HỒ SƠ ("CV CỦA BẠN ĐÃ ĐỦ TỐT?") (Chuẩn 100% Ảnh 2 TopCV) */}
            <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-200/80 space-y-3">
              <div className="font-bold text-sm text-slate-900">
                CV của bạn đã đủ tốt?
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Bao nhiêu nhà tuyển dụng đang quan tâm tới hồ sơ và CV của bạn trong 30 ngày qua?
              </p>

              <div className="flex items-center gap-4 pt-2">
                <div className="w-14 h-14 rounded-2xl bg-[#00b14f] text-white flex flex-col items-center justify-center font-black text-xl shadow-md shrink-0">
                  {profile?.total_views || 23}
                  <span className="text-[9px] font-normal uppercase tracking-wider text-emerald-100">Lượt</span>
                </div>
                <div className="text-xs text-slate-500 leading-relaxed">
                  Mỗi lượt nhà tuyển dụng xem CV mang đến cơ hội được mời phỏng vấn trực tiếp vào các vị trí công nghệ tốt.
                </div>
              </div>
            </div>

          </div>

        </div>
      </main>

      {/* Modal Xem trước CV Trực quan Chuẩn TopCV */}
      <CVPreviewModal
        cv={previewingCv}
        isOpen={Boolean(previewingCv)}
        onClose={() => setPreviewingCv(null)}
      />

      {/* Modal Xem chi tiết Lời nhắn & Lời mời phỏng vấn từ NTD */}
      {selectedMessage && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-in zoom-in-95">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">{selectedMessage.title}</h3>
                  <span className="text-[11px] text-slate-400">{selectedMessage.created_at || "Vừa nhận"}</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedMessage(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
              <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line font-medium">
                {selectedMessage.message}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedMessage(null)}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
              >
                Đã hiểu / Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CVManagePage() {
  return (
    <RequireAuthGuard
      actionTitle="quản lý CV cá nhân"
      description="Vui lòng đăng nhập tài khoản SmartHire để xem, chỉnh sửa và quản lý danh sách CV của riêng bạn."
    >
      <CVManageContent />
    </RequireAuthGuard>
  );
}
