import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "@/server/auth/session";

export default async function LegacyDashboardSubRedirect({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const auth = await getAuthenticatedSession();
  if (!auth) redirect("/api/auth/clear-session?next=/sign-in");
  const { slug } = await params;
  redirect(`/u/${auth.userId}/dashboard/${slug.join("/")}`);
}
