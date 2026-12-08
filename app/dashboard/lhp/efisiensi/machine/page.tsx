import { redirect } from "next/navigation";

export default function LhpEffMachineRedirectPage() {
  redirect("/dashboard/lhp?tab=efisiensi&entity=machine&mode=harian");
}
