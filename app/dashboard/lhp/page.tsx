import { Suspense } from "react";
import type { Metadata } from "next";
import { LhpWorkspaceView } from "@/components/dashboard/lhp/LhpWorkspaceView";

export const metadata: Metadata = {
  title: "Laporan LHP",
};

export default function LhpReportsPage() {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-neutral-500">Memuat laporan...</div>}>
      <LhpWorkspaceView />
    </Suspense>
  );
}
