import type { Metadata } from "next";
import { ProductionModuleView } from "@/components/dashboard/production/ProductionModuleView";

export const metadata: Metadata = {
  title: "Produksi DJG",
};

export default function Page() {
  return <ProductionModuleView module="djg" />;
}
