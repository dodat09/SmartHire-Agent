"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  MapPin,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ArrowLeft,
  Search,
  Check,
  CheckCircle,
  X
} from "lucide-react";
import {
  HANOI_ADMINISTRATIVE_GROUPS,
  HanoiDistrict,
  searchHanoiLocations
} from "@/lib/hanoiLocations";

interface HanoiLocationSelectProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  label?: string;
  align?: "left" | "right";
}

export default function HanoiLocationSelect({
  value,
  onChange,
  placeholder = "Chọn quận, huyện tại Hà Nội...",
  className = "",
  label,
  align = "left",
}: HanoiLocationSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeDrillDistrict, setActiveDrillDistrict] = useState<HanoiDistrict | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setActiveDrillDistrict(null);
        setSearchTerm("");
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const searchResults = useMemo(() => {
    if (!searchTerm.trim()) return null;
    return searchHanoiLocations(searchTerm);
  }, [searchTerm]);

  const handleSelect = (selectedVal: string) => {
    onChange(selectedVal);
    setIsOpen(false);
    setActiveDrillDistrict(null);
    setSearchTerm("");
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>}

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between transition-all bg-white cursor-pointer ${
          isOpen
            ? "border-emerald-500 ring-2 ring-emerald-100"
            : "border-slate-200 hover:border-slate-300"
        }`}
      >
        <span className="flex items-center gap-2 truncate text-slate-800 font-medium">
          <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="truncate">{value || placeholder}</span>
        </span>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-emerald-600 shrink-0 ml-1.5" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 ml-1.5" />
        )}
      </button>

      {/* Dropdown Menu Phân Cấp Chuẩn SmartHire */}
      {isOpen && (
        <div
          className={`absolute top-full mt-1.5 z-50 bg-white rounded-2xl shadow-xl border border-slate-200/90 p-3 animate-in fade-in zoom-in-95 duration-100 min-w-[300px] sm:min-w-[340px] max-w-[90vw] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {/* Header */}
          <div className="px-2 pb-2 border-b border-slate-100 flex items-center justify-between text-xs">
            {activeDrillDistrict ? (
              <button
                type="button"
                onClick={() => {
                  setActiveDrillDistrict(null);
                  setSearchTerm("");
                }}
                className="flex items-center gap-1.5 text-emerald-700 font-bold hover:text-emerald-800 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{activeDrillDistrict.prefix} {activeDrillDistrict.name}</span>
              </button>
            ) : (
              <span className="font-bold text-slate-600 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                Khu vực Hà Nội (30 Quận / Huyện)
              </span>
            )}
          </div>

          {/* Ô Tìm Kiếm Nhanh */}
          <div className="p-1 pt-2 pb-2">
            <div className="flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs focus-within:bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-100 transition-all">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder={
                  activeDrillDistrict
                    ? `Tìm phường/xã thuộc ${activeDrillDistrict.name}...`
                    : "Tìm kiếm quận, huyện, thị xã, phường, xã..."
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden"
                onClick={(e) => e.stopPropagation()}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchTerm("");
                  }}
                  className="p-0.5 text-slate-400 hover:text-slate-600 rounded-full cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Danh Sách Cuộn */}
          <div className="max-h-64 overflow-y-auto px-1 space-y-2">
            {/* TRƯỜNG HỢP 1: TÌM KIẾM CÓ KẾT QUẢ */}
            {searchResults ? (
              <div className="space-y-3">
                {/* Phường / Xã trùng khớp */}
                {searchResults.matchedWards.length > 0 && (
                  <div>
                    <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Phường / Xã khớp ({searchResults.matchedWards.length})
                    </div>
                    <div className="space-y-0.5">
                      {searchResults.matchedWards.slice(0, 20).map((w, idx) => {
                        const isSelected = value === w.fullLabel;
                        return (
                          <button
                            key={`${w.fullLabel}-${idx}`}
                            type="button"
                            onClick={() => handleSelect(w.fullLabel)}
                            className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-emerald-50 text-emerald-700 font-bold"
                                : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                            }`}
                          >
                            <div className="flex flex-col truncate">
                              <span className="font-semibold text-slate-800">{w.wardName}</span>
                              <span className="text-[10px] text-slate-400">{w.displayBreadcrumb}</span>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quận / Huyện trùng khớp */}
                {searchResults.matchedDistricts.length > 0 && (
                  <div>
                    <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Quận / Huyện / Thị xã khớp ({searchResults.matchedDistricts.length})
                    </div>
                    <div className="space-y-0.5">
                      {searchResults.matchedDistricts.map((dist) => {
                        const isSelected = value === dist.name;
                        return (
                          <div
                            key={dist.id}
                            className={`group flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-slate-50 transition-colors ${
                              isSelected ? "bg-emerald-50/80" : ""
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelect(dist.name)}
                              className="flex-1 text-left px-1.5 py-0.5 text-xs flex items-center gap-2 cursor-pointer min-w-0"
                            >
                              <span
                                className={`truncate ${
                                  isSelected
                                    ? "font-bold text-emerald-700"
                                    : "font-semibold text-slate-800 group-hover:text-emerald-700"
                                }`}
                              >
                                {dist.prefix} {dist.name}
                              </span>
                            </button>
                            <button
                              type="button"
                              title={`Xem ${dist.wards.length} phường/xã thuộc ${dist.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveDrillDistrict(dist);
                                setSearchTerm("");
                              }}
                              className="px-2 py-1 rounded-lg hover:bg-emerald-100/70 text-slate-400 hover:text-emerald-700 flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer shrink-0"
                            >
                              <span className="text-[10px] text-slate-400 group-hover:text-emerald-600">
                                {dist.wards.length} xã/phường
                              </span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {searchResults.matchedWards.length === 0 && searchResults.matchedDistricts.length === 0 && (
                  <div className="py-6 text-center text-xs text-slate-400">
                    Không tìm thấy địa điểm nào khớp với &quot;{searchTerm}&quot;.
                  </div>
                )}
              </div>
            ) : activeDrillDistrict ? (
              /* TRƯỜNG HỢP 2: DRILLDOWN VÀO PHƯỜNG / XÃ */
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleSelect(activeDrillDistrict.name)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer border border-emerald-100/70 ${
                    value === activeDrillDistrict.name
                      ? "bg-emerald-50 text-emerald-700 font-bold"
                      : "bg-emerald-50/30 text-emerald-800 hover:bg-emerald-50 font-semibold"
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                    Tất cả {activeDrillDistrict.prefix} {activeDrillDistrict.name}
                  </span>
                  {value === activeDrillDistrict.name && (
                    <Check className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />
                  )}
                </button>

                <div className="px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Danh sách Phường / Xã trực thuộc
                </div>

                <div className="space-y-0.5">
                  {activeDrillDistrict.wards.map((ward) => {
                    const fullLoc = `${activeDrillDistrict.name} - ${ward}`;
                    const isSelected = value === fullLoc;
                    return (
                      <button
                        key={ward}
                        type="button"
                        onClick={() => handleSelect(fullLoc)}
                        className={`w-full text-left px-3 py-1.5 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-emerald-50 text-emerald-700 font-bold"
                            : "text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium"
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                          <span className="truncate">{ward}</span>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-emerald-600 shrink-0 ml-2" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* TRƯỜNG HỢP 3: DANH SÁCH 3 NHÓM HÀNH CHÍNH (QUẬN, THỊ XÃ, HUYỆN) */
              <div className="space-y-3">
                {HANOI_ADMINISTRATIVE_GROUPS.map((group) => (
                  <div key={group.key} className="space-y-1">
                    <div className="px-2 pt-1 pb-0.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <span>{group.label}</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-500 font-normal">
                        {group.districts.length}
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      {group.districts.map((dist) => {
                        const isSelected = value === dist.name;
                        const isWardSelected = value.startsWith(`${dist.name} - `);
                        return (
                          <div
                            key={dist.id}
                            className={`group flex items-center justify-between px-2 py-1.5 rounded-xl hover:bg-slate-50 transition-colors ${
                              isSelected || isWardSelected ? "bg-emerald-50/80" : ""
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelect(dist.name)}
                              className="flex-1 text-left px-1.5 py-0.5 text-xs flex items-center gap-2 cursor-pointer min-w-0"
                            >
                              <span
                                className={`truncate ${
                                  isSelected || isWardSelected
                                    ? "font-bold text-emerald-700"
                                    : "font-medium text-slate-800 group-hover:text-emerald-700"
                                }`}
                              >
                                {dist.name}
                              </span>
                            </button>

                            <button
                              type="button"
                              title={`Xem ${dist.wards.length} phường/xã thuộc ${dist.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveDrillDistrict(dist);
                              }}
                              className="px-2 py-1 rounded-lg hover:bg-emerald-100/70 text-slate-400 hover:text-emerald-700 flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer shrink-0"
                            >
                              <span className="hidden sm:inline text-[10px] text-slate-400 group-hover:text-emerald-600">
                                {dist.wards.length} xã/phường
                              </span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
