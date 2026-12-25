import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import FloatingChatWidget from "@/components/FloatingChatWidget";
import FloatingMessageWidget from "@/components/FloatingMessageWidget";
import Script from "next/script";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SmartHire Hanoi - Sàn Tuyển Dụng & Phỏng Vấn AI Socratic",
  description: "Hệ thống tuyển dụng việc làm CNTT thông minh tại Hà Nội tích hợp trợ lý AI RAG và phỏng vấn Socratic đa năng.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col relative" suppressHydrationWarning>
        <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" />
        {children}
        <Suspense fallback={null}>
          <FloatingMessageWidget />
          <FloatingChatWidget />
        </Suspense>
      </body>
    </html>
  );
}

