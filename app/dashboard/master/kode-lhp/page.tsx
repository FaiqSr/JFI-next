import type { Metadata } from "next";
import { KodeLhpView } from "@/components/dashboard/master/KodeLhpView";

export const metadata: Metadata = {
  title: "Tabel Effisien",
};

export default function Page() {
  return <KodeLhpView />;
}
