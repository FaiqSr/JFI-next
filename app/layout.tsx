import type { Metadata } from "next";
import { SessionProvider } from "@/lib/client/auth/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "JFI — Sistem Tracking Produksi",
  description: "Pencatatan & monitoring produksi JFI (dashboard admin + entry operator)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="h-full">
      <link rel="icon" href="/assets/jfi-logo.png" />
      <body className="min-h-full bg-slate-50 text-slate-900 antialiased">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
