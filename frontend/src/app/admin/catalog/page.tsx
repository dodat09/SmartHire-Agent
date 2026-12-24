"use client";

import React, { useEffect, useState } from "react";
import { fetchApi } from "@/lib/api";
import {
  CVTemplateMiniMockup,
  CVTemplateFullPreview,
  CVTemplateContentData,
  FALLBACK_CV_CONTENT,
} from "@/components/CVTemplateVisual";
import {
  Layers,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  XCircle,
  Eye,
  Pencil,
  X,
  Palette,
} from "lucide-react";

interface MasterCat {
  id: string;
  group_code: string;
  code: string;
  name: string;
  value_text?: string;
  sort_order: number;
  is_active: boolean;
}

interface CVTemplateItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  style: string;
  category: string;
  theme_color_hex: string;
  font_family: string;
  badge?: string;
  users_count: number;
  tags: string[];
  default_sections: string[];
  default_content: CVTemplateContentData;
  is_active: boolean;
}

const PRESET_COLORS = ["#00b14f", "#2563eb", "#1e293b", "#e11d48", "#0f766e", "#9333ea", "#d97706"];

const AVAILABLE_SECTIONS = [
  { key: "personal_info", label: "Thông tin cá nhân" },
  { key: "objective", label: "Mục tiêu nghề nghiệp" },
  { key: "experience", label: "Kinh nghiệm làm việc" },
  { key: "education", label: "Học vấn" },
  { key: "skills", label: "Kỹ năng" },
  { key: "activities", label: "Hoạt động" },
  { key: "certificates", label: "Chứng chỉ" },
];

