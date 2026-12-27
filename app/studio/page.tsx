import { getAdminSession } from "@/lib/admin-auth";
import { Settings } from "@/components/studio/Settings";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Flux · Devices",
  robots: { index: false, follow: false },
};

export default async function DevicesPage() {
  const session = await getAdminSession();
  if (!session) redirect("/studio/login");
  return <Settings owner={session.login} />;
}
