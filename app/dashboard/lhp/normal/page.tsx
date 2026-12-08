import { redirect } from "next/navigation";

export default function LhpNormalRedirectPage() {
  redirect("/dashboard/lhp?tab=normal");
}
