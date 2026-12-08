import { redirect } from "next/navigation";

export default function MesinAliasRedirectPage() {
  redirect("/dashboard/master?tab=mesin-alias");
}
