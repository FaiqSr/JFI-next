import type { Metadata } from "next";
import { SessionProvider } from "@/lib/client/auth/session";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "JFI — Sistem Tracking Produksi",
    template: "%s · JFI Produksi",
  },
  description: "Pencatatan & monitoring produksi JFI (dashboard admin + entry operator)",
  icons: {
    icon: "/assets/jfi-logo.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className="h-full">
      <body className="min-h-full bg-neutral-50 text-neutral-900 antialiased">
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
