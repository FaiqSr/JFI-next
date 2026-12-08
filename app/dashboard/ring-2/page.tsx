import type { Metadata } from "next";
import { ProductionModuleView } from "@/components/dashboard/production/ProductionModuleView";

export const metadata: Metadata = {
  title: "Produksi Ring 2",
};

export default function Page() {
  return <ProductionModuleView module="ring-dua" />;
}
