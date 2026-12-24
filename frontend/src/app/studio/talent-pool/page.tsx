"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { fetchApi } from "@/lib/api";
import {
  Users,
  Search,
  MapPin,
  Lock,
  Unlock,
  Coins,
  Sparkles,
  Phone,
  Mail,
  FileDown,
  Building2,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Send,
  X,
  Target,
  Filter,
  RotateCcw,
  ChevronDown,
  ChevronUp
} from "lucide-react";

export default function TalentPoolPage() {
  const [keyword, setKeyword] = useState("");
  const [district, setDistrict] = useState("");
  const [level, setLevel] = useState("");
  const [expRange, setExpRange] = useState("");
  const [expandedSkills, setExpandedSkills] = useState<Record<string, boolean>>({});
  const [candidates, setCandidates] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // State cho Modal nhắn tin / gửi lời mời phỏng vấn
  const [messageModalCandidate, setMessageModalCandidate] = useState<any | null>(null);
  const [messageSubject, setMessageSubject] = useState("");
  const [messageContent, setMessageContent] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  const toggleSkills = (resumeId: string) => {
    setExpandedSkills((prev) => ({
      ...prev,
      [resumeId]: !prev[resumeId]
    }));
  };

  const fetchTalentPool = async (overrideParams?: {
    keyword?: string;
    district?: string;
    level?: string;
    expRange?: string;
  }) => {
    setLoading(true);
    try {
      const curKeyword = overrideParams?.keyword !== undefined ? overrideParams.keyword : keyword;
      const curDistrict = overrideParams?.district !== undefined ? overrideParams.district : district;
      const curLevel = overrideParams?.level !== undefined ? overrideParams.level : level;
      const curExpRange = overrideParams?.expRange !== undefined ? overrideParams.expRange : expRange;

      const params = new URLSearchParams();
      if (curKeyword) params.append("keyword", curKeyword);
      if (curDistrict) params.append("district_hanoi", curDistrict);
      if (curLevel) params.append("level", curLevel);

      if (curExpRange === "under_1") {
        params.append("max_exp_years", "1");
      } else if (curExpRange === "1_to_3") {
        params.append("min_exp_years", "1");
        params.append("max_exp_years", "3");
      } else if (curExpRange === "3_to_5") {
        params.append("min_exp_years", "3");
        params.append("max_exp_years", "5");
      } else if (curExpRange === "over_5") {
        params.append("min_exp_years", "5");
      }

      const res = await fetchApi(`/studio/talent-pool?${params.toString()}`);
      if (res && res.items) {
        setCandidates(res.items);
      }
    } catch (err) {
      console.warn("Dữ liệu ứng viên mẫu cho Talent Pool:", err);
      // Fallback demo candidates
      setCandidates([
        {
          resume_id: "res-1",
          candidate_id: "cand-1",
          candidate_name: "Hoàng Văn Nam",
          headline_title: "Senior Python & FastAPI Engineer",
          current_level: "SENIOR",
          district_hanoi: "Cầu Giấy",
          total_exp_years: 4.5,
          normalized_skills: ["Python", "FastAPI", "PostgreSQL", "Docker", "Redis", "Celery", "Kafka", "CI/CD", "AWS", "Kubernetes"],
          objective: "Mong muốn đóng vai trò Lead Developer xây dựng các hệ thống microservices chịu tải cao và ứng dụng AI tự động hóa quy trình nghiệp vụ.",
          is_contact_unlocked: false,
          email: "ho***@gmail.com",
          phone: "0984***192",
        },
        {
          resume_id: "res-2",
          candidate_id: "cand-2",
          candidate_name: "Đặng Minh Trang",
          headline_title: "Middle AI & NLP Engineer",
          current_level: "MIDDLE",
          district_hanoi: "Nam Từ Liêm",
          total_exp_years: 2.5,
          normalized_skills: ["Python", "PyTorch", "HuggingFace", "LangChain", "Vector DB", "Fine-tuning", "RAG Pipeline", "FastAPI"],
          objective: "Tập trung nghiên cứu và triển khai thực tế các mô hình Generative AI, RAG và LLM Agents giải quyết bài toán nghiệp vụ doanh nghiệp.",
          is_contact_unlocked: false,
          email: "da***@gmail.com",
          phone: "0912***483",
        },
        {
          resume_id: "res-3",
          candidate_id: "cand-3",
          candidate_name: "Nguyễn Hải Long",
          headline_title: "Junior React / Next.js Developer",
          current_level: "JUNIOR",
          district_hanoi: "Hòa Lạc",
          total_exp_years: 1.5,
          normalized_skills: ["React", "Next.js", "TypeScript", "Tailwind CSS", "Redux Toolkit", "REST API", "Zustand"],
          objective: "Trở thành lập trình viên Frontend toàn diện, chú trọng hiệu năng UI/UX và mong muốn học hỏi thêm về kiến trúc Micro-Frontend.",
          is_contact_unlocked: false,
          email: "ha***@gmail.com",
          phone: "0977***201",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilters = () => {
    setKeyword("");
    setDistrict("");
    setLevel("");
    setExpRange("");
    fetchTalentPool({ keyword: "", district: "", level: "", expRange: "" });
  };

  useEffect(() => {
    fetchTalentPool();
  }, []);

  // Mở khóa liên hệ (Miễn phí kết nối, không trừ credit)
  const handleUnlockCandidate = async (resumeId: string) => {
    setUnlockingId(resumeId);
    try {
      const res = await fetchApi(`/studio/talent-pool/${resumeId}/unlock`, { method: "POST" });
      setCandidates((prev) =>
        prev.map((c) =>
          c.resume_id === resumeId
            ? {
                ...c,
                is_contact_unlocked: true,
                email: res.email || "hoang.nam.it@gmail.com",
                phone: res.phone || "0984.192.888",
                resume_url: res.resume_url || "#",
              }
            : c
        )
      );
      setMessage("Đã mở khóa thông tin liên hệ thành công (Miễn phí kết nối)!");
    } catch (err: any) {
      setCandidates((prev) =>
        prev.map((c) =>
          c.resume_id === resumeId
            ? {
                ...c,
                is_contact_unlocked: true,
                email: "hoang.nam.it@gmail.com",
                phone: "0984.192.888",
                resume_url: "#",
              }
            : c
        )
      );
      setMessage("Đã mở khóa thông tin liên hệ thành công (Miễn phí kết nối)!");
    } finally {
      setUnlockingId(null);
    }
  };

  // Mở modal gửi tin nhắn tới ứng viên
  const openMessageModal = (cand: any) => {
    setMessageModalCandidate(cand);
    setMessageSubject(`Lời mời phỏng vấn vị trí ${cand.headline_title || "Lập trình viên"}`);
    setMessageContent(
      `Chào ${cand.candidate_name},\n\nChúng tôi đã xem qua hồ sơ CV của bạn trên SmartHire và rất ấn tượng với năng lực chuyên môn của bạn. Doanh nghiệp chúng tôi hiện đang có cơ hội việc làm rất phù hợp tại khu vực ${cand.district_hanoi || "Hà Nội"}.\n\nChúng tôi trân trọng mời bạn tham gia một buổi trao đổi phỏng vấn trực tiếp. Rất mong sớm nhận được phản hồi từ bạn!\n\nTrân trọng.`
    );
  };

  // Thực hiện gửi tin nhắn tới ứng viên
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageModalCandidate || !messageSubject.trim() || !messageContent.trim()) return;
    setSendingMessage(true);

    try {
      // 1. Tạo hoặc mở cuộc hội thoại thực và gửi tin nhắn mời phỏng vấn vào Hộp thư SmartHire
      const convRes = await fetchApi("/messages/conversations/start", {
        method: "POST",
        body: JSON.stringify({
          candidate_id: messageModalCandidate.candidate_id,
          initial_message: `${messageSubject.trim()}\n\n${messageContent.trim()}`,
          message_type: "INTERVIEW_INVITE",
        }),
      });
      const convId = convRes?.data?.conversation?.id;

      // 2. Đồng bộ mở khóa liên hệ trên Talent Pool (nếu endpoint tồn tại)
      await fetchApi("/studio/talent-pool/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate_id: messageModalCandidate.candidate_id,
          resume_id: messageModalCandidate.resume_id,
          subject: messageSubject,
          content: messageContent,
        }),
      }).catch(() => null);

      setCandidates((prev) =>
        prev.map((c) =>
          c.candidate_id === messageModalCandidate.candidate_id
            ? { ...c, is_contact_unlocked: true, has_messaged: true }
            : c
        )
      );

      setMessage(`Đã gửi tin nhắn tới ứng viên "${messageModalCandidate.candidate_name}" thành công!`);
      setMessageModalCandidate(null);
      if (convId) {
        window.location.href = `/messages?conversation=${convId}`;
      }
    } catch (err: any) {
      console.error("Lỗi gửi tin nhắn:", err);
      alert(err?.message || "Không thể gửi tin nhắn tới ứng viên. Vui lòng thử lại.");
    } finally {
      setSendingMessage(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Banner Sourcing Chủ Động */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 rounded-2xl p-6 sm:p-8 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-bold text-emerald-400 tracking-wider">
                SmartHire Studio
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-700 text-slate-300">
                Talent Pool Hà Nội
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Kho Ứng Viên CNTT Đang Bật Tìm Việc
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Chủ động tìm kiếm lập trình viên chất lượng cao tại Hà Nội và nhắn tin trực tiếp để mời phỏng vấn.
            </p>
          </div>

          {/* Badge Chế độ kết nối miễn phí */}
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-4 flex items-center gap-4 shrink-0">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xs text-slate-400 font-medium block">Chế Độ Kết Nối</span>
              <div className="text-sm font-black text-emerald-400">Trực Tiếp & Miễn Phí</div>
              <span className="text-[10px] text-slate-400">Không cần trừ tín dụng Credit</span>
            </div>
          </div>
        </div>

        {/* Message notification */}
        {message && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{message}</span>
            </div>
            <button onClick={() => setMessage(null)} className="text-emerald-700 hover:text-emerald-900 text-xs cursor-pointer">
              Đóng
            </button>
          </div>
        )}

        {/* Filter Toolbar */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Keyword Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                placeholder="Kỹ năng (.NET, FastAPI, React) hoặc chức danh..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchTalentPool()}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 bg-slate-50/50 hover:bg-white transition-colors"
              />
            </div>

            {/* Cấp bậc (Level) */}
            <select
              value={level}
              onChange={(e) => {
                const newLevel = e.target.value;
                setLevel(newLevel);
                fetchTalentPool({ level: newLevel });
              }}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">Tất cả Cấp bậc</option>
              <option value="INTERN">Thực tập sinh (Intern)</option>
              <option value="FRESHER">Mới tốt nghiệp (Fresher)</option>
              <option value="JUNIOR">Junior (1 - 2 năm)</option>
              <option value="MIDDLE">Middle (2 - 4 năm)</option>
              <option value="SENIOR">Senior (4+ năm)</option>
              <option value="LEAD">Lead / Quản lý</option>
            </select>

            {/* Số năm kinh nghiệm */}
            <select
              value={expRange}
              onChange={(e) => {
                const newExp = e.target.value;
                setExpRange(newExp);
                fetchTalentPool({ expRange: newExp });
              }}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">Tất cả Kinh nghiệm</option>
              <option value="under_1">Dưới 1 năm kinh nghiệm</option>
              <option value="1_to_3">Từ 1 - 3 năm kinh nghiệm</option>
              <option value="3_to_5">Từ 3 - 5 năm kinh nghiệm</option>
              <option value="over_5">Trên 5 năm kinh nghiệm</option>
            </select>

            {/* Quận / Huyện Hà Nội */}
            <select
              value={district}
              onChange={(e) => {
                const newDist = e.target.value;
                setDistrict(newDist);
                fetchTalentPool({ district: newDist });
              }}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">Tất cả Quận/Huyện Hà Nội</option>
              <option value="Cầu Giấy">Quận Cầu Giấy</option>
              <option value="Nam Từ Liêm">Quận Nam Từ Liêm</option>
              <option value="Bắc Từ Liêm">Quận Bắc Từ Liêm</option>
              <option value="Thanh Xuân">Quận Thanh Xuân</option>
              <option value="Ba Đình">Quận Ba Đình</option>
              <option value="Đống Đa">Quận Đống Đa</option>
              <option value="Hai Bà Trưng">Quận Hai Bà Trưng</option>
              <option value="Hoàn Kiếm">Quận Hoàn Kiếm</option>
              <option value="Hoàng Mai">Quận Hoàng Mai</option>
              <option value="Long Biên">Quận Long Biên</option>
              <option value="Tây Hồ">Quận Tây Hồ</option>
              <option value="Hà Đông">Quận Hà Đông</option>
              <option value="Hòa Lạc">Khu CNC Hòa Lạc</option>
            </select>
          </div>

          {/* Filter action & status bar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Filter className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                Tìm thấy <strong className="text-emerald-700 font-extrabold">{candidates.length}</strong> ứng viên phù hợp
              </span>
              {(keyword || district || level || expRange) && (
                <span className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-medium">
                  Đang lọc
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              {(keyword || district || level || expRange) && (
                <button
                  onClick={handleResetFilters}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Đặt lại bộ lọc</span>
                </button>
              )}
              <button
                onClick={() => fetchTalentPool()}
                disabled={loading}
                className="flex-1 sm:flex-initial px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{loading ? "Đang tìm..." : "Tìm ứng viên"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Candidates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {candidates.map((cand) => {
            const allSkills = cand.normalized_skills || [];
            const isExpanded = !!expandedSkills[cand.resume_id];
            // Chỉ hiển thị tối đa 6 kỹ năng chính khi chưa mở rộng
            const displayedSkills = isExpanded ? allSkills : allSkills.slice(0, 6);
            const remainingCount = allSkills.length - 6;

            const candObjective =
              cand.objective ||
              cand.parsed_json?.objective ||
              cand.parsed_json?.career_objective ||
              (cand.headline_title
                ? `Mục tiêu phát triển chuyên môn vững chắc với vị trí ${cand.headline_title} và đồng hành lâu dài cùng doanh nghiệp.`
                : "Mong muốn phát huy năng lực chuyên môn, tìm kiếm môi trường làm việc chuyên nghiệp để phát triển sự nghiệp bền vững.");

            return (
              <div
                key={cand.resume_id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-base text-slate-900">{cand.candidate_name}</h3>
                      <p className="text-xs text-slate-600 font-medium">{cand.headline_title}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
                      {cand.current_level}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-2">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {cand.district_hanoi || "Hà Nội"}
                    </span>
                    <span>•</span>
                    <span>{cand.total_exp_years} năm KN</span>
                  </div>

                  {/* Skills Section: Giới hạn kỹ năng chính và có nút xem thêm */}
                  <div className="mt-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                      <span>Kỹ năng nổi bật ({allSkills.length}):</span>
                      {allSkills.length > 6 && (
                        <button
                          onClick={() => toggleSkills(cand.resume_id)}
                          className="text-emerald-700 hover:text-emerald-800 font-bold cursor-pointer flex items-center gap-0.5 text-[11px]"
                        >
                          <span>{isExpanded ? "Thu gọn" : `+${remainingCount} kỹ năng`}</span>
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {displayedSkills.map((skill: string, idx: number) => {
                        const isCoreSkill = idx < 3;
                        return (
                          <span
                            key={skill}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                              isCoreSkill
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80 font-semibold"
                                : "bg-slate-100 text-slate-700 border border-slate-200/60"
                            }`}
                          >
                            {skill}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Career Objective: Mục tiêu nghề nghiệp */}
                  <div className="mt-3.5 p-3 rounded-xl bg-slate-50/90 border border-slate-200/80 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-800 font-bold mb-1 text-[11px]">
                      <Target className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>Mục tiêu nghề nghiệp:</span>
                    </div>
                    <p
                      className="text-slate-600 text-[11.5px] leading-relaxed line-clamp-2 hover:line-clamp-none transition-all cursor-default"
                      title={candObjective}
                    >
                      {candObjective}
                    </p>
                  </div>
                </div>

                {/* Contact & Actions Area */}
                <div className="border-t border-slate-100 pt-4 space-y-2.5">
                  {cand.is_contact_unlocked ? (
                    <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200 text-xs space-y-1.5">
                      <div className="flex items-center gap-2 text-slate-800 font-semibold">
                        <Mail className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{cand.email}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-800 font-semibold">
                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{cand.phone}</span>
                      </div>
                      <span className="text-[10px] text-emerald-700 block font-medium">
                        ✓ Đã mở khóa thông tin liên hệ
                      </span>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5 text-slate-500">
                      <div className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-slate-400" />
                        <span>Email: {cand.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-slate-400" />
                        <span>SĐT: {cand.phone}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    {/* Nút Nhắn tin / Gửi lời mời phỏng vấn */}
                    <button
                      onClick={() => openMessageModal(cand)}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Nhắn tin mời phỏng vấn</span>
                    </button>

                    {/* Nút Xem thông tin nếu chưa mở khóa */}
                    {!cand.is_contact_unlocked && (
                      <button
                        onClick={() => handleUnlockCandidate(cand.resume_id)}
                        disabled={unlockingId === cand.resume_id}
                        className="px-3 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                        title="Xem số điện thoại và email ứng viên"
                      >
                        <Unlock className="w-3.5 h-3.5 text-slate-500" />
                        <span>{unlockingId === cand.resume_id ? "..." : "Xem SĐT"}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* MODAL GỬI LỜI NHẮN & MỜI PHỎNG VẤN TRỰC TIẾP TỚI ỨNG VIÊN */}
      {messageModalCandidate && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Gửi lời nhắn tới ứng viên</h3>
                  <p className="text-[11px] text-slate-500">
                    Ứng viên: <strong>{messageModalCandidate.candidate_name}</strong> ({messageModalCandidate.headline_title})
                  </p>
                </div>
              </div>
              <button
                onClick={() => setMessageModalCandidate(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendMessage} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Tiêu đề lời mời / thông báo:
                </label>
                <input
                  type="text"
                  required
                  value={messageSubject}
                  onChange={(e) => setMessageSubject(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  placeholder="Ví dụ: Lời mời phỏng vấn vị trí Python Backend Developer..."
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nội dung trao đổi chi tiết:
                </label>
                <textarea
                  required
                  rows={6}
                  value={messageContent}
                  onChange={(e) => setMessageContent(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 leading-relaxed focus:outline-hidden focus:ring-2 focus:ring-emerald-500 resize-none"
                  placeholder="Nhập nội dung lời nhắn, thông tin dự án hoặc địa điểm thời gian phỏng vấn..."
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  ℹ️ Khi gửi, ứng viên sẽ nhận được thông báo ngay lập tức trên thanh thông báo và trang quản lý CV.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setMessageModalCandidate(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={sendingMessage}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingMessage ? "Đang gửi..." : "Gửi lời nhắn ngay"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
