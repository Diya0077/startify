import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "@/server/auth/session";

export default async function LegacyDashboardRedirect() {
  const auth = await getAuthenticatedSession();
  if (!auth) redirect("/api/auth/clear-session?next=/sign-in");
  redirect(`/u/${auth.userId}/dashboard`);
}
