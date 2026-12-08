import { redirect } from "next/navigation";

export default function LhpRecapMachineRedirectPage() {
  redirect("/dashboard/lhp?tab=efisiensi&entity=machine&mode=rekap");
}
