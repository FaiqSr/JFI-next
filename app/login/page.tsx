import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/server-session";
import { canUseDashboard, canUseEntry } from "@/lib/client/auth/permission";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Masuk",
};

export default async function LoginPage() {
  const user = await getServerSession();
  if (user) {
    if (canUseDashboard(user)) redirect("/dashboard");
    if (canUseEntry(user)) redirect("/entry");
  }
  return <LoginForm />;
}
