import type { Metadata } from "next";
import { DashboardProfileView } from "@/components/dashboard/profile/DashboardProfileView";

export const metadata: Metadata = {
  title: "Profil Saya",
};

export default function Page() {
  return <DashboardProfileView />;
}
