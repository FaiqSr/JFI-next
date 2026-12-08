import type { Metadata } from "next";
import { OverviewDashboard } from "@/components/dashboard/overview/OverviewDashboard";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function Page() {
  return <OverviewDashboard />;
}
