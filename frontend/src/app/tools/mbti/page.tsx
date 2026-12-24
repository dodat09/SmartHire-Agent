"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  Brain,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Compass,
  Star,
  Award
} from "lucide-react";

interface Question {
  id: number;
  text: string;
  dimension: "EI" | "SN" | "TF" | "JP";
  optionA: { text: string; trait: "E" | "S" | "T" | "J" };
  optionB: { text: string; trait: "I" | "N" | "F" | "P" };
}

const MBTI_QUESTIONS: Question[] = [
  {
    id: 1,
    text: "Sau một tuần làm việc căng thẳng, bạn thường muốn nạp lại năng lượng bằng cách nào?",
    dimension: "EI",
    optionA: { text: "Tụ tập bạn bè, tham gia tiệc tùng hoặc các sự kiện sôi động", trait: "E" },
    optionB: { text: "Ở nhà một mình, đọc sách, xem phim hoặc chơi game yên tĩnh", trait: "I" }
  },
  {
    id: 2,
    text: "Khi tiếp cận một vấn đề mới trong công việc, bạn thường chú ý đến điều gì đầu tiên?",
    dimension: "SN",
    optionA: { text: "Các sự thật cụ thể, số liệu thực tế và các bước thực thi rõ ràng", trait: "S" },
    optionB: { text: "Bức tranh toàn cảnh, các khả năng tiềm ẩn và ý tưởng đột phá", trait: "N" }
  },
  {
    id: 3,
    text: "Khi đưa ra một quyết định quan trọng, yếu tố nào chi phối bạn nhiều nhất?",
    dimension: "TF",
    optionA: { text: "Tư duy logic, nguyên tắc công bằng và tính hiệu quả khách quan", trait: "T" },
    optionB: { text: "Cảm xúc của những người liên quan, giá trị nhân văn và sự hòa hợp", trait: "F" }
  },
  {
    id: 4,
    text: "Phong cách chuẩn bị cho một chuyến du lịch hoặc một tuần làm việc của bạn là gì?",
    dimension: "JP",
    optionA: { text: "Lên kế hoạch chi tiết từ trước, lập lịch trình cụ thể từng ngày", trait: "J" },
    optionB: { text: "Linh hoạt tùy hứng, để mọi thứ diễn ra tự nhiên theo cảm hứng", trait: "P" }
  },
  {
    id: 5,
    text: "Trong một cuộc họp đông người, bạn có xu hướng:",
    dimension: "EI",
    optionA: { text: "Chủ động phát biểu, chia sẻ ý kiến ngay khi nảy ra suy nghĩ", trait: "E" },
    optionB: { text: "Lắng nghe, quan sát kỹ lưỡng và chỉ nói khi đã suy nghĩ thấu đáo", trait: "I" }
  },
  {
    id: 6,
    text: "Khi giải quyết công việc, bạn cảm thấy hài lòng nhất khi:",
    dimension: "JP",
    optionA: { text: "Đã hoàn thành xong mọi checklist và đóng lại dự án dứt điểm", trait: "J" },
    optionB: { text: "Để ngỏ nhiều phương án và sẵn sàng thích ứng với thay đổi mới", trait: "P" }
  }
];

const MBTI_TYPES: Record<string, { title: string; subtitle: string; desc: string; careers: string[] }> = {
  INTJ: {
    title: "INTJ - Nhà Chiến Lược (Architect)",
    subtitle: "Tư duy chiến lược, độc lập và hướng tới sự hoàn hảo",
    desc: "Những người có tư duy phân tích sâu sắc, tầm nhìn xa và luôn tìm cách tối ưu hóa các hệ thống phức tạp.",
    careers: ["Software Architect", "Data Scientist", "Giám đốc Chiến lược", "Kỹ sư AI"]
  },
  INTP: {
    title: "INTP - Nhà Tư Duy (Logician)",
    subtitle: "Yêu thích sự sáng tạo logic và giải mã quy luật",
    desc: "Những nhà tư tưởng độc lập, thích tìm kiếm bản chất chân lý và thử nghiệm các lý thuyết đột phá.",
    careers: ["Backend Developer", "Chuyên gia Nghiên cứu R&D", "Giáo sư Toán học", "Bảo mật mạng"]
  },
  ENTJ: {
    title: "ENTJ - Nhà Chỉ Huy (Commander)",
    subtitle: "Lãnh đạo quyết đoán, định hướng mục tiêu mạnh mẽ",
    desc: "Những người có tố chất lãnh đạo bẩm sinh, biến tầm nhìn thành hành động và dẫn dắt đội ngũ bứt phá.",
    careers: ["CEO / Khởi nghiệp", "Tech Lead", "Giám đốc Dự án (PM)", "Quản lý Vận hành"]
  },
  ENTP: {
    title: "ENTP - Người Tranh Biện (Debater)",
    subtitle: "Nhanh trí, tò mò và không ngại thử thách",
    desc: "Những người có khả năng biện luận sắc bén, không ngừng tìm kiếm ý tưởng mới và giải pháp khác biệt.",
    careers: ["Product Manager", "Chuyên gia Tư vấn Doanh nghiệp", "Creative Director", "Nhà đầu tư mạo hiểm"]
  },
  ENFP: {
    title: "ENFP - Người Truyền Cảm Hứng (Campaigner)",
    subtitle: "Nhiệt huyết, sáng tạo và gắn kết con người",
    desc: "Những người giàu năng lượng tích cực, luôn tìm thấy tiềm năng ở người khác và khơi nguồn cảm hứng.",
    careers: ["Marketing Manager", "HR Headhunter", "Chuyên gia Đào tạo", "PR & Truyền thông"]
  },
  INFJ: {
    title: "INFJ - Người Cố Vấn (Advocate)",
    subtitle: "Lý tưởng sâu sắc, tận tâm và thấu cảm",
    desc: "Nhóm tính cách hiếm có với trực giác phi thường, luôn khao khát giúp đỡ mọi người và hoàn thiện xã hội.",
    careers: ["Chuyên gia Tâm lý", "UX Researcher", "Cố vấn Hướng nghiệp", "Biên kịch / Tác giả"]
  },
  ISTJ: {
    title: "ISTJ - Người Trách Nhiệm (Logistician)",
    subtitle: "Nguyên tắc, kỷ luật và đáng tin cậy tuyệt đối",
    desc: "Những người làm việc cẩn trọng, tôn trọng quy trình và luôn hoàn thành nhiệm vụ đúng cam kết.",
    careers: ["Kế toán - Kiểm toán", "Quản trị Cơ sở Dữ liệu", "Kiểm định Phần mềm (QA/QC)", "Luật sư"]
  },
  ENFJ: {
    title: "ENFJ - Người Dẫn Đường (Protagonist)",
    subtitle: "Lôi cuốn, truyền lửa và trách nhiệm xã hội",
    desc: "Những nhà lãnh đạo ấm áp, giỏi khơi gợi tiềm năng của tập thể và xây dựng cộng đồng gắn kết.",
    careers: ["Giám đốc Nhân sự (CHRO)", "Quan hệ Công chúng (PR)", "Diễn giả", "Chăm sóc Khách hàng"]
  }
};

