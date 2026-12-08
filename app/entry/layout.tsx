import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth/server-session";
import { canUseEntry } from "@/lib/client/auth/permission";
import { EntryShell } from "@/components/entry/layout/EntryShell";

const ENTRY_DENIED = "Akun ini tidak memiliki izin akses ke aplikasi pencatatan produksi.";

export default async function EntryLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerSession();
  if (!user) {
    redirect("/login");
  }
  if (!canUseEntry(user)) {
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md items-center justify-center bg-[#F9F9F9] px-5">
        <p className="max-w-sm text-center text-sm text-red-600">{ENTRY_DENIED}</p>
      </main>
    );
  }
  return <EntryShell initialUser={user}>{children}</EntryShell>;
}
