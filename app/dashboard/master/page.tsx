import { Suspense } from "react";
import type { Metadata } from "next";
import { MasterWorkspaceView } from "@/components/dashboard/master/MasterWorkspaceView";

export const metadata: Metadata = {
  title: "Master Data",
};

export default function MasterDataPage() {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-neutral-500">Memuat master data...</div>}>
      <MasterWorkspaceView />
    </Suspense>
  );
}