export default function MBTITestPage() {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [resultType, setResultType] = useState<string | null>(null);

  const handleSelect = (questionId: number, trait: string) => {
    const updated = { ...answers, [questionId]: trait };
    setAnswers(updated);

    // If answered all questions, compute result
    if (Object.keys(updated).length === MBTI_QUESTIONS.length) {
      const counts: Record<string, number> = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
      Object.values(updated).forEach((t) => {
        counts[t] = (counts[t] || 0) + 1;
      });

      const e_or_i = counts.E >= counts.I ? "E" : "I";
      const s_or_n = counts.S >= counts.N ? "S" : "N";
      const t_or_f = counts.T >= counts.F ? "T" : "F";
      const j_or_p = counts.J >= counts.P ? "J" : "P";

      const type = `${e_or_i}${s_or_n}${t_or_f}${j_or_p}`;
      setResultType(type);
    }
  };

  const handleReset = () => {
    setAnswers({});
    setResultType(null);
  };

  const info = resultType ? MBTI_TYPES[resultType] || MBTI_TYPES["INTJ"] : null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-text">
      <Navbar />

      {/* Hero */}
      <section className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white py-10 px-4 sm:px-6 lg:px-8 shadow-md">
        <div className="max-w-4xl mx-auto space-y-3 text-center">
          <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
            Khám phá bản thân & Hướng nghiệp
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
            Trắc Nghiệm Tính Cách Nghề Nghiệp MBTI
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100 max-w-xl mx-auto">
            Thấu hiểu thiên hướng tính cách, thế mạnh tiềm ẩn và nhóm nghề nghiệp tương thích nhất để bứt phá sự nghiệp.
          </p>
        </div>
      </section>

      {/* Main Test */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        {!resultType ? (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Tiến độ: {Object.keys(answers).length} / {MBTI_QUESTIONS.length} câu hỏi
              </span>
              <span className="text-xs font-bold text-emerald-600">
                {Math.round((Object.keys(answers).length / MBTI_QUESTIONS.length) * 100)}%
              </span>
            </div>

            <div className="space-y-6">
              {MBTI_QUESTIONS.map((q) => {
                const selected = answers[q.id];

                return (
                  <div key={q.id} className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <h3 className="font-bold text-sm text-slate-900">
                      Câu {q.id}: {q.text}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        onClick={() => handleSelect(q.id, q.optionA.trait)}
                        className={`p-3.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                          selected === q.optionA.trait
                            ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20 shadow-xs"
                            : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                        }`}
                      >
                        A. {q.optionA.text}
                      </button>

                      <button
                        onClick={() => handleSelect(q.id, q.optionB.trait)}
                        className={`p-3.5 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                          selected === q.optionB.trait
                            ? "border-emerald-600 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20 shadow-xs"
                            : "border-slate-200 bg-white hover:border-slate-300 text-slate-700"
                        }`}
                      >
                        B. {q.optionB.text}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Result View */
          <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-xl space-y-8 animate-in fade-in">
            <div className="text-center space-y-2">
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black uppercase">
                Kết quả bài trắc nghiệm của bạn
              </span>
              <h2 className="text-3xl font-black text-slate-900">{info?.title}</h2>
              <p className="text-sm font-semibold text-emerald-600">{info?.subtitle}</p>
            </div>

            <div className="p-5 bg-emerald-50/60 border border-emerald-100 rounded-2xl text-xs sm:text-sm text-slate-700 leading-relaxed">
              {info?.desc}
            </div>

            <div className="space-y-3">
              <h4 className="font-extrabold text-sm text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-600" />
                Nghề nghiệp phù hợp nhất với bạn:
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {info?.careers.map((career, idx) => (
                  <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs font-bold text-slate-800">
                    {career}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 pt-4 border-t border-slate-100">
              <button
                onClick={handleReset}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Làm lại trắc nghiệm
              </button>

              <Link
                href="/cv-builder/templates"
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md flex items-center gap-1.5 transition-all"
              >
                <span>Tạo CV ứng tuyển ngay</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
