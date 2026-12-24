"use client";

import React, { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { Building2, Search, CheckCircle2, XCircle, Coins, Loader2 } from "lucide-react";

interface CompanyItem {
  id: string;
  name: string;
  tax_code?: string;
  company_type?: string;
  district_hanoi: string;
  is_verified: boolean;
  cv_unlock_credits: number;
  recruiter_email: string;
  recruiter_name: string;
  jobs_count: number;
}

export default function AdminCompaniesPage() {
  const [items, setItems] = useState<CompanyItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [verifyFilter, setVerifyFilter] = useState<string>("ALL");

  const loadCompanies = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: "1", page_size: "50" });
      if (search.trim()) qs.set("search", search.trim());
      if (verifyFilter === "VERIFIED") qs.set("is_verified", "true");
      if (verifyFilter === "PENDING") qs.set("is_verified", "false");
      const res = await fetchApi(`/admin/companies?${qs.toString()}`);
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err) {
      alert("Lỗi tải danh sách doanh nghiệp: " + err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompanies();
  }, [verifyFilter]);

  const handleToggleVerify = async (c: CompanyItem) => {
    try {
      await fetchApi(`/admin/companies/${c.id}/verify`, {
        method: "PATCH",
        body: JSON.stringify({
          is_verified: !c.is_verified,
          note: !c.is_verified ? "Đã xác thực E-KYC hợp lệ" : "Tạm thu hồi xác thực",
        }),
      });
      loadCompanies();
    } catch (err) {
      alert("Lỗi cập nhật xác thực: " + err);
    }
  };

  const handleAdjustCredits = async (c: CompanyItem, delta: number) => {
    try {
      await fetchApi(`/admin/companies/${c.id}/credits`, {
        method: "PATCH",
        body: JSON.stringify({
          delta,
          reason: `Admin điều chỉnh ${delta > 0 ? "+" : ""}${delta} credit mở khóa CV`,
        }),
      });
      loadCompanies();
    } catch (err) {
      alert("Lỗi điều chỉnh credit: " + err);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-emerald-600" />
          <span>Quản lý Doanh nghiệp, E-KYC &amp; Tín dụng CV ({total})</span>
        </h1>
        <p className="text-xs text-slate-500">Xác thực mã số thuế doanh nghiệp và cấp lượt mở khóa hồ sơ ứng viên.</p>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadCompanies()}
            placeholder="Tìm theo tên công ty, MST, email HR..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
        </div>
        <select value={verifyFilter} onChange={(e) => setVerifyFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="ALL">Tất cả doanh nghiệp</option>
          <option value="PENDING">Chờ duyệt E-KYC</option>
          <option value="VERIFIED">Đã xác thực</option>
        </select>
        <button onClick={loadCompanies} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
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
                  <th className="py-3 px-4">Doanh nghiệp</th>
                  <th className="py-3 px-4">Đại diện HR</th>
                  <th className="py-3 px-4">Số tin đăng</th>
                  <th className="py-3 px-4">Tín dụng CV</th>
                  <th className="py-3 px-4">E-KYC</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{c.name}</div>
                      <div className="text-[11px] text-slate-500">
                        MST: {c.tax_code || "Chưa có"} • {c.district_hanoi}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">{c.recruiter_name}</div>
                      <div className="text-[11px] text-slate-500">{c.recruiter_email}</div>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-700">{c.jobs_count}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-amber-700 flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5" /> {c.cv_unlock_credits}
                        </span>
                        <button
                          onClick={() => handleAdjustCredits(c, 20)}
                          className="px-2 py-0.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold cursor-pointer"
                        >
                          +20
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          c.is_verified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {c.is_verified ? "Đã xác thực" : "Chờ duyệt"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleToggleVerify(c)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          c.is_verified
                            ? "bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200"
                            : "bg-emerald-600 hover:bg-emerald-700 text-white"
                        }`}
                      >
                        {c.is_verified ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        <span>{c.is_verified ? "Thu hồi duyệt" : "Duyệt E-KYC"}</span>
                      </button>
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
