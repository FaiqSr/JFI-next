"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/client/auth/session";
import { hasPermission, PERM, roleHome } from "@/lib/client/auth/permission";

/** Root entry point: routes to the login page or the correct area. */
export default function Home() {
  const router = useRouter();
  const { status, user } = useSession();

  useEffect(() => {
    if (status === "loading") return;
    if (status === "loggedOut" || !user) {
      router.replace("/login");
      return;
    }
    if (hasPermission(user, PERM.DASHBOARD_ACCESS)) router.replace("/dashboard");
    else if (hasPermission(user, PERM.PRODUCTION_ENTRY_ACCESS)) router.replace("/entry");
    else router.replace(roleHome(user));
  }, [status, user, router]);

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#F9F9F9]">
      <p className="text-sm text-zinc-500">Memuat sesi...</p>
    </main>
  );
}
