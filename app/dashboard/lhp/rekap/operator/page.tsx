import type { Metadata } from "next";
import { LhpEfficiencyView } from "@/components/dashboard/lhp/efficiency/LhpEfficiencyView";

export const metadata: Metadata = {
  title: "Rekap Operator",
};

export default function Page() {
  return <LhpEfficiencyView entity="operator" recap />;
}
