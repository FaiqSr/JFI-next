import type { Metadata } from "next";
import { ProductionModuleView } from "@/components/dashboard/production/ProductionModuleView";

export const metadata: Metadata = {
  title: "Produksi GNM",
};

export default function Page() {
  return <ProductionModuleView module="gnm" />;
}
