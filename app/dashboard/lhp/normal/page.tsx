import type { Metadata } from "next";
import { LhpNormalView } from "@/components/dashboard/lhp/normal/LhpNormalView";

export const metadata: Metadata = {
  title: "LHP Normal",
};

export default function Page() {
  return <LhpNormalView />;
}
