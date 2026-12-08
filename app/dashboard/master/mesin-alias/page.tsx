import type { Metadata } from "next";
import { MesinAliasView } from "@/components/dashboard/master/MesinAliasView";

export const metadata: Metadata = {
  title: "Tabel Job Desc",
};

export default function Page() {
  return <MesinAliasView />;
}
