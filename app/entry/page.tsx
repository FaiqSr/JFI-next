import type { Metadata } from "next";
import { EntryLanding } from "@/components/entry/layout/EntryLanding";

export const metadata: Metadata = {
  title: "Work Sheet Entry",
};

export default function EntryLandingPage() {
  return <EntryLanding />;
}
