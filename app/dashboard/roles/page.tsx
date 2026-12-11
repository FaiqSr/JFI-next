import { Suspense } from "react";
import type { Metadata } from "next";
import { RolesView } from "@/components/dashboard/roles/RolesView";

export const metadata: Metadata = {
  title: "Role & Hak Akses",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="py-12 text-sm text-neutral-500">Memuat role...</div>}>
      <RolesView />
    </Suspense>
  );
}
