"use client";

import React, { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { Briefcase, Search, Loader2, ExternalLink } from "lucide-react";
import Link from "next/link";

interface AdminJobItem {
  id: string;
  title: string;
  company_name: string;
  level: string;
  work_mode: string;
  district_hanoi: string;
  salary_min?: number;
  salary_max?: number;
  is_salary_negotiable: boolean;
  status: string;
  applicants_count: number;
}

export default function AdminJobsPage() {
  const [items, setItems] = useState<AdminJobItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const loadJobs = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: "1", page_size: "50" });
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      const res = await fetchApi(`/admin/jobs?${qs.toString()}`);
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err) {
      alert("Lỗi tải tin tuyển dụng: " + err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [statusFilter]);

  const handleChangeStatus = async (jobId: string, newStatus: string) => {
    try {
      await fetchApi(`/admin/jobs/${jobId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus, reason: "Kiểm duyệt bởi Quản trị viên" }),
      });
      loadJobs();
    } catch (err) {
      alert("Lỗi cập nhật trạng thái tin: " + err);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-indigo-600" />
          <span>Kiểm duyệt Tin tuyển dụng ({total})</span>
        </h1>
        <p className="text-xs text-slate-500">Quản lý trạng thái hiển thị của toàn bộ tin tuyển dụng trên sàn.</p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadJobs()}
            placeholder="Tìm theo tiêu đề job hoặc tên công ty..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PUBLISHED">PUBLISHED (Đang mở)</option>
          <option value="PAUSED">PAUSED (Tạm ẩn)</option>
          <option value="CLOSED">CLOSED (Đã đóng)</option>
          <option value="DRAFT">DRAFT (Nháp)</option>
        </select>
        <button onClick={loadJobs} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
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
                  <th className="py-3 px-4">Vị trí tuyển dụng</th>
                  <th className="py-3 px-4">Công ty</th>
                  <th className="py-3 px-4">Cấp bậc / Khu vực</th>
                  <th className="py-3 px-4">Ứng viên</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Xem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((j) => (
                  <tr key={j.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-900">{j.title}</td>
                    <td className="py-3 px-4 text-slate-700">{j.company_name}</td>
                    <td className="py-3 px-4 text-slate-500">
                      {j.level} • {j.work_mode} • {j.district_hanoi}
                    </td>
                    <td className="py-3 px-4 font-bold text-indigo-700">{j.applicants_count}</td>
                    <td className="py-3 px-4">
                      <select
                        value={j.status}
                        onChange={(e) => handleChangeStatus(j.id, e.target.value)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 text-[11px] font-bold bg-white"
                      >
                        <option value="PUBLISHED">PUBLISHED</option>
                        <option value="PAUSED">PAUSED</option>
                        <option value="CLOSED">CLOSED</option>
                        <option value="DRAFT">DRAFT</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link href={`/jobs/${j.id}`} target="_blank" className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-bold">
                        Mở <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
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
