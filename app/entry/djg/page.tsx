import type { Metadata } from "next";
import { DjgFormPage } from "@/components/entry/forms/DjgFormPage";

export const metadata: Metadata = {
  title: "Entry DJG",
};

export default function Page() {
  return <DjgFormPage />;
}
