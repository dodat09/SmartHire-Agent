"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function StudioIndexPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/studio/campaigns");
  }, [router]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="flex items-center gap-3 text-slate-500 text-sm">
        <div className="w-5 h-5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
        <span>Đang chuyển hướng đến SmartHire Studio...</span>
      </div>
    </div>
  );
}
