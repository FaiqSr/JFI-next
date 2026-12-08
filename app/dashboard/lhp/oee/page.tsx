import { redirect } from "next/navigation";

export default function LhpOeeRedirectPage() {
  redirect("/dashboard/lhp?tab=oee");
}
