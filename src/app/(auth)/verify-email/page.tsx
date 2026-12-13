import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "@/server/auth/session";
import { resolveTenantContext } from "@/server/auth/tenant";
import { VerifyEmailClient } from "@/components/auth/verify-email-client";

export default async function VerifyEmailPage() {
  const auth = await getAuthenticatedSession().catch(() => null);
  if (auth?.user.emailVerified) {
    const ctx = await resolveTenantContext().catch(() => null);
    redirect(ctx ? `/u/${auth.userId}/dashboard` : "/onboarding");
  }

  return <VerifyEmailClient defaultEmail={auth?.user.email ?? ""} />;
}
