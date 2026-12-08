import type { Metadata } from "next";
import { LhpEfficiencyView } from "@/components/dashboard/lhp/efficiency/LhpEfficiencyView";

export const metadata: Metadata = {
  title: "Efisiensi Operator",
};

export default function Page() {
  return <LhpEfficiencyView entity="operator" />;
}
