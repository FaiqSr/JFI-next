import type { Metadata } from "next";
import { SeFormPage } from "@/components/entry/forms/SeFormPage";

export const metadata: Metadata = {
  title: "Entry SE",
};

export default function Page() {
  return <SeFormPage />;
}
