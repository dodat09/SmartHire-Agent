"use client";

import React, { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { Bell, Send, History, Loader2 } from "lucide-react";

interface AuditLogItem {
  id: string;
  admin_email: string;
  action: string;
  target_type: string;
  target_id?: string | null;
  detail: Record<string, unknown>;
  created_at?: string;
}

export default function AdminLogsPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [targetRole, setTargetRole] = useState("ALL");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sentResult, setSentResult] = useState<string | null>(null);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await fetchApi("/admin/audit-logs?page=1&page_size=50");
      setLogs(res.items || []);
    } catch (err) {
      alert("Lỗi tải Audit Log: " + err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setSentResult(null);
    try {
      const res = await fetchApi("/admin/notifications/broadcast", {
        method: "POST",
        body: JSON.stringify({ target_role: targetRole, title, message }),
      });
      setSentResult(`Đã gửi thông báo thành công tới ${res.recipients_count} tài khoản.`);
      setTitle("");
      setMessage("");
      loadLogs();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi gửi thông báo.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <Bell className="w-5 h-5 text-indigo-600" />
          <span>Nhật ký Quản trị (Audit Logs) &amp; Thông báo Hệ thống</span>
        </h1>
        <p className="text-xs text-slate-500">Truy vết thao tác quản trị và phát thông báo tới người dùng toàn sàn.</p>
      </div>

      {/* BROADCAST FORM */}
      <form onSubmit={handleBroadcast} className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Send className="w-4 h-4 text-emerald-600" />
            <span>Gửi Thông báo Hệ thống (Broadcast)</span>
          </h2>
          {sentResult && (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
              {sentResult}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Đối tượng nhận</label>
            <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="ALL">Tất cả người dùng</option>
              <option value="CANDIDATE">Chỉ Ứng viên</option>
              <option value="RECRUITER">Chỉ Nhà tuyển dụng (HR)</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Tiêu đề thông báo</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Thông báo nâng cấp hệ thống Phỏng vấn AI..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">Nội dung chi tiết</label>
          <textarea required rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Nhập nội dung thông báo gửi tới người dùng..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={sending} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? "Đang gửi..." : "Phát thông báo"}</span>
          </button>
        </div>
      </form>

      {/* AUDIT LOG TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <History className="w-4 h-4 text-indigo-600" />
          <span>Lịch sử Thao tác Quản trị viên</span>
        </div>
        {loading ? (
          <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600" /></div>
        ) : logs.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">Chưa có bản ghi Audit Log nào.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Admin</th>
                  <th className="py-3 px-4">Hành động</th>
                  <th className="py-3 px-4">Đối tượng</th>
                  <th className="py-3 px-4">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-[11px] text-slate-500 font-mono">
                      {l.created_at ? new Date(l.created_at).toLocaleString("vi-VN") : ""}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{l.admin_email}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold text-[11px]">
                        {l.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{l.target_type}</td>
                    <td className="py-3 px-4 text-[11px] text-slate-500 font-mono max-w-md truncate">
                      {JSON.stringify(l.detail)}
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
