import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/server-session";
import { canUseDashboard, canUseEntry, roleHome } from "@/lib/client/auth/permission";

export default async function HomePage() {
  const user = await getServerSession();
  if (!user) {
    redirect("/login");
  }
  if (canUseDashboard(user)) {
    redirect("/dashboard");
  }
  if (canUseEntry(user)) {
    redirect("/entry");
  }
  redirect(roleHome(user));
}
