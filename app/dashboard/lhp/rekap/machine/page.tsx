import type { Metadata } from "next";
import { LhpEfficiencyView } from "@/components/dashboard/lhp/efficiency/LhpEfficiencyView";

export const metadata: Metadata = {
  title: "Rekap Mesin",
};

export default function Page() {
  return <LhpEfficiencyView entity="machine" recap />;
}
