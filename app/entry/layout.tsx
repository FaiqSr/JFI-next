"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/client/auth/session";
import { canUseEntry } from "@/lib/client/auth/permission";

const ENTRY_DENIED = "Akun ini tidak memiliki izin akses ke aplikasi pencatatan produksi.";

/** Operator area shell: narrow wrapper + session/permission gate. */
export default function EntryLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { status, user } = useSession();

  useEffect(() => {
    if (status === "loading") return;
    if (status === "loggedOut" || !user) {
      router.replace("/login");
      return;
    }
    if (!canUseEntry(user)) router.replace("/login");
  }, [status, user, router]);

  if (status === "loading") {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md items-center justify-center bg-[#F9F9F9] px-5 text-sm text-zinc-500">
        Memuat sesi...
      </main>
    );
  }

  if (status === "loggedOut" || !user) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md items-center justify-center bg-[#F9F9F9] px-5 text-sm text-zinc-500">
        Mengalihkan ke halaman masuk...
      </main>
    );
  }

  if (!canUseEntry(user)) {
    return (
      <main className="mx-auto flex min-h-[100dvh] w-full max-w-md items-center justify-center bg-[#F9F9F9] px-5">
        <p className="max-w-sm text-center text-sm text-red-600">{ENTRY_DENIED}</p>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh] w-full bg-[#F9F9F9]">
      <div className="mx-auto w-full max-w-2xl px-4 pb-6 pt-4 sm:px-6 sm:pb-10 sm:pt-6">
        {children}
      </div>
    </main>
  );
}
