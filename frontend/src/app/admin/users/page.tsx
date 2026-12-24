"use client";

import React, { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import { Users, Search, Lock, Unlock, Plus, Loader2 } from "lucide-react";

interface UserItem {
  id: string;
  email: string;
  full_name: string;
  role: string;
  phone?: string;
  district_hanoi?: string;
  is_active: boolean;
  created_at?: string;
}

export default function AdminUsersPage() {
  const [items, setItems] = useState<UserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");

  const [showCreate, setShowCreate] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("Abc@123456");
  const [newRole, setNewRole] = useState("CANDIDATE");

  const loadUsers = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: "1",
        page_size: "50",
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(roleFilter !== "ALL" ? { role: roleFilter } : {}),
      });
      const res = await fetchApi(`/admin/users?${qs.toString()}`);
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err) {
      alert("Lỗi tải danh sách người dùng: " + err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [roleFilter]);

  const handleToggleActive = async (u: UserItem) => {
    try {
      await fetchApi(`/admin/users/${u.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          is_active: !u.is_active,
          reason: !u.is_active ? "Mở khóa bởi Admin" : "Khóa tài khoản bởi Admin",
        }),
      });
      loadUsers();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Không thể cập nhật trạng thái.");
    }
  };

  const handleChangeRole = async (u: UserItem, nextRole: string) => {
    try {
      await fetchApi(`/admin/users/${u.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role: nextRole }),
      });
      loadUsers();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Không thể đổi vai trò.");
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetchApi("/admin/users", {
        method: "POST",
        body: JSON.stringify({
          email: newEmail,
          full_name: newName,
          password: newPassword,
          role: newRole,
        }),
      });
      setShowCreate(false);
      setNewEmail("");
      setNewName("");
      loadUsers();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi khi tạo tài khoản.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            <span>Quản lý Người dùng &amp; Phân quyền ({total})</span>
          </h1>
          <p className="text-xs text-slate-500">Tìm kiếm, khóa/mở khóa tài khoản và phân quyền hệ thống.</p>
        </div>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Tạo tài khoản mới</span>
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreateUser} className="bg-white rounded-2xl p-5 border border-indigo-200 grid grid-cols-1 md:grid-cols-5 gap-3 items-end shadow-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Email</label>
            <input required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" placeholder="user@smarthire.vn" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Họ và tên</label>
            <input required value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" placeholder="Nguyễn Văn B" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Mật khẩu</label>
            <input required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Vai trò</label>
            <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="CANDIDATE">CANDIDATE</option>
              <option value="RECRUITER">RECRUITER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>
          <button type="submit" className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer">
            Lưu tạo mới
          </button>
        </form>
      )}

      {/* FILTER BAR */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadUsers()}
            placeholder="Tìm theo email, họ tên, SĐT..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs"
          />
        </div>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="ALL">Tất cả vai trò</option>
          <option value="CANDIDATE">Ứng viên (CANDIDATE)</option>
          <option value="RECRUITER">Nhà tuyển dụng (RECRUITER)</option>
          <option value="ADMIN">Quản trị viên (ADMIN)</option>
        </select>
        <button onClick={loadUsers} className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
          Tìm kiếm
        </button>
      </div>

      {/* TABLE */}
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
                  <th className="py-3 px-4">Người dùng</th>
                  <th className="py-3 px-4">Liên hệ &amp; Khu vực</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{u.full_name}</div>
                      <div className="text-[11px] text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      <div>{u.phone || "Chưa cập nhật"}</div>
                      <div className="text-[11px] text-slate-400">{u.district_hanoi || "Hà Nội"}</div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        onChange={(e) => handleChangeRole(u, e.target.value)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 text-[11px] font-bold bg-white"
                      >
                        <option value="CANDIDATE">CANDIDATE</option>
                        <option value="RECRUITER">RECRUITER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          u.is_active ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {u.is_active ? "Hoạt động" : "Đã khóa"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleToggleActive(u)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          u.is_active
                            ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                            : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        {u.is_active ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        <span>{u.is_active ? "Khóa" : "Mở khóa"}</span>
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
