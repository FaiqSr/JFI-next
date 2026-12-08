import type { Metadata } from "next";
import { GnmFormPage } from "@/components/entry/forms/GnmFormPage";

export const metadata: Metadata = {
  title: "Entry GNM",
};

export default function Page() {
  return <GnmFormPage />;
}