export default function AdminCatalogPage() {
  const [activeTab, setActiveTab] = useState<"CATEGORIES" | "TEMPLATES">("TEMPLATES");
  const [categories, setCategories] = useState<MasterCat[]>([]);
  const [templates, setTemplates] = useState<CVTemplateItem[]>([]);
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  // Form thêm danh mục mới
  const [newGroup, setNewGroup] = useState("SKILL");
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newValue, setNewValue] = useState("");

  // Modal Xem trước mẫu CV
  const [previewTpl, setPreviewTpl] = useState<CVTemplateItem | null>(null);

  // Modal Thêm / Sửa Mẫu CV kèm Live Preview
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTplId, setEditingTplId] = useState<string | null>(null);
  const [savingTpl, setSavingTpl] = useState(false);

  const [tplCode, setTplCode] = useState("");
  const [tplName, setTplName] = useState("");
  const [tplDesc, setTplDesc] = useState("");
  const [tplCategory, setTplCategory] = useState("developer");
  const [tplStyle, setTplStyle] = useState("impressive");
  const [tplColor, setTplColor] = useState("#00b14f");
  const [tplFont, setTplFont] = useState("Roboto");
  const [tplBadge, setTplBadge] = useState("Mới nhất");
  const [tplTagsText, setTplTagsText] = useState("2 Cột, Chuẩn ATS");
  const [tplSections, setTplSections] = useState<string[]>([
    "personal_info",
    "objective",
    "experience",
    "education",
    "skills",
    "certificates",
  ]);
  const [tplContent, setTplContent] = useState<CVTemplateContentData>(FALLBACK_CV_CONTENT);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === "CATEGORIES") {
        const qs = groupFilter !== "ALL" ? `?group_code=${groupFilter}` : "";
        const res = await fetchApi(`/admin/categories${qs}`);
        setCategories(Array.isArray(res) ? res : []);
      } else {
        const res = await fetchApi("/admin/cv-templates");
        setTemplates(Array.isArray(res) ? res : []);
      }
    } catch (err) {
      alert("Lỗi tải danh mục: " + err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab, groupFilter]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetchApi("/admin/categories", {
        method: "POST",
        body: JSON.stringify({
          group_code: newGroup,
          code: newCode,
          name: newName,
          value_text: newValue || null,
        }),
      });
      setNewCode("");
      setNewName("");
      setNewValue("");
      loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi thêm danh mục.");
    }
  };

  const handleUpdateSettingValue = async (c: MasterCat) => {
    const nextVal = window.prompt(`Nhập giá trị mới cho "${c.name}" (${c.code}):`, c.value_text || "");
    if (nextVal === null) return;
    await fetchApi(`/admin/categories/${c.id}`, {
      method: "PATCH",
      body: JSON.stringify({ value_text: nextVal }),
    });
    loadData();
  };

  const handleDeleteCategory = async (id: string) => {
    if (!window.confirm("Xác nhận xóa danh mục này?")) return;
    await fetchApi(`/admin/categories/${id}`, { method: "DELETE" });
    loadData();
  };

  const openCreateTemplateModal = () => {
    setEditingTplId(null);
    setTplCode("");
    setTplName("");
    setTplDesc("Mẫu CV chuẩn ATS tối ưu cho ứng viên chuyên nghiệp.");
    setTplCategory("developer");
    setTplStyle("impressive");
    setTplColor("#00b14f");
    setTplFont("Roboto");
    setTplBadge("Mẫu Mới");
    setTplTagsText("2 Cột, Chuẩn ATS");
    setTplSections(["personal_info", "objective", "experience", "education", "skills", "certificates"]);
    setTplContent({ ...FALLBACK_CV_CONTENT });
    setEditorOpen(true);
  };

  const openEditTemplateModal = (t: CVTemplateItem) => {
    setEditingTplId(t.id);
    setTplCode(t.code);
    setTplName(t.name);
    setTplDesc(t.description || "");
    setTplCategory(t.category || "developer");
    setTplStyle(t.style || "professional");
    setTplColor(t.theme_color_hex || "#00b14f");
    setTplFont(t.font_family || "Roboto");
    setTplBadge(t.badge || "");
    setTplTagsText((t.tags || []).join(", "));
    setTplSections(
      t.default_sections && t.default_sections.length > 0
        ? t.default_sections
        : ["personal_info", "objective", "experience", "education", "skills"]
    );
    setTplContent({ ...FALLBACK_CV_CONTENT, ...(t.default_content || {}) });
    setEditorOpen(true);
  };

  const toggleSection = (secKey: string) => {
    setTplSections((prev) =>
      prev.includes(secKey) ? prev.filter((s) => s !== secKey) : [...prev, secKey]
    );
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTpl(true);
    try {
      const tagsArray = tplTagsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingTplId) {
        await fetchApi(`/admin/cv-templates/${editingTplId}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: tplName,
            description: tplDesc,
            style: tplStyle,
            category: tplCategory,
            theme_color_hex: tplColor,
            font_family: tplFont,
            badge: tplBadge || null,
            tags: tagsArray,
            default_sections: tplSections,
            default_content: tplContent,
          }),
        });
      } else {
        await fetchApi("/admin/cv-templates", {
          method: "POST",
          body: JSON.stringify({
            code: tplCode,
            name: tplName,
            description: tplDesc,
            style: tplStyle,
            category: tplCategory,
            theme_color_hex: tplColor,
            font_family: tplFont,
            badge: tplBadge || null,
            tags: tagsArray,
            default_sections: tplSections,
            default_content: tplContent,
            is_active: true,
          }),
        });
      }
      setEditorOpen(false);
      loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Lỗi lưu mẫu CV.");
    } finally {
      setSavingTpl(false);
    }
  };

  const handleToggleTemplate = async (t: CVTemplateItem) => {
    await fetchApi(`/admin/cv-templates/${t.id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_active: !t.is_active }),
    });
    loadData();
  };

  const handleDeleteTemplate = async (t: CVTemplateItem) => {
    if (!window.confirm(`Xác nhận xóa mẫu CV "${t.name}" (${t.code})?`)) return;
    await fetchApi(`/admin/cv-templates/${t.id}`, { method: "DELETE" });
    loadData();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-purple-600" />
            <span>Quản lý Danh mục Hệ thống &amp; Kho Mẫu CV</span>
          </h1>
          <p className="text-xs text-slate-500">
            Xem trước trực quan mẫu CV, thiết kế bố cục mới theo thời gian thực và quản trị danh mục chuẩn.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {activeTab === "TEMPLATES" && (
            <button
              onClick={openCreateTemplateModal}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm Mẫu CV mới</span>
            </button>
          )}
          <div className="flex bg-white rounded-xl p-1 border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setActiveTab("TEMPLATES")}
              className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${
                activeTab === "TEMPLATES" ? "bg-indigo-600 text-white" : "text-slate-600"
              }`}
            >
              Kho Mẫu CV ({templates.length || "..."})
            </button>
            <button
              onClick={() => setActiveTab("CATEGORIES")}
              className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${
                activeTab === "CATEGORIES" ? "bg-indigo-600 text-white" : "text-slate-600"
              }`}
            >
              Danh mục &amp; Tham số
            </button>
          </div>
        </div>
      </div>

      {activeTab === "CATEGORIES" ? (
        <>
          <form onSubmit={handleAddCategory} className="bg-white p-4 rounded-2xl border border-slate-200 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Nhóm danh mục</label>
              <select value={newGroup} onChange={(e) => setNewGroup(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="INDUSTRY">Ngành nghề (INDUSTRY)</option>
                <option value="SKILL">Kỹ năng IT (SKILL)</option>
                <option value="DISTRICT">Quận/Huyện (DISTRICT)</option>
                <option value="SYSTEM_SETTING">Tham số hệ thống</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Mã Code</label>
              <input required value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="VD: GOLANG" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên hiển thị</label>
              <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="VD: Golang / Microservices" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Giá trị (nếu có)</label>
              <input value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder="VD: 20" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <button type="submit" className="py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-4 h-4" /> Thêm mới
            </button>
          </form>

          <div className="flex items-center gap-2">
            {["ALL", "INDUSTRY", "SKILL", "DISTRICT", "SYSTEM_SETTING"].map((g) => (
              <button
                key={g}
                onClick={() => setGroupFilter(g)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  groupFilter === g
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
            {loading ? (
              <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-600" /></div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Nhóm</th>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Tên danh mục</th>
                    <th className="py-3 px-4">Giá trị tham số</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {categories.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-bold text-indigo-700">{c.group_code}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">{c.code}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                      <td className="py-3 px-4">
                        {c.value_text ? (
                          <button
                            onClick={() => handleUpdateSettingValue(c)}
                            className="px-2.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200 font-bold cursor-pointer"
                          >
                            {c.value_text} (Sửa)
                          </button>
                        ) : (
                          <span className="text-slate-400">--</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDeleteCategory(c.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      ) : (
        <>
          {loading ? (
            <div className="py-20 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className={`bg-white rounded-2xl border overflow-hidden shadow-2xs flex flex-col transition hover:shadow-md ${
                    t.is_active ? "border-slate-200" : "border-slate-200 opacity-75"
                  }`}
                >
                  {/* VÙNG MOCKUP MINIATURE */}
                  <div className="relative h-68 bg-slate-100 p-4 flex items-center justify-center border-b border-slate-100 group">
                    {t.badge && (
                      <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-600 text-white shadow-xs">
                        {t.badge}
                      </span>
                    )}
                    <span
                      className={`absolute top-3 right-3 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        t.is_active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {t.is_active ? "Đang bật" : "Đã ẩn"}
                    </span>

                    <div className="transform group-hover:scale-105 transition duration-200">
                      <CVTemplateMiniMockup
                        style={t.style}
                        themeColorHex={t.theme_color_hex}
                        defaultContent={t.default_content}
                      />
                    </div>
                  </div>

                  {/* THÔNG TIN & HÀNH ĐỘNG */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                        <span className="font-bold uppercase text-indigo-700">
                          {t.category} • {t.style}
                        </span>
                        <span className="flex items-center gap-1">
                          <span
                            className="w-3 h-3 rounded-full border border-slate-300"
                            style={{ backgroundColor: t.theme_color_hex }}
                          />
                          <span className="font-mono text-[10px]">{t.theme_color_hex}</span>
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-slate-900">{t.name}</h3>
                      <div className="text-[11px] font-mono text-slate-400">{t.code}</div>
                      {t.description && (
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">{t.description}</p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <button
                        onClick={() => setPreviewTpl(t)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Xem mẫu CV
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditTemplateModal(t)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> Sửa
                        </button>
                        <button
                          onClick={() => handleToggleTemplate(t)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          {t.is_active ? <XCircle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                          <span>{t.is_active ? "Ẩn" : "Bật"}</span>
                        </button>
                        <button
                          onClick={() => handleDeleteTemplate(t)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Xóa mẫu CV"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* MODAL XEM TRƯỚC MẪU CV A4 ĐẦY ĐỦ */}
      {previewTpl && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">{previewTpl.name}</h3>
                <p className="text-xs text-slate-300">
                  Mã: <span className="font-mono">{previewTpl.code}</span> • Style: {previewTpl.style} • Ngành: {previewTpl.category}
                </p>
              </div>
              <button onClick={() => setPreviewTpl(null)} className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto bg-slate-100 flex justify-center flex-1">
              <CVTemplateFullPreview
                name={previewTpl.name}
                style={previewTpl.style}
                themeColorHex={previewTpl.theme_color_hex}
                fontFamily={previewTpl.font_family}
                defaultSections={previewTpl.default_sections}
                defaultContent={previewTpl.default_content}
              />
            </div>

            <div className="px-6 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between">
              <div className="flex flex-wrap gap-1.5">
                {(previewTpl.tags || []).map((tg) => (
                  <span key={tg} className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-semibold">
                    {tg}
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const tpl = previewTpl;
                    setPreviewTpl(null);
                    openEditTemplateModal(tpl);
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  Chỉnh sửa mẫu này
                </button>
                <button
                  onClick={() => setPreviewTpl(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL THÊM MỚI / SỬA MẪU CV KÈM LIVE PREVIEW A4 */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-6xl w-full max-h-[93vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold text-base">
                  {editingTplId ? `Chỉnh sửa Mẫu CV: ${tplName}` : "Thêm Mẫu CV Mới (Live Preview)"}
                </h3>
                <p className="text-xs text-slate-300">
                  Mọi thay đổi về bố cục, màu sắc, mục hiển thị và nội dung sẽ cập nhật trực tiếp ở khung bên phải.
                </p>
              </div>
              <button onClick={() => setEditorOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTemplate} className="flex-1 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              {/* CỘT TRÁI: FORM CẤU HÌNH */}
              <div className="lg:col-span-5 p-5 overflow-y-auto space-y-4 border-r border-slate-200 bg-white">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Mã Template *</label>
                    <input
                      required
                      disabled={Boolean(editingTplId)}
                      value={tplCode}
                      onChange={(e) => setTplCode(e.target.value.toUpperCase().replace(/\s+/g, "_"))}
                      placeholder="VD: TECH_LEAD_2COL"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Badge nổi bật</label>
                    <input
                      value={tplBadge}
                      onChange={(e) => setTplBadge(e.target.value)}
                      placeholder="VD: Mới nhất, Hot"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Tên Mẫu CV *</label>
                  <input
                    required
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="VD: Kỹ sư Hệ thống Backend Chuyên nghiệp"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Mô tả ngắn</label>
                  <textarea
                    rows={2}
                    value={tplDesc}
                    onChange={(e) => setTplDesc(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Ngành nghề</label>
                    <select value={tplCategory} onChange={(e) => setTplCategory(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                      <option value="developer">developer</option>
                      <option value="sales">sales</option>
                      <option value="marketing">marketing</option>
                      <option value="accountant">accountant</option>
                      <option value="hr">hr</option>
                      <option value="design">design</option>
                      <option value="fresher">fresher</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Bố cục (Style)</label>
                    <select value={tplStyle} onChange={(e) => setTplStyle(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                      <option value="impressive">2 Cột (Impressive)</option>
                      <option value="professional">1 Cột (Professional)</option>
                      <option value="harvard">Harvard ATS</option>
                      <option value="simple">Tối giản (Simple)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Font chữ</label>
                    <select value={tplFont} onChange={(e) => setTplFont(e.target.value)} className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                      <option value="Roboto">Roboto</option>
                      <option value="Inter">Inter</option>
                      <option value="Georgia">Georgia (Serif)</option>
                    </select>
                  </div>
                </div>

                {/* MÀU CHỦ ĐẠO */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5 flex items-center gap-1">
                    <Palette className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Màu chủ đạo ({tplColor})</span>
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    {PRESET_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setTplColor(hex)}
                        className={`w-6 h-6 rounded-full border-2 cursor-pointer transition ${
                          tplColor === hex ? "border-slate-900 scale-110" : "border-white shadow-xs"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                    <input
                      type="color"
                      value={tplColor}
                      onChange={(e) => setTplColor(e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer border border-slate-300"
                    />
                  </div>
                </div>

                {/* CÁC MỤC HIỂN THỊ (DEFAULT SECTIONS) */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1.5">
                    Các mục hiển thị trên mẫu CV
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {AVAILABLE_SECTIONS.map((sec) => {
                      const active = tplSections.includes(sec.key);
                      return (
                        <button
                          key={sec.key}
                          type="button"
                          onClick={() => toggleSection(sec.key)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            active
                              ? "bg-indigo-50 text-indigo-700 border-indigo-300"
                              : "bg-slate-50 text-slate-400 border-slate-200"
                          }`}
                        >
                          {active ? "✓ " : ""}{sec.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* NỘI DUNG MẪU GỢI Ý */}
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <div className="text-[11px] font-extrabold uppercase text-slate-500">
                    Dữ liệu mẫu hiển thị mặc định
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Họ tên mẫu</label>
                      <input
                        value={tplContent.fullName || ""}
                        onChange={(e) => setTplContent((p) => ({ ...p, fullName: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Chức danh mẫu</label>
                      <input
                        value={tplContent.headline || ""}
                        onChange={(e) => setTplContent((p) => ({ ...p, headline: e.target.value }))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Kỹ năng mẫu (cách nhau dấu phẩy)</label>
                    <input
                      value={tplContent.skills || ""}
                      onChange={(e) => setTplContent((p) => ({ ...p, skills: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Tags (cách nhau dấu phẩy)</label>
                    <input
                      value={tplTagsText}
                      onChange={(e) => setTplTagsText(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-end gap-2 sticky bottom-0 bg-white py-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={savingTpl}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    {savingTpl ? "Đang lưu..." : editingTplId ? "Lưu thay đổi" : "Tạo Mẫu CV"}
                  </button>
                </div>
              </div>

              {/* CỘT PHẢI: LIVE PREVIEW A4 */}
              <div className="lg:col-span-7 bg-slate-100 p-6 overflow-y-auto flex flex-col items-center">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Bản xem trước trực tiếp (Live A4 Preview)
                </div>
                <CVTemplateFullPreview
                  name={tplName || "Mẫu CV mới"}
                  style={tplStyle}
                  themeColorHex={tplColor}
                  fontFamily={tplFont}
                  defaultSections={tplSections}
                  defaultContent={tplContent}
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
