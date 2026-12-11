import { Suspense } from "react";
import type { Metadata } from "next";
import { UsersView } from "@/components/dashboard/users/UsersView";

export const metadata: Metadata = {
  title: "User Management",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-neutral-500">Memuat pengguna...</div>}>
      <UsersView />
    </Suspense>
  );
}
