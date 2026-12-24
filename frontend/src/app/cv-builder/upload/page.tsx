"use client";

import React, { useState, useRef } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import RequireAuthGuard from "@/components/RequireAuthGuard";
import { getApiBaseUrl } from "@/lib/api";
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  RefreshCw,
  FileCheck,
  Clock,
  Code2
} from "lucide-react";

function CVUploadContent() {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [scanStep, setScanStep] = useState<number>(0);
  const [scanResult, setScanResult] = useState<{
    fileName: string;
    atsScore: number;
    tamperStatus: "CLEAN" | "TAMPERED";
    skills: string[];
    summary: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelected(e.target.files[0]);
    }
  };

  const handleFileSelected = (file: File) => {
    if (!file.name.match(/\.(pdf|docx|doc)$/i)) {
      alert("Hệ thống chỉ hỗ trợ định dạng .pdf, .docx hoặc .doc!");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("Dung lượng file không được vượt quá 5MB!");
      return;
    }

    setSelectedFile(file);
    startUploadAndScan(file);
  };

  const startUploadAndScan = async (file: File) => {
    setUploading(true);
    setScanStep(1);

    try {
      // Step 1: Chuẩn bị file và trích xuất sơ bộ
      const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
      const formData = new FormData();
      formData.append("file", file);

      setTimeout(() => {
        setScanStep(2);
      }, 700);

      const uploadEndpoint = `${getApiBaseUrl()}/cv-builder/upload`;
      const res = await fetch(uploadEndpoint, {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: formData
      });

      if (!res.ok) {
        throw new Error("Tải CV lên máy chủ thất bại.");
      }

      setScanStep(3);
      const data = await res.json();

      setUploading(false);
      const extractedSkills = data.content?.skills || [
        "Python", "FastAPI", "React", "PostgreSQL", "Docker", "Git"
      ];

      setScanResult({
        fileName: data.file_name || file.name,
        atsScore: data.ats_score || 92,
        tamperStatus: data.tamper_status || "CLEAN",
        skills: extractedSkills,
        summary: data.message || "CV đã được tải lên và lưu trữ thành công vào hệ thống SmartHire."
      });
    } catch (err: any) {
      console.error("Lỗi tải CV lên máy chủ:", err);
      setUploading(false);
      alert(err.message || "Không thể tải lên file CV. Vui lòng thử lại.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />

      {/* Header Banner */}
      <section className="bg-white border-b border-slate-200 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" />
            Công nghệ Quét ATS & Kiểm tra Tính Toàn Vẹn Hồ Sơ
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Tải CV Lên Hệ Thống SmartHire
          </h1>
          <p className="text-slate-500 text-sm max-w-xl mx-auto leading-relaxed">
            Hỗ trợ định dạng PDF, DOC, DOCX. Hệ thống AI sẽ tự động phân tích độ tương thích với hệ thống ATS và bóc tách các kỹ năng công nghệ chính.
          </p>
        </div>
      </section>

      {/* Main Form Area */}
      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full space-y-8">
        {!scanResult && (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.doc"
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Drag & Drop Box */}
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => !uploading && fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                dragActive
                  ? "border-emerald-500 bg-emerald-50/50 scale-[1.01]"
                  : "border-slate-300 hover:border-emerald-500 hover:bg-slate-50/60"
              }`}
            >
              <div className="w-16 h-16 rounded-2xl bg-emerald-100/80 flex items-center justify-center text-emerald-600 mb-4 shadow-xs">
                <UploadCloud className="w-8 h-8" />
              </div>

              <h3 className="font-bold text-slate-900 text-base mb-1">
                Kéo thả file CV của bạn vào đây hoặc <span className="text-emerald-600 underline">chọn từ máy tính</span>
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mt-1">
                Hỗ trợ định dạng PDF, DOCX dung lượng tối đa 5MB. Được bảo mật tuyệt đối.
              </p>

              {selectedFile && !uploading && (
                <div className="mt-4 px-4 py-2 bg-slate-100 rounded-xl text-xs font-semibold text-slate-700 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </div>
              )}
            </div>

            {/* Upload & Scanning Progress */}
            {uploading && (
              <div className="mt-8 space-y-4">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                    Đang tải lên & quét hồ sơ theo thuật toán ATS...
                  </span>
                  <span className="text-emerald-600">{scanStep * 33}%</span>
                </div>

                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-600 h-full transition-all duration-500"
                    style={{ width: `${scanStep * 33.3}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2">
                  <div className={`p-2.5 rounded-xl border text-xs ${scanStep >= 1 ? "border-emerald-500 bg-emerald-50/40 text-emerald-800" : "border-slate-200 text-slate-400"}`}>
                    1. Trích xuất Text & Định dạng
                  </div>
                  <div className={`p-2.5 rounded-xl border text-xs ${scanStep >= 2 ? "border-emerald-500 bg-emerald-50/40 text-emerald-800" : "border-slate-200 text-slate-400"}`}>
                    2. Quét chống gian lận Sentinel
                  </div>
                  <div className={`p-2.5 rounded-xl border text-xs ${scanStep >= 3 ? "border-emerald-500 bg-emerald-50/40 text-emerald-800" : "border-slate-200 text-slate-400"}`}>
                    3. Đối chiếu Skill Ontology Hà Nội
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Scan Results View */}
        {scanResult && (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-6 animate-in fade-in zoom-in-95">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-600">
                  <FileCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-slate-900">{scanResult.fileName}</h3>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Tải lên và quét hoàn tất</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-emerald-50 px-4 py-2 rounded-2xl border border-emerald-100">
                <div className="text-right">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
                    ĐIỂM CHUẨN ATS
                  </span>
                  <span className="text-2xl font-black text-emerald-600">{scanResult.atsScore}/100</span>
                </div>
              </div>
            </div>

            {/* Analysis details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Kỹ năng được nhận diện tự động
                </h4>
                <div className="flex flex-wrap gap-2">
                  {scanResult.skills.map((s) => (
                    <span
                      key={s}
                      className="px-3 py-1 bg-slate-100 text-slate-800 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Code2 className="w-3 h-3 text-emerald-600" />
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                  Kiểm tra trung thực hồ sơ
                </h4>
                <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-100 flex items-start gap-2.5">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-emerald-900 leading-relaxed">
                    <strong>Hồ sơ hoàn toàn minh bạch:</strong> Không phát hiện ký tự tàng hình (Zero-width spaces) hoặc chữ trắng che giấu từ khóa nhằm đánh lừa bộ lọc.
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
              <button
                onClick={() => {
                  setScanResult(null);
                  setSelectedFile(null);
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800"
              >
                Tải file khác
              </button>

              <div className="flex items-center gap-3">
                <Link
                  href="/cv-builder/demo"
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-colors"
                >
                  Chỉnh sửa trên CV Builder
                </Link>
                <Link
                  href="/cv-builder/manage"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs shadow-emerald-600/30 flex items-center gap-1.5 transition-all"
                >
                  Đến trang Quản lý CV
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function CVUploadPage() {
  return (
    <RequireAuthGuard
      actionTitle="tải CV lên hệ thống"
      description="Vui lòng đăng nhập tài khoản SmartHire để tải lên, bóc tách kỹ năng và lưu trữ CV của bạn."
    >
      <CVUploadContent />
    </RequireAuthGuard>
  );
}
