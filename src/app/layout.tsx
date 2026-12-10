import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const cairo = Cairo({ subsets: ["arabic"], weight: ["400", "600", "700"] });

export const metadata: Metadata = {
  title: "بوابة إدارة المركبات والوثائق",
  description: "إدارة المركبات والسائقين ومشاركة وثائق النقل والتنبيهات",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className={`${cairo.className} bg-slate-50 text-slate-900 min-h-screen`}>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
