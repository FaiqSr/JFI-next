import type { Metadata } from "next";
import { RingFormPage } from "@/components/entry/forms/RingFormPage";

export const metadata: Metadata = {
  title: "Entry Ring 2",
};

export default function Page() {
  return <RingFormPage variant="ring-2" />;
}
