import type { Metadata } from "next";
import { OeeView } from "@/components/dashboard/lhp/oee/OeeView";

export const metadata: Metadata = {
  title: "Laporan OEE",
};

export default function Page() {
  return <OeeView />;
}
