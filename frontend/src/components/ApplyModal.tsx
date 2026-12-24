"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Folder,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  FileText,
  Eye,
  Check,
  Loader2
} from "lucide-react";
import { fetchApi, getApiBaseUrl } from "@/lib/api";
import CVPreviewModal, { CVData } from "./CVPreviewModal";

interface JobItem {
  job_id: string;
  title: string;
  company_name: string;
  district_hanoi?: string;
  salary_min?: number;
  salary_max?: number;
}

interface ApplyModalProps {
  job: JobItem | null;
  isOpen: boolean;
  onClose: () => void;
  onApplySuccess?: () => void;
}

export default function ApplyModal({
  job,
  isOpen,
  onClose,
  onApplySuccess
}: ApplyModalProps) {
  const router = useRouter();
  const [cvList, setCvList] = useState<CVData[]>([]);
  const [selectedCvId, setSelectedCvId] = useState<string>("");
  const [isLoadingCvs, setIsLoadingCvs] = useState<boolean>(true);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [showAllCvs, setShowAllCvs] = useState<boolean>(false);

  // File CV chọn từ máy tạm thời ở Client (Chưa lưu DB & Chưa phân tích AI)
  const [pendingLocalFile, setPendingLocalFile] = useState<File | null>(null);
  const [pendingLocalBlobUrl, setPendingLocalBlobUrl] = useState<string | null>(null);

  const [desiredLocations, setDesiredLocations] = useState<string[]>(["Hà Nội"]);
  const [allowAiAnalysis, setAllowAiAnalysis] = useState<boolean>(true);
  const [agreeTerms, setAgreeTerms] = useState<boolean>(true);
  const [showTermsError, setShowTermsError] = useState<boolean>(false);
  
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Trạng thái đã từng nộp hồ sơ vào vị trí này
  const [existingApp, setExistingApp] = useState<{
    id: string;
    status: string;
    applied_at: string;
    cv_title: string;
    snapshot_resume_url?: string;
  } | null>(null);

  // Preview CV state
  const [previewingCv, setPreviewingCv] = useState<CVData | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Lấy danh sách CV đã ứng tuyển trước đó và CV khả dụng từ Database qua API
  const loadAppliedResumes = async () => {
    setIsLoadingCvs(true);
    try {
      const items = await fetchApi("/candidate/resumes/for-apply");
      if (Array.isArray(items) && items.length > 0) {
        const hostUrl = getApiBaseUrl().replace("/api/v1", "");
        const formattedCvs: CVData[] = items.map((item: any) => {
          let resolvedFileUrl = undefined;
          if (item.file_url) {
            resolvedFileUrl = item.file_url.startsWith("http")
              ? item.file_url
              : `${hostUrl}${item.file_url}`;
          }

          return {
            id: item.id,
            title: item.title || "CV",
            type: item.type || "CV online",
            updatedAt: item.updated_at || "",
            isRecent: Boolean(item.is_recent),
            applicationId: item.application_id || undefined,
            cvBuilderDocumentId: item.cv_builder_document_id || undefined,
            resumeId: item.resume_id || undefined,
            sourceType: item.source_type || undefined,
            fileUrl: resolvedFileUrl,
            theme_color_hex: item.theme_color_hex || undefined,
            candidate_name: item.candidate_name || undefined,
            candidate_title: item.candidate_title || undefined,
            content: item.content
          };
        });

        setCvList(formattedCvs);
        // Tự động chọn CV ứng tuyển gần nhất
        const recent = formattedCvs.find((c) => c.isRecent) || formattedCvs[0];
        setSelectedCvId(recent.id);
      } else {
        setCvList([]);
        setSelectedCvId("");
      }
    } catch (err) {
      console.error("Lỗi khi tải danh sách CV đã ứng tuyển:", err);
      setCvList([]);
    } finally {
      setIsLoadingCvs(false);
    }
  };

  // Kiểm tra xem ứng viên đã từng nộp hồ sơ vào job này chưa
  const checkApplicationStatus = async () => {
    if (!job?.job_id) return;
    try {
      const res = await fetchApi(`/candidate/jobs/${job.job_id}/application-status`);
      if (res && res.has_applied && res.application) {
        setExistingApp(res.application);
      } else {
        setExistingApp(null);
      }
    } catch {
      setExistingApp(null);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setSubmitSuccess(null);
      setSubmitError(null);
      setShowTermsError(false);
      setExistingApp(null);
      setShowAllCvs(false);
      // Hủy bỏ file local tạm thời khi đóng modal mà chưa nộp
      if (pendingLocalBlobUrl) {
        URL.revokeObjectURL(pendingLocalBlobUrl);
      }
      setPendingLocalFile(null);
      setPendingLocalBlobUrl(null);
      setCvList((prev) => prev.filter((c) => c.id !== "local-pending-cv"));
      return;
    }

    loadAppliedResumes();
    checkApplicationStatus();
  }, [isOpen, job?.job_id]);

  if (!isOpen || !job) return null;

  // Xử lý chọn file CV từ máy tính: CHƯA LƯU VÀO DB VÀ CHƯA PHÂN TÍCH AI
  // Chỉ lưu tạm file và tạo Object URL xem trước ở client
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Kiểm tra định dạng hợp lệ
    const validExtensions = [".pdf", ".doc", ".docx"];
    const ext = "." + (file.name.split(".").pop()?.toLowerCase() || "");
    if (!validExtensions.includes(ext) && file.type !== "application/pdf") {
      setSubmitError("Định dạng file không hỗ trợ. Vui lòng chọn file .pdf, .doc hoặc .docx.");
      return;
    }

    // Kiểm tra dung lượng file (dưới 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setSubmitError("Kích thước file vượt quá 5MB. Vui lòng chọn file nhỏ hơn.");
      return;
    }

    setSubmitError(null);

    // Thu hồi Blob URL cũ nếu có
    if (pendingLocalBlobUrl) {
      URL.revokeObjectURL(pendingLocalBlobUrl);
    }

    const blobUrl = URL.createObjectURL(file);
    setPendingLocalFile(file);
    setPendingLocalBlobUrl(blobUrl);

    const tempId = "local-pending-cv";
    const tempCv: CVData = {
      id: tempId,
      title: file.name,
      type: "CV từ máy tính (Sẵn sàng nộp)",
      updatedAt: "Vừa chọn từ máy",
      isRecent: true,
      sourceType: "RESUME",
      fileUrl: blobUrl
    };

    // Đưa CV vừa chọn lên đầu danh sách và chọn CV này
    setCvList((prev) => [
      tempCv,
      ...prev.filter((c) => c.id !== tempId).map((c) => ({ ...c, isRecent: false }))
    ]);
    setSelectedCvId(tempId);

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Hủy bỏ file local tạm thời nếu người dùng không muốn dùng nữa
  const handleRemovePendingFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (pendingLocalBlobUrl) {
      URL.revokeObjectURL(pendingLocalBlobUrl);
    }
    setPendingLocalFile(null);
    setPendingLocalBlobUrl(null);
    setCvList((prev) => {
      const filtered = prev.filter((c) => c.id !== "local-pending-cv");
      if (selectedCvId === "local-pending-cv") {
        const nextSelected = filtered.find((c) => c.isRecent) || filtered[0];
        setSelectedCvId(nextSelected ? nextSelected.id : "");
      }
      return filtered;
    });
  };

  // Xử lý nộp đơn ứng tuyển:
  // CHỈ KHI BẤM NÚT NÀY MỚI TIẾN HÀNH UPLOAD LƯU DB VÀ PHÂN TÍCH AI (NẾU DÙNG FILE MÁY TÍNH)
  const handleApply = async () => {
    if (!agreeTerms) {
      setShowTermsError(true);
      return;
    }
    if (!selectedCvId && cvList.length > 0) {
      setSubmitError("Vui lòng chọn một bản CV để ứng tuyển.");
      return;
    }

    setShowTermsError(false);
    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      let actualResumeId: string | undefined = undefined;

      // Nếu ứng viên chọn nộp bằng file từ máy tính: BÂY GIỜ MỚI UPLOAD, LƯU DB VÀ PHÂN TÍCH AI
      if (selectedCvId === "local-pending-cv" && pendingLocalFile) {
        const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
        const formData = new FormData();
        formData.append("file", pendingLocalFile);

        const uploadEndpoint = `${getApiBaseUrl()}/cv-builder/upload`;
        const uploadRes = await fetch(uploadEndpoint, {
          method: "POST",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: formData
        });

        if (!uploadRes.ok) {
          throw new Error("Tải CV lên máy chủ và phân tích thất bại. Vui lòng thử lại.");
        }

        const uploadData = await uploadRes.json();
        actualResumeId = uploadData.id;
      }

      const chosenCv = cvList.find((c) => c.id === selectedCvId);
      const payload: any = {
        update_cv: Boolean(existingApp)
      };

      if (actualResumeId) {
        payload.resume_id = actualResumeId;
      } else if (chosenCv?.applicationId) {
        payload.application_id = chosenCv.applicationId;
      } else if (chosenCv?.cvBuilderDocumentId) {
        payload.cv_builder_document_id = chosenCv.cvBuilderDocumentId;
      } else if (chosenCv?.resumeId) {
        payload.resume_id = chosenCv.resumeId;
      }

      const res: any = await fetchApi(`/candidate/jobs/${job.job_id}/apply`, {
        method: "POST",
        body: JSON.stringify(payload)
      });

      if (onApplySuccess) onApplySuccess();

      // Dọn dẹp blob URL sau khi nộp thành công
      if (pendingLocalBlobUrl) {
        URL.revokeObjectURL(pendingLocalBlobUrl);
      }

      if (res && res.application_id) {
        onClose();
        router.push(`/apply-job-success?application_id=${res.application_id}&job_id=${job.job_id}`);
        return;
      }

      if (existingApp) {
        setSubmitSuccess("Thay đổi CV ứng tuyển thành công! Nhà tuyển dụng sẽ nhận được bản CV mới nhất của bạn.");
      } else {
        setSubmitSuccess("Ứng tuyển thành công! Nhà tuyển dụng sẽ xem xét hồ sơ của bạn sớm nhất.");
      }
    } catch (err: any) {
      if (err.status === 409 || (err.message && err.message.includes("đã ứng tuyển job này trước đó"))) {
        setExistingApp({
          id: "",
          status: "PENDING",
          applied_at: "trước đó",
          cv_title: "CV đã nộp"
        });
        setSubmitError("Bạn đã ứng tuyển job này trước đó rồi. Bạn có muốn thay đổi CV ứng tuyển bằng CV mới không? Hãy chọn CV bên dưới và bấm xác nhận.");
      } else if (err.message && err.message.includes("đã nộp đơn")) {
        setSubmitError("Bạn đã nộp hồ sơ ứng tuyển vào vị trí này trước đó. Vui lòng theo dõi trạng thái trong mục Đơn đã nộp.");
      } else {
        setSubmitError(err.message || "Nộp hồ sơ ứng tuyển thất bại. Vui lòng kiểm tra lại đăng nhập.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-150">
        <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] overflow-hidden">
          {/* Header Modal */}
          <div className="flex items-start justify-between px-6 py-5 border-b border-slate-100 bg-white">
            <div className="space-y-0.5">
              <h2 className="text-xl font-bold text-slate-900">Ứng tuyển</h2>
              <p className="text-sm font-semibold text-slate-600 line-clamp-1">
                {job.title}
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Content */}
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-slate-800">
            {submitSuccess ? (
              <div className="py-8 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
                  <Check className="w-8 h-8 stroke-[3]" />
                </div>
                <h3 className="text-lg font-bold text-slate-900">
                  Nộp hồ sơ thành công!
                </h3>
                <p className="text-xs text-slate-600 max-w-sm mx-auto leading-relaxed">
                  {submitSuccess}
                </p>
                <div className="pt-4">
                  <button
                    onClick={onClose}
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
                  >
                    Đóng cửa sổ
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Thông báo nếu đã từng ứng tuyển job này trước đó */}
                {existingApp && (
                  <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-300 text-amber-950 space-y-2.5 shadow-2xs animate-in fade-in duration-200">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-amber-200/90 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                        <AlertCircle className="w-5 h-5 text-amber-700" />
                      </div>
                      <div className="text-xs space-y-1.5 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-amber-950 text-sm">
                            Bạn đã ứng tuyển job này trước đó rồi
                          </h4>
                          {existingApp.status && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-200/80 text-amber-900">
                              {existingApp.status === "PENDING"
                                ? "Đang chờ duyệt"
                                : existingApp.status}
                            </span>
                          )}
                        </div>
                        <p className="text-amber-900 leading-relaxed">
                          Hồ sơ đã nộp lúc <strong>{existingApp.applied_at || "trước đó"}</strong> với CV:{" "}
                          <span className="font-bold underline text-amber-950">
                            {existingApp.cv_title}
                          </span>.
                        </p>
                        <div className="pt-1 border-t border-amber-200/60 font-bold text-amber-950 flex items-center gap-1.5">
                          <span>👉 Bạn có muốn thay đổi CV ứng tuyển bằng CV mới không?</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Section: Chọn CV để ứng tuyển */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm font-bold text-slate-900">
                    <div className="flex items-center gap-2">
                      <Folder className="w-5 h-5 text-emerald-600 fill-emerald-600/20" />
                      <span>
                        {existingApp
                          ? "Chọn CV mới để thay đổi bản ứng tuyển:"
                          : "Chọn CV để ứng tuyển"}
                      </span>
                    </div>
                    {cvList.length > 5 && (
                      <span className="text-[11px] font-medium text-slate-400">
                        {showAllCvs ? `Tất cả ${cvList.length} CV` : "Hiển thị 5 CV gần nhất"}
                      </span>
                    )}
                  </div>

                  {/* List of CV Options từ Database (Cuộn độc lập, tối đa 5 CV hiển thị mặc định) */}
                  <div className="space-y-2.5 max-h-[240px] overflow-y-auto pr-1">
                    {isLoadingCvs ? (
                      <div className="py-8 flex flex-col items-center justify-center gap-2 text-slate-400 bg-slate-50/50 rounded-2xl border border-slate-100">
                        <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
                        <span className="text-xs">Đang tải danh sách CV đã ứng tuyển...</span>
                      </div>
                    ) : cvList.length === 0 ? (
                      <div className="py-6 px-4 text-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50">
                        <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-xs font-semibold text-slate-700">Chưa có CV nào trong hồ sơ của bạn</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Hãy tải lên CV từ máy tính bên dưới để tiến hành nộp hồ sơ ứng tuyển.
                        </p>
                      </div>
                    ) : (
                      <>
                        {(showAllCvs ? cvList : cvList.slice(0, 5)).map((cv) => {
                          const isSelected = selectedCvId === cv.id;
                          const isPendingLocal = cv.id === "local-pending-cv";
                          return (
                            <div
                              key={cv.id}
                              onClick={() => setSelectedCvId(cv.id)}
                              className={`flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer ${
                                isSelected
                                  ? isPendingLocal
                                    ? "border-amber-500 bg-amber-50/30 shadow-xs ring-1 ring-amber-500/40"
                                    : "border-emerald-500 bg-emerald-50/20 shadow-xs ring-1 ring-emerald-500/30"
                                  : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/60"
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {/* Custom Radio Circle */}
                                <div
                                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                                    isSelected
                                      ? isPendingLocal
                                        ? "border-amber-600 bg-white"
                                        : "border-emerald-600 bg-white"
                                      : "border-slate-300 bg-white"
                                  }`}
                                >
                                  {isSelected && (
                                    <div
                                      className={`w-2 h-2 rounded-full ${
                                        isPendingLocal ? "bg-amber-600" : "bg-emerald-600"
                                      }`}
                                    />
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs font-bold text-slate-900 truncate">
                                      {cv.title}
                                    </span>
                                    {isPendingLocal ? (
                                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                                        CV từ máy tính - Chờ nộp
                                      </span>
                                    ) : cv.isRecent ? (
                                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                                        CV ứng tuyển gần nhất
                                      </span>
                                    ) : null}
                                  </div>
                                  <p className="text-[11px] text-slate-400 font-normal truncate mt-0.5">
                                    {cv.type}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {/* Nút Xem CV chuẩn Ảnh 2 */}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPreviewingCv(cv);
                                  }}
                                  className="px-2.5 py-1 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 text-xs font-bold transition-colors shrink-0"
                                >
                                  Xem
                                </button>
                                {isPendingLocal && (
                                  <button
                                    type="button"
                                    onClick={handleRemovePendingFile}
                                    title="Hủy chọn file này"
                                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {/* Nút Xem thêm / Thu gọn khi danh sách nhiều hơn 5 CV */}
                        {cvList.length > 5 && (
                          <div className="flex items-center justify-center pt-0.5 pb-0.5">
                            <button
                              type="button"
                              onClick={() => setShowAllCvs(!showAllCvs)}
                              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer transition-colors py-1 px-3 rounded-lg hover:bg-emerald-50"
                            >
                              {showAllCvs ? (
                                <>▲ Thu gọn (chỉ hiển thị 5 CV gần nhất)</>
                              ) : (
                                <>▼ Xem thêm ({cvList.length - 5}) CV đã ứng tuyển khác</>
                              )}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Khung Tải lên CV mới từ máy tính (CỐ ĐỊNH, NẰM NGOÀI SCROLLDOWN) */}
                  <div
                    onClick={() => !isSubmitting && fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-colors ${
                      pendingLocalFile
                        ? "border-amber-400 bg-amber-50/20 hover:bg-amber-50/40"
                        : "border-slate-300 hover:border-emerald-500 bg-slate-50/60 hover:bg-emerald-50/20"
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-700 mb-1">
                      <UploadCloud className={`w-5 h-5 ${pendingLocalFile ? "text-amber-600" : "text-slate-400"}`} />
                      <span>
                        {pendingLocalFile
                          ? `Đã chọn: ${pendingLocalFile.name}`
                          : "Tải lên CV từ máy tính, chọn hoặc kéo thả"}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mb-2.5">
                      {pendingLocalFile
                        ? "File sẽ chỉ được lưu vào hệ thống & phân tích AI khi bạn bấm xác nhận ứng tuyển."
                        : "Hỗ trợ định dạng .doc, .docx, pdf có kích thước dưới 5MB"}
                    </p>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 ${
                        pendingLocalFile
                          ? "bg-amber-200/80 hover:bg-amber-300 text-amber-900"
                          : "bg-slate-200/80 hover:bg-slate-300 text-slate-700"
                      }`}
                    >
                      {pendingLocalFile ? "Đổi file khác" : "Chọn CV"}
                    </button>
                  </div>
                </div>

                {/* Section: Địa điểm làm việc mong muốn * (Ảnh 2) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-900 flex items-center gap-1">
                    <span>Địa điểm làm việc mong muốn</span>
                    <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-white">
                    {desiredLocations.map((loc) => (
                      <span
                        key={loc}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold"
                      >
                        {loc}
                        <button
                          type="button"
                          onClick={() =>
                            setDesiredLocations((prev) =>
                              prev.filter((l) => l !== loc)
                            )
                          }
                          className="text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const newLoc = prompt("Nhập địa điểm mong muốn (Ví dụ: Cầu Giấy, Ba Đình...):");
                        if (newLoc && !desiredLocations.includes(newLoc.trim())) {
                          setDesiredLocations((prev) => [...prev, newLoc.trim()]);
                        }
                      }}
                      className="text-xs text-slate-400 hover:text-emerald-600 font-medium px-2 py-1"
                    >
                      + Thêm khu vực
                    </button>
                  </div>
                </div>

                {/* 2 Checkbox cam kết chuẩn 100% Ảnh 2 */}
                <div className="space-y-2.5 pt-1 text-xs text-slate-700">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowAiAnalysis}
                      onChange={(e) => setAllowAiAnalysis(e.target.checked)}
                      className="mt-0.5 rounded-sm border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                    />
                    <span>
                      Cho phép SmartHire sử dụng{" "}
                      <span className="text-slate-900 font-bold underline cursor-pointer">
                        công nghệ AI
                      </span>{" "}
                      để phân tích độ phù hợp CV của bạn
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={agreeTerms}
                      onChange={(e) => {
                        setAgreeTerms(e.target.checked);
                        if (e.target.checked) setShowTermsError(false);
                      }}
                      className="mt-0.5 rounded-sm border-slate-300 text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                    />
                    <span>
                      Tôi đã đọc và đồng ý với{" "}
                      <span className="text-slate-900 font-bold underline cursor-pointer">
                        "Thoả thuận sử dụng dữ liệu cá nhân"
                      </span>{" "}
                      của Nhà tuyển dụng
                    </span>
                  </label>

                  {/* Cảnh báo lỗi chữ đỏ nếu chưa tick */}
                  {showTermsError && (
                    <p className="text-[11px] text-rose-600 font-medium pt-0.5">
                      Vui lòng đồng ý với Thoả thuận sử dụng dữ liệu cá nhân
                    </p>
                  )}
                </div>

                {submitError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* Nút to màu xanh lá / hổ phách: Nộp hồ sơ hoặc Xác nhận thay đổi bằng CV mới */}
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={isSubmitting || cvList.length === 0}
                    onClick={handleApply}
                    className={`w-full py-3.5 rounded-2xl text-white text-sm font-black shadow-md transition-all hover:scale-[1.01] disabled:opacity-50 ${
                      existingApp
                        ? "bg-amber-600 hover:bg-amber-700 shadow-amber-600/30"
                        : "bg-[#00b14f] hover:bg-[#009b45] shadow-emerald-600/30"
                    }`}
                  >
                    {isSubmitting ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          {selectedCvId === "local-pending-cv"
                            ? "Đang tải lên, phân tích CV & nộp hồ sơ..."
                            : existingApp
                            ? "Đang cập nhật CV mới..."
                            : "Đang gửi hồ sơ..."}
                        </span>
                      </span>
                    ) : existingApp ? (
                      "Xác nhận thay đổi bằng CV mới này"
                    ) : (
                      "Nộp hồ sơ ứng tuyển"
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Modal Xem trước CV */}
      <CVPreviewModal
        cv={previewingCv}
        isOpen={Boolean(previewingCv)}
        onClose={() => setPreviewingCv(null)}
        onSelectAndApply={(selected) => {
          setSelectedCvId(selected.id);
        }}
      />
    </>
  );
}
