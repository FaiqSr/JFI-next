import { Suspense } from "react";
import type { Metadata } from "next";
import { ProductionModuleView } from "@/components/dashboard/production/ProductionModuleView";

export const metadata: Metadata = {
  title: "Produksi Ring 3",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-neutral-500">Memuat data...</div>}>
      <ProductionModuleView module="ring-tiga" />
    </Suspense>
  );
}
