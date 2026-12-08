import { redirect } from "next/navigation";

export default function LhpRecapOperatorRedirectPage() {
  redirect("/dashboard/lhp?tab=efisiensi&entity=operator&mode=rekap");
}
