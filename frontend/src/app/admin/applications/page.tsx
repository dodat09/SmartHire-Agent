"use client";

import React, { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { FileText, Search, AlertTriangle, Loader2 } from "lucide-react";

interface AdminAppItem {
  id: string;
  candidate_name: string;
  candidate_email: string;
  job_title: string;
  company_name: string;
  status: string;
  xai_total_score?: number;
  is_tampered: boolean;
  risk_score: number;
  tamper_reasons: string[];
  applied_at?: string;
}

export default function AdminApplicationsPage() {
  const [items, setItems] = useState<AdminAppItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tamperedOnly, setTamperedOnly] = useState(false);

  const loadApps = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: "1",
        page_size: "50",
        tampered_only: String(tamperedOnly),
      });
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetchApi(`/admin/applications?${qs.toString()}`);
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err) {
      alert("Lỗi tải hồ sơ ứng tuyển: " + err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApps();
  }, [tamperedOnly]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <FileText className="w-5 h-5 text-amber-600" />
          <span>Hồ sơ Ứng tuyển &amp; Kiểm soát Gian lận CV ({total})</span>
        </h1>
        <p className="text-xs text-slate-500">Theo dõi điểm khớp XAI và rà soát các CV có dấu hiệu chèn chữ ẩn/thao túng.</p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadApps()}
            placeholder="Tìm theo ứng viên, email, vị trí, công ty..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
        </div>
        <label className="flex items-center gap-2 text-xs font-bold text-rose-700 bg-rose-50 px-3 py-2 rounded-xl border border-rose-200 cursor-pointer">
          <input
            type="checkbox"
            checked={tamperedOnly}
            onChange={(e) => setTamperedOnly(e.target.checked)}
          />
          <span>Chỉ hiện hồ sơ nghi vấn Gian lận CV</span>
        </label>
        <button onClick={loadApps} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
          Tìm kiếm
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Ứng viên</th>
                  <th className="py-3 px-4">Tin tuyển dụng</th>
                  <th className="py-3 px-4">Điểm CV XAI</th>
                  <th className="py-3 px-4">Liêm chính CV</th>
                  <th className="py-3 px-4">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{a.candidate_name}</div>
                      <div className="text-[11px] text-slate-500">{a.candidate_email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{a.job_title}</div>
                      <div className="text-[11px] text-slate-500">{a.company_name}</div>
                    </td>
                    <td className="py-3 px-4 font-extrabold text-emerald-700">
                      {a.xai_total_score != null ? `${Math.round(a.xai_total_score)}%` : "N/A"}
                    </td>
                    <td className="py-3 px-4">
                      {a.is_tampered ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-bold">
                            <AlertTriangle className="w-3 h-3" /> Risk {a.risk_score}/100
                          </span>
                          {a.tamper_reasons?.length > 0 && (
                            <div className="text-[10px] text-rose-600 max-w-xs truncate">
                              {a.tamper_reasons.join("; ")}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                          Hợp lệ
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
                        {a.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
