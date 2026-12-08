"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/client/auth/session";
import { canUseEntry } from "@/lib/client/auth/permission";
import type { AuthUser } from "@/lib/client/types";

export function EntryShell({
  initialUser,
  children,
}: {
  initialUser: AuthUser;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { status, user, setUser } = useSession();
  const activeUser = status === "loggedOut" ? null : (user ?? initialUser);

  useEffect(() => {
    if (status === "loading") {
      setUser(initialUser);
    }
  }, [status, initialUser, setUser]);

  useEffect(() => {
    if (status === "loggedOut") {
      router.replace("/login");
      return;
    }
    if (activeUser && !canUseEntry(activeUser)) {
      router.replace("/login");
    }
  }, [status, activeUser, router]);

  if (!activeUser) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md items-center justify-center bg-[#F9F9F9] px-5 text-sm text-zinc-500">
        Mengalihkan ke halaman masuk...
      </main>
    );
  }

  return (
    <main className="min-h-dvh w-full bg-[#F9F9F9]">
      <div className="mx-auto w-full max-w-2xl px-4 pb-6 pt-4 sm:px-6 sm:pb-10 sm:pt-6">
        {children}
      </div>
    </main>
  );
}
