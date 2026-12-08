import type { Metadata } from "next";
import { RolesView } from "@/components/dashboard/roles/RolesView";

export const metadata: Metadata = {
  title: "Role & Hak Akses",
};

export default function Page() {
  return <RolesView />;
}
