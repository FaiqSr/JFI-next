import type { Metadata } from "next";
import { UsersView } from "@/components/dashboard/users/UsersView";

export const metadata: Metadata = {
  title: "User Management",
};

export default function Page() {
  return <UsersView />;
}
