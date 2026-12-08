import { redirect } from "next/navigation";

export default function KodeLhpRedirectPage() {
  redirect("/dashboard/master?tab=kode-lhp");
}
