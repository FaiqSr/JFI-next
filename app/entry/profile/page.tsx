import type { Metadata } from "next";
import { EntryProfileView } from "@/components/entry/forms/EntryProfileView";

export const metadata: Metadata = {
  title: "Profil Saya",
};

export default function Page() {
  return <EntryProfileView />;
}
