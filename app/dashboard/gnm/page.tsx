import { Suspense } from "react";
import type { Metadata } from "next";
import { ProductionModuleView } from "@/components/dashboard/production/ProductionModuleView";

export const metadata: Metadata = {
  title: "Produksi GNM",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-neutral-500">Memuat data...</div>}>
      <ProductionModuleView module="gnm" />
    </Suspense>
  );
}
