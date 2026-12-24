"use client";

import React, { Suspense } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CandidateJobBoard from "@/components/CandidateJobBoard";

export default function JobsSearchPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="py-24 flex items-center justify-center text-xs text-slate-500">
              Đang tải danh sách việc làm...
            </div>
          }
        >
          <CandidateJobBoard />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
