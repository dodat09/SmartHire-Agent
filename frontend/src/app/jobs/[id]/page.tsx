"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ApplyModal from "@/components/ApplyModal";
import AuthRequiredModal from "@/components/AuthRequiredModal";
import CVPreviewModal, { CVData } from "@/components/CVPreviewModal";
import { fetchApi } from "@/lib/api";
import {
  Building2,
  MapPin,
  Calendar,
  Clock,
  DollarSign,
  Briefcase,
  GraduationCap,
  Users,
  ShieldCheck,
  Heart,
  Send,
  Share2,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Sparkles,
  ExternalLink,
  Layers,
  Award,
  Bell,
  Eye,
  Info,
  Loader2,
  FileText,
  RotateCw,
  MessageCircle
} from "lucide-react";

interface JobDetail {
  id: string;
  title: string;
  level: string;
  work_mode: string;
  district_hanoi: string;
  salary_min?: number;
  salary_max?: number;
  is_salary_negotiable: boolean;
  min_experience_years: number;
  must_have_skills: string[];
  nice_to_have_skills: string[];
  description: string;
  requirements: string;
  benefits?: string;
  work_address_detail?: string;
  work_time?: string;
  target_hires: number;
  education_level: string;
  employment_type: string;
  age_range: string;
  deadline?: string;
  deadline_at?: string;
  is_expired?: boolean;
  category: string;
  status: string;
  created_at?: string;
  company: {
    id: string;
    name: string;
    company_type?: string;
    size_range?: string;
    district_hanoi: string;
    address_detail?: string;
    logo_url?: string;
    is_verified: boolean;
  };
  similar_jobs: {
    id: string;
    title: string;
    company_name: string;
    logo_url?: string;
    district_hanoi: string;
    salary_min?: number;
    salary_max?: number;
    is_salary_negotiable: boolean;
  }[];
}

interface JobApplicationStatus {
  has_applied: boolean;
  applicant_count: number;
  application: {
    id: string;
    status: string;
    status_label?: string;
    applied_at: string;
    applied_date?: string;
    cv_title: string;
    snapshot_resume_url?: string;
    snapshot_parsed_json?: any;
  } | null;
}

export function checkIsJobExpired(job: { is_expired?: boolean; deadline?: string; deadline_at?: string } | null | undefined): boolean {
  if (!job) return false;
  if (job.is_expired !== undefined) return Boolean(job.is_expired);
  if (job.deadline_at) {
    return new Date(job.deadline_at).getTime() < Date.now();
  }
  if (job.deadline) {
    const parts = job.deadline.trim().split(/[\/\-]/);
    if (parts.length === 3) {
      if (parts[0].length <= 2 && parts[2].length === 4) {
        const d = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const y = parseInt(parts[2], 10);
        const deadlineDate = new Date(y, m, d, 23, 59, 59);
        return deadlineDate.getTime() < Date.now();
      }
      if (parts[0].length === 4) {
        const dt = new Date(job.deadline);
        if (!isNaN(dt.getTime())) return dt.getTime() < Date.now();
      }
    }
  }
  return false;
}

