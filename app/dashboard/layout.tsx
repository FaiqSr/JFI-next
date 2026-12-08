import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/server-session";
import { canUseDashboard } from "@/lib/client/auth/permission";
import { DashboardShell } from "@/components/dashboard/layout/DashboardShell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerSession();
  if (!user) {
    redirect("/login");
  }
  if (!canUseDashboard(user)) {
    redirect("/entry");
  }
  return <DashboardShell initialUser={user}>{children}</DashboardShell>;
}