function JobDetailContent() {
  const params = useParams();
  const jobId = typeof params?.id === "string" ? params.id : "";

  const [job, setJob] = useState<JobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSaved, setIsSaved] = useState(false);
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<"APPLY" | "SAVE" | null>(null);

  const isJobExpired = checkIsJobExpired(job);

  const checkIsLoggedIn = () => {
    if (typeof window === "undefined") return false;
    return Boolean(localStorage.getItem("smarthire_access_token"));
  };

  const handleTriggerApply = () => {
    if (isJobExpired) return;
    if (!checkIsLoggedIn()) {
      setPendingAction("APPLY");
      setIsAuthModalOpen(true);
      return;
    }
    setIsApplyModalOpen(true);
  };

  const handleTriggerSave = () => {
    if (!checkIsLoggedIn()) {
      setPendingAction("SAVE");
      setIsAuthModalOpen(true);
      return;
    }
    setIsSaved(!isSaved);
  };

  const handleAuthSuccess = () => {
    fetchApplicationStatus();
    if (pendingAction === "APPLY") {
      setIsApplyModalOpen(true);
    } else if (pendingAction === "SAVE") {
      setIsSaved(!isSaved);
    }
    setPendingAction(null);
  };

  // Thông tin đã nộp hồ sơ của ứng viên cho job này (Khớp Ảnh 2)
  const [appliedInfo, setAppliedInfo] = useState<JobApplicationStatus | null>(null);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [previewCvData, setPreviewCvData] = useState<CVData | null>(null);
  const [showApplicantInfo, setShowApplicantInfo] = useState(false);

  // Tải trạng thái ứng tuyển của tài khoản ứng viên hiện tại
  const fetchApplicationStatus = async () => {
    if (!jobId) return;
    try {
      const res = await fetchApi<JobApplicationStatus>(`/candidate/jobs/${jobId}/application-status`);
      if (res && res.has_applied) {
        setAppliedInfo(res);
      } else {
        setAppliedInfo(res || null);
      }
    } catch {
      setAppliedInfo(null);
    }
  };

  // Mở modal xem CV đã nộp trực tiếp
  const handlePreviewAppliedCv = () => {
    if (!appliedInfo?.application) return;
    const app = appliedInfo.application;
    const cv: CVData = {
      id: app.id,
      title: app.cv_title || "CV đã ứng tuyển",
      type: "CV đã ứng tuyển",
      sourceType: "RESUME",
      updatedAt: app.applied_at || "",
      fileUrl: app.snapshot_resume_url || undefined,
      content: app.snapshot_parsed_json || undefined,
    };
    setPreviewCvData(cv);
    setIsPreviewModalOpen(true);
  };

  const handleChatRecruiter = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
    if (!token) {
      setIsAuthModalOpen(true);
      return;
    }
    try {
      const res = await fetchApi("/messages/conversations/start", {
        method: "POST",
        body: JSON.stringify({
          job_id: job?.id || jobId,
          company_id: job?.company?.id || undefined,
          application_id: appliedInfo?.application?.id || undefined,
        }),
      });
      const convId = res?.data?.conversation?.id;
      if (convId) {
        window.location.href = `/messages?conversation=${convId}`;
      } else {
        window.location.href = "/messages";
      }
    } catch (err: any) {
      alert(err?.message || "Không thể mở cuộc trò chuyện với Nhà tuyển dụng. Vui lòng thử lại.");
    }
  };

  useEffect(() => {
    if (!jobId) return;

    // Ghi nhận trạng thái Đã xem vào localStorage để đồng bộ hiển thị trên danh sách Job Card
    if (typeof window !== "undefined") {
      try {
        const rawViewed = localStorage.getItem("smarthire_viewed_jobs");
        const arr: string[] = rawViewed ? JSON.parse(rawViewed) : [];
        if (Array.isArray(arr) && !arr.includes(String(jobId))) {
          arr.push(String(jobId));
          localStorage.setItem("smarthire_viewed_jobs", JSON.stringify(arr.slice(-300)));
        }
      } catch {
        // ignore
      }
    }

    fetchApplicationStatus();

    const fetchDetail = async () => {
      setLoading(true);
      try {
        const res = await fetchApi(`/jobs/${jobId}`);
        if (res && res.data) {
          setJob(res.data);
        }
      } catch (err) {
        console.warn("Không tải được chi tiết job từ backend, dùng fallback demo:", err);
        // Fallback demo khớp 100% Ảnh 2
        setJob({
          id: jobId,
          title: "Lập Trình Viên Fullstack-Từ 3 Năm KN - Onsite Bank",
          level: "MIDDLE",
          work_mode: "Làm việc tại văn phòng / Onsite",
          district_hanoi: "Hà Nội",
          is_salary_negotiable: true,
          min_experience_years: 3,
          must_have_skills: [
            "Java",
            "Spring Boot",
            "ReactJS",
            "PostgreSQL",
            "Kafka",
            "Docker",
            "Kubernetes",
            "RESTful API"
          ],
          nice_to_have_skills: ["AWS", "Microservices", "DevOps CI/CD"],
          description: `• Tham gia phát triển và triển khai các dự án phần mềm trong các lĩnh vực: Tài chính – ngân hàng, thương mại điện tử, logistics, quản lý văn thư, và outsourcing cho khách hàng trong và ngoài nước (MBBank, MSB, VPBank, Sacombank, Viettel, Nhật Bản, …).
• Phân tích yêu cầu, nghiên cứu, thiết kế và tối ưu hệ thống cho từng dự án.
• Nghiên cứu, ứng dụng công nghệ mới (Java, Spring Boot, Angular, Kafka, Docker, Kubernetes, AWS, …) nhằm nâng cao hiệu năng và khả năng mở rộng sản phẩm.
• Phát triển API phục vụ ứng dụng Mobile, Web và tích hợp với các hệ thống nội bộ/ngoài hệ thống.
• Đề xuất giải pháp, đóng góp ý tưởng cải tiến và nâng cao chất lượng sản phẩm.
• Đảm bảo hiệu suất, tính ổn định và khả năng đáp ứng của ứng dụng.
• Lập kế hoạch, phối hợp nhóm và chủ động đề xuất hướng phát triển trong công việc.
• Chi tiết công việc sẽ được trao đổi thêm trong buổi phỏng vấn.`,
          requirements: `Yêu cầu chung:
• Tốt nghiệp Đại học chuyên ngành CNTT và ĐTVT hoặc tương đương.
• Có ít nhất 3 năm kinh nghiệm chuyên môn.
• Kinh nghiệm về Java, Spring Boot, ReactJS.
• Kỹ năng lập trình trên các nền tảng Core Java, JDBC, Webservice RESTful / gRPC / GraphQL, Hibernate, Spring, Spring MVC, Spring Boot, Microservices, Oracle, MSSQL, MongoDB.
• Có kinh nghiệm lập trình với Redis, Message Queue.
• Có kinh nghiệm lập trình và Unit test theo mô hình phát triển DevOps CI/CD.

Có kiến thức về:
• HTML, CSS, Javascript, Typescript.
• Web service RESTful API, HTTP request, Keycloak.
• Xử lý cache dữ liệu (Redis).

Tối ưu hệ thống:
• Sử dụng thành thạo các công cụ: Quản lý mã nguồn Git, Quản lý công việc Jira.
• Cẩn thận, trách nhiệm cao trong công việc.
• Có khả năng làm việc độc lập, làm việc nhóm, các việc có tính thách thức.
• Có hiểu biết sâu về kiến trúc công nghệ và có kỹ năng mềm tốt.
• Sẵn sàng học tập các ngôn ngữ, framework mới.
• Có thể đọc hiểu tài liệu tiếng Anh.`,
          benefits: `• Mức lương: Upto 30M hoặc Thỏa thuận theo năng lực.
• Khám sức khỏe định kỳ hàng năm tại bệnh viện quốc tế.
• Tổ chức du lịch, Team Building hàng năm.
• Lương, Thưởng các kỳ lễ tết + Lương tháng 13.
• Được hưởng các quyền lợi và chế độ theo luật quy định (Các ngày nghỉ lễ, BHXH, BHYT,...).
• Môi trường làm việc chuyên nghiệp, năng động, thân thiện, cơ hội thăng tiến cao.
• Nếu bạn có ý tưởng hấp dẫn, bạn sẽ được bắt đầu dự án của riêng mình tại công ty.
• Bạn sẽ được tham gia các dự án lớn, sử dụng công nghệ, kỹ thuật mới nhất, làm việc cùng những đồng nghiệp và quản lý tài năng.`,
          work_address_detail: "Tầng 25, Viwaseen Tower, 48 Tố Hữu, Phường Đại Mỗ, Quận Nam Từ Liêm, Hà Nội",
          work_time: "Thứ 2 - Thứ 6 (từ 08:30 đến 18:00, nghỉ trưa 1.5h), Nghỉ Thứ 7 và Chủ Nhật",
          target_hires: 10,
          education_level: "Đại Học trở lên",
          employment_type: "Toàn thời gian",
          age_range: "Tuổi 22 - 32",
          deadline: "18/11/2026",
          category: "Fullstack Developer, IT - Phần mềm",
          status: "PUBLISHED",
          company: {
            id: "comp-1",
            name: "CÔNG TY CỔ PHẦN SMART - SOLUTIONS VIỆT NAM",
            company_type: "PRODUCT",
            size_range: "25-99 nhân viên",
            district_hanoi: "Thanh Xuân, Hà Nội",
            address_detail: "Tầng 4, số 11 ngõ 21 Lê Văn Lương, Nhân Chính, Thanh Xuân, Hà Nội",
            is_verified: true,
          },
          similar_jobs: [
            {
              id: "sim-1",
              title: "Backend Developer (Python/FastAPI)",
              company_name: "CÔNG TY CỔ PHẦN ĐẦU TƯ QUỐC TẾ DGLOBAL",
              district_hanoi: "Hà Nội",
              is_salary_negotiable: true,
            },
            {
              id: "sim-2",
              title: "Backend Developer (Java/Spring)",
              company_name: "Công ty Cổ phần viễn thông FPT",
              district_hanoi: "Hà Nội",
              salary_min: 25,
              salary_max: 40,
              is_salary_negotiable: false,
            },
          ],
        });
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();
  }, [jobId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
        <Navbar />
        <div className="flex-1 flex items-center justify-center py-20 text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
          <span className="ml-3 text-sm">Đang tải tin tuyển dụng chuẩn TopCV...</span>
        </div>
        <Footer />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
        <Navbar />
        <div className="flex-1 max-w-7xl mx-auto px-4 py-16 text-center">
          <h2 className="text-xl font-bold text-slate-800">Không tìm thấy tin tuyển dụng</h2>
          <p className="text-sm text-slate-500 mt-2">Tin tuyển dụng có thể đã bị đóng hoặc xóa khỏi hệ thống.</p>
          <Link
            href="/jobs"
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold"
          >
            Quay lại trang Việc làm
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f5f5] flex flex-col font-sans text-slate-800">
      <Navbar />

      {/* Breadcrumb TopCV */}
      <div className="bg-white border-b border-slate-200/80 py-2.5 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex items-center gap-1.5 text-xs text-slate-500 overflow-x-auto whitespace-nowrap">
          <Link href="/" className="hover:text-emerald-600 transition-colors">
            Trang chủ
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <Link href="/jobs" className="hover:text-emerald-600 transition-colors">
            Việc làm
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <Link href="/jobs" className="hover:text-emerald-600 transition-colors">
            Việc làm Lập Trình Viên
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <Link href="/jobs" className="hover:text-emerald-600 transition-colors">
            Việc làm IT
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="text-slate-900 font-medium truncate max-w-xs sm:max-w-md">{job.title}</span>
        </div>
      </div>

      {/* Main Container 2 Cột chuẩn TopCV */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full space-y-6">
        {/* KHỐI 1: HEADER BANNER TIN TUYỂN DỤNG CHUẨN TOPCV (Ảnh 2) */}
        <section className="bg-white rounded-2xl p-6 sm:p-7 shadow-xs border border-slate-200/70 space-y-5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-3 max-w-3xl">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <span>{job.title}</span>
                {job.company.is_verified && (
                  <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0 fill-blue-50" />
                )}
              </h1>

              {/* Mức lương TopCV */}
              <div className="flex items-center gap-3">
                <span className="text-xl font-extrabold text-[#00b14f]">
                  {job.is_salary_negotiable || (!job.salary_min && !job.salary_max)
                    ? "Thoả thuận"
                    : `${job.salary_min} - ${job.salary_max} triệu`}
                </span>
                <span className="text-xs text-slate-400 hover:text-emerald-700 cursor-pointer transition-colors flex items-center gap-0.5">
                  Xem mức lương thị trường cho vị trí này &gt;
                </span>
              </div>

              {/* 3 Badges Then Chốt: Địa điểm, Kinh nghiệm, Hạn nộp */}
              <div className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-2 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#00b14f] flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Địa điểm</div>
                    <div className="font-bold text-slate-800">{job.district_hanoi || "Hà Nội"}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#00b14f] flex items-center justify-center shrink-0">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Kinh nghiệm</div>
                    <div className="font-bold text-slate-800">
                      {job.min_experience_years > 0 ? `${job.min_experience_years} năm` : "Không yêu cầu"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#00b14f] flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Hạn ứng tuyển</div>
                    {isJobExpired ? (
                      <div className="font-bold text-rose-600 flex items-center gap-1.5">
                        <span>{job.deadline || "Đã hết hạn"}</span>
                        <span className="text-[10px] bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded font-black">HẾT HẠN</span>
                      </div>
                    ) : (
                      <div className="font-bold text-slate-800">{job.deadline || "18/11/2026"}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* CTAs Ứng Tuyển & Lưu Tin / Đã Ứng Tuyển (Khớp Ảnh 1 hoặc Ảnh 2) */}
            {appliedInfo?.has_applied && appliedInfo.application ? (
              /* GIAO DIỆN KHI ĐÃ ỨNG TUYỂN TRƯỚC ĐÓ (Ảnh 2) */
              <div className="flex flex-col items-start sm:items-end gap-2.5 pt-2 sm:pt-0 shrink-0 w-full sm:w-auto">
                {/* Nút Xem số người đã ứng tuyển (Pill Badge TopCV) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowApplicantInfo(!showApplicantInfo)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-emerald-500/70 text-emerald-700 bg-emerald-50/50 hover:bg-emerald-50 text-xs font-semibold cursor-pointer transition-colors shadow-2xs"
                    title="Bấm để xem số người đã ứng tuyển"
                  >
                    <Eye className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Xem số người đã ứng tuyển</span>
                    <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-900 text-[9px] font-black uppercase tracking-wider">
                      ⚡ New
                    </span>
                  </button>

                  {/* Popover hiển thị số lượng ứng viên */}
                  {showApplicantInfo && (
                    <div className="absolute right-0 top-full mt-1.5 w-64 bg-white rounded-xl shadow-lg border border-emerald-100 p-3 z-30 animate-in fade-in zoom-in-95 duration-150">
                      <div className="flex items-center gap-2 text-xs text-slate-700">
                        <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          Vị trí này hiện có{" "}
                          <strong className="text-emerald-700 font-extrabold text-sm">
                            {appliedInfo.applicant_count || 1}
                          </strong>{" "}
                          người đã nộp hồ sơ.
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Hàng nút: Ứng tuyển lại (Xanh lá) & Nhắn tin (Viền xanh) */}
                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  {!isJobExpired ? (
                    <button
                      onClick={handleTriggerApply}
                      className="flex-1 sm:w-52 py-3 px-6 rounded-xl bg-[#00b14f] hover:bg-[#009643] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm shadow-[#00b14f]/30 transition-all hover:scale-[1.01] cursor-pointer"
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>Ứng tuyển lại</span>
                    </button>
                  ) : (
                    <div className="flex-1 sm:w-52 py-3 px-4 rounded-xl bg-slate-100 text-slate-500 text-xs font-bold flex items-center justify-center gap-1.5 border border-slate-200">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span>Đã hết hạn ứng tuyển</span>
                    </div>
                  )}

                  <button
                    onClick={handleChatRecruiter}
                    className="py-3 px-5 rounded-xl border-2 border-[#00b14f] text-[#00b14f] hover:bg-emerald-50 text-sm font-bold flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4 text-[#00b14f]" />
                    <span>Nhắn tin</span>
                  </button>
                </div>

                {/* Dòng text ngày nộp & Xem CV đã nộp (Khớp 100% Ảnh 2) */}
                <div className="text-xs text-slate-600 flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span>
                    Bạn đã gửi CV cho vị trí này ngày:{" "}
                    <strong className="text-slate-800">
                      {appliedInfo.application.applied_date || appliedInfo.application.applied_at?.split(" ")[0]}
                    </strong>
                    .
                  </span>
                  <button
                    type="button"
                    onClick={handlePreviewAppliedCv}
                    className="text-[#00b14f] hover:underline font-bold inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    Xem CV đã nộp
                  </button>
                </div>
              </div>
            ) : (
              /* GIAO DIỆN KHI CHƯA ỨNG TUYỂN (Ảnh 1) */
              <div className="flex sm:flex-col items-center gap-3 pt-2 sm:pt-0 shrink-0">
                {!isJobExpired ? (
                  <button
                    onClick={handleTriggerApply}
                    className="w-full sm:w-56 py-3 px-6 rounded-xl bg-[#00b14f] hover:bg-[#009643] text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm shadow-[#00b14f]/30 transition-all hover:scale-[1.01]"
                  >
                    <Send className="w-4 h-4" />
                    <span>Ứng tuyển ngay</span>
                  </button>
                ) : (
                  <div className="w-full sm:w-56 py-3 px-4 rounded-xl bg-slate-100 text-slate-500 text-xs font-bold flex items-center justify-center gap-2 border border-slate-200">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>Đã hết hạn ứng tuyển</span>
                  </div>
                )}

                <button
                  onClick={handleTriggerSave}
                  className={`w-full sm:w-56 py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                    isSaved
                      ? "border-rose-300 bg-rose-50 text-rose-600"
                      : "border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isSaved ? "fill-rose-500 text-rose-500" : ""}`} />
                  <span>{isSaved ? "Đã lưu tin" : "Lưu tin"}</span>
                </button>
              </div>
            )}
          </div>

          {/* Banner Cam Kết TopCV */}
          <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs text-emerald-800">
            <ShieldCheck className="w-4 h-4 text-[#00b14f] shrink-0" />
            <span>
              <strong>100%</strong> tin đăng tải trên TopCV được cung cấp chủ động bởi Nhà tuyển dụng.
            </span>
          </div>
        </section>

        {/* KHỐI 2: GRID NỘI DUNG 2 CỘT CHUẨN TOPCV (Ảnh 2) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI (8 CỘT): CHI TIẾT NỘI DUNG */}
          <div className="lg:col-span-8 space-y-6">
            {/* Box 1: Tổng quan */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 shadow-xs border border-slate-200/70 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-base font-extrabold text-slate-900 border-l-4 border-[#00b14f] pl-3">
                  Tổng quan
                </h2>
                <button className="text-xs font-semibold text-[#00b14f] hover:underline flex items-center gap-1">
                  <Bell className="w-3.5 h-3.5" />
                  Gửi tôi việc làm tương tự
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-slate-600 min-w-20">Yêu cầu:</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                      {job.min_experience_years > 0 ? `${job.min_experience_years} năm kinh nghiệm chuyên môn` : "Không yêu cầu KN"}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                      {job.age_range || "Tuổi 22 - 32"}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                      {job.education_level || "Đại Học trở lên"}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-slate-600 min-w-20">Chuyên môn:</span>
                  <div className="flex flex-wrap items-center gap-2">
                    {job.category?.split(",").map((cat, idx) => (
                      <span key={idx} className="px-3 py-1 rounded-full bg-emerald-50 text-[#00b14f] font-bold">
                        {cat.trim()}
                      </span>
                    )) || (
                      <span className="px-3 py-1 rounded-full bg-emerald-50 text-[#00b14f] font-bold">
                        IT - Phần mềm
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Box 2: Mô tả công việc */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 shadow-xs border border-slate-200/70 space-y-4">
              <h2 className="text-base font-extrabold text-slate-900 border-l-4 border-[#00b14f] pl-3">
                Mô tả công việc
              </h2>
              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line space-y-2 font-normal">
                {job.description}
              </div>
            </div>

            {/* Box 3: Yêu cầu ứng viên */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 shadow-xs border border-slate-200/70 space-y-4">
              <h2 className="text-base font-extrabold text-slate-900 border-l-4 border-[#00b14f] pl-3">
                Yêu cầu ứng viên
              </h2>
              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line space-y-2 font-normal">
                {job.requirements}
              </div>

              {/* Box Kiến thức ngành */}
              <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-3 text-xs">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#00b14f] flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-slate-400 font-medium">Kiến thức ngành</div>
                  <div className="font-bold text-slate-800">{job.category || "IT - Phần mềm"}</div>
                </div>
              </div>

              {/* Skills Tags */}
              <div className="pt-2">
                <div className="text-xs font-bold text-slate-700 mb-2">Kỹ năng công nghệ yêu cầu:</div>
                <div className="flex flex-wrap gap-1.5">
                  {job.must_have_skills?.map((s, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[#00b14f] text-xs font-semibold"
                    >
                      {s}
                    </span>
                  ))}
                  {job.nice_to_have_skills?.map((s, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium"
                    >
                      {s} (Ưu tiên)
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Box 4: Quyền lợi ứng viên */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 shadow-xs border border-slate-200/70 space-y-4">
              <h2 className="text-base font-extrabold text-slate-900 border-l-4 border-[#00b14f] pl-3">
                Quyền lợi ứng viên
              </h2>
              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line space-y-2 font-normal">
                {job.benefits || `• Mức lương cạnh tranh, thưởng dự án và thưởng cuối năm (tháng 13).
• Được đóng đầy đủ BHXH, BHYT, BHTN theo quy định của Luật lao động.
• Chế độ chăm sóc sức khỏe định kỳ hàng năm.
• Teambuilding, du lịch hàng năm, các hoạt động văn hóa thể thao sôi nổi.
• Cơ hội tiếp cận các dự án lớn, công nghệ hiện đại và lộ trình thăng tiến rõ ràng.`}
              </div>
            </div>

            {/* Box 5: Địa điểm và thời gian làm việc */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 shadow-xs border border-slate-200/70 space-y-4">
              <h2 className="text-base font-extrabold text-slate-900 border-l-4 border-[#00b14f] pl-3">
                Địa điểm và thời gian làm việc
              </h2>

              <div className="space-y-3 text-xs sm:text-sm text-slate-700">
                <div>
                  <div className="font-bold text-slate-900 mb-1">Địa điểm làm việc:</div>
                  <div className="flex items-start gap-2 text-slate-600">
                    <MapPin className="w-4 h-4 text-[#00b14f] shrink-0 mt-0.5" />
                    <span>{job.work_address_detail || `${job.district_hanoi}, Hà Nội`}</span>
                  </div>
                </div>

                <div>
                  <div className="font-bold text-slate-900 mb-1">Thời gian làm việc:</div>
                  <div className="flex items-start gap-2 text-slate-600">
                    <Clock className="w-4 h-4 text-[#00b14f] shrink-0 mt-0.5" />
                    <span>{job.work_time || "Thứ 2 - Thứ 6 (từ 08:30 đến 18:00, nghỉ trưa 1.5h)"}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Box 6: Cách thức ứng tuyển & Nút to cuối trang */}
            <div className="bg-white rounded-2xl p-6 sm:p-7 shadow-xs border border-slate-200/70 text-center space-y-4">
              <h3 className="font-bold text-slate-900 text-sm">Cách thức ứng tuyển</h3>
              {appliedInfo?.has_applied && appliedInfo.application ? (
                <>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    Bạn đã gửi hồ sơ ứng tuyển vị trí này vào ngày{" "}
                    <strong className="text-slate-900">
                      {appliedInfo.application.applied_date || appliedInfo.application.applied_at}
                    </strong>
                    . Trạng thái hiện tại:{" "}
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                      {appliedInfo.application.status_label || appliedInfo.application.status}
                    </span>
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    {!isJobExpired ? (
                      <button
                        onClick={handleTriggerApply}
                        className="py-3 px-8 rounded-xl bg-[#00b14f] hover:bg-[#009643] text-white text-sm font-extrabold flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                      >
                        <RotateCw className="w-4 h-4" />
                        <span>Ứng tuyển lại</span>
                      </button>
                    ) : (
                      <div className="py-3 px-6 rounded-xl bg-slate-100 text-slate-500 text-xs font-bold flex items-center gap-2 border border-slate-200">
                        <Clock className="w-4 h-4 text-slate-400" />
                        <span>Đã hết hạn ứng tuyển</span>
                      </div>
                    )}
                    <button
                      onClick={handlePreviewAppliedCv}
                      className="py-3 px-6 rounded-xl border border-[#00b14f] text-[#00b14f] hover:bg-emerald-50 text-xs font-bold transition-colors cursor-pointer"
                    >
                      Xem CV đã nộp
                    </button>
                  </div>
                </>
              ) : isJobExpired ? (
                <>
                  <p className="text-xs text-rose-600 font-semibold max-w-md mx-auto">
                    Hạn nộp hồ sơ cho vị trí này đã kết thúc vào ngày:{" "}
                    <span className="font-bold text-slate-800">{job.deadline || "gần đây"}</span>.
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <div className="py-3 px-8 rounded-xl bg-slate-100 text-slate-500 text-sm font-bold flex items-center gap-2 border border-slate-200">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span>Đã hết hạn ứng tuyển</span>
                    </div>
                    <button
                      onClick={handleTriggerSave}
                      className="py-3 px-6 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors"
                    >
                      {isSaved ? "Đã lưu tin" : "Lưu tin"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Ứng viên nộp hồ sơ trực tuyến bằng cách bấm Ứng tuyển ngay dưới đây. Hạn nộp hồ sơ:{" "}
                    <span className="font-bold text-slate-800">{job.deadline || "18/11/2026"}</span>.
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      onClick={handleTriggerApply}
                      className="py-3 px-8 rounded-xl bg-[#00b14f] hover:bg-[#009643] text-white text-sm font-extrabold flex items-center gap-2 shadow-sm transition-all"
                    >
                      <Send className="w-4 h-4" />
                      <span>Ứng tuyển ngay</span>
                    </button>
                    <button
                      onClick={handleTriggerSave}
                      className="py-3 px-6 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors"
                    >
                      {isSaved ? "Đã lưu tin" : "Lưu tin"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* CỘT PHẢI (4 CỘT): SIDEBAR THÔNG TIN CHUNG & CÔNG TY */}
          <div className="lg:col-span-4 space-y-6">
            {/* Widget 1: Thông tin Công ty */}
            <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200/70 space-y-4">
              <div className="flex items-center gap-3">
                <Link
                  href={`/companies/${job.company.id}`}
                  className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#00b14f] font-bold text-xl shrink-0 overflow-hidden"
                >
                  {job.company.logo_url ? (
                    <img
                      src={job.company.logo_url}
                      alt={job.company.name}
                      className="w-full h-full object-contain p-1.5 bg-white"
                    />
                  ) : (
                    job.company.name?.charAt(0) || "C"
                  )}
                </Link>
                <div>
                  <Link
                    href={`/companies/${job.company.id}`}
                    className="font-extrabold text-slate-900 text-xs sm:text-sm line-clamp-2 leading-tight hover:text-[#00b14f] transition-colors block"
                  >
                    {job.company.name}
                  </Link>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {job.company.is_verified ? "Doanh nghiệp đã xác thực E-KYC" : "Nhà tuyển dụng SmartHire"}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Quy mô: <strong>{job.company.size_range || "50-100 nhân viên"}</strong></span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span className="line-clamp-2">
                    Địa điểm: <strong>{job.company.address_detail || job.company.district_hanoi}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Ngành nghề: <strong>Công nghệ thông tin / Phần mềm</strong></span>
                </div>
              </div>

              <Link
                href={`/companies/${job.company.id}`}
                className="w-full py-2.5 rounded-xl border border-[#00b14f] text-[#00b14f] hover:bg-emerald-50 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Xem trang công ty</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Widget 2: Thông tin chung */}
            <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200/70 space-y-4">
              <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-100 pb-2.5">
                Thông tin chung
              </h3>

              <div className="space-y-3.5 text-xs text-slate-700">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                    <Award className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Cấp bậc</div>
                    <div className="font-bold text-slate-800">{job.level || "Nhân viên"}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                    <GraduationCap className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Học vấn</div>
                    <div className="font-bold text-slate-800">{job.education_level || "Đại Học trở lên"}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Số lượng tuyển</div>
                    <div className="font-bold text-slate-800">{job.target_hires || 1} người</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Hình thức làm việc</div>
                    <div className="font-bold text-slate-800">{job.work_mode || "Onsite"}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Loại hình làm việc</div>
                    <div className="font-bold text-slate-800">{job.employment_type || "Toàn thời gian"}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Widget 3: Danh mục nghề liên quan */}
            <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200/70 space-y-3">
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-400">
                Danh mục nghề liên quan
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {["Công nghệ Thông tin", "Software Engineering", "Fullstack Developer", "Việc làm IT"].map(
                  (tag, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs cursor-pointer transition-colors"
                    >
                      {tag}
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Widget 4: Tìm việc theo khu vực */}
            <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200/70 space-y-3">
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-slate-400">
                Tìm việc theo khu vực
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {["Hà Nội", "Việc làm Lập Trình Viên tại Hà Nội", "Cầu Giấy", "Nam Từ Liêm"].map(
                  (tag, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs cursor-pointer transition-colors"
                    >
                      {tag}
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Widget 5: Gợi ý việc làm phù hợp */}
            {job.similar_jobs && job.similar_jobs.length > 0 && (
              <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200/70 space-y-4">
                <h3 className="font-extrabold text-slate-900 text-sm">Gợi ý việc làm phù hợp</h3>
                <div className="space-y-3">
                  {job.similar_jobs.map((s) => (
                    <Link
                      key={s.id}
                      href={`/jobs/${s.id}`}
                      className="block p-3 rounded-xl border border-slate-100 hover:border-emerald-300 hover:bg-emerald-50/30 transition-all space-y-1.5"
                    >
                      <h4 className="font-bold text-slate-800 text-xs line-clamp-1 hover:text-emerald-700">
                        {s.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 truncate">{s.company_name}</p>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#00b14f]">
                          {s.is_salary_negotiable || (!s.salary_min && !s.salary_max)
                            ? "Thoả thuận"
                            : `${s.salary_min} - ${s.salary_max} tr`}
                        </span>
                        <span className="text-slate-400">{s.district_hanoi}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Ứng tuyển TopCV & Cập nhật CV */}
      <ApplyModal
        job={job ? {
          job_id: job.id,
          title: job.title,
          company_name: job.company?.name || "Nhà tuyển dụng",
          district_hanoi: job.district_hanoi,
          salary_min: job.salary_min,
          salary_max: job.salary_max
        } : null}
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
        onApplySuccess={() => fetchApplicationStatus()}
      />

      {/* Modal xem trước CV đã nộp */}
      <CVPreviewModal
        cv={previewCvData}
        isOpen={isPreviewModalOpen}
        onClose={() => setIsPreviewModalOpen(false)}
      />

      {/* Modal yêu cầu Đăng nhập khi chưa đăng nhập */}
      <AuthRequiredModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setPendingAction(null);
        }}
        onLoginSuccess={handleAuthSuccess}
        actionTitle={pendingAction === "SAVE" ? "lưu tin tuyển dụng này" : "ứng tuyển vị trí này"}
        jobTitle={job?.title}
        companyName={job?.company?.name}
      />

      <Footer />
    </div>
  );
}

export default function JobDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <div className="flex items-center gap-2 text-slate-400 text-xs">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Đang tải thông tin việc làm...</span>
          </div>
        </div>
      }
    >
      <JobDetailContent />
    </Suspense>
  );
}
