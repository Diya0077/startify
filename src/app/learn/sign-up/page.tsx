import { connectDB, isDatabaseConfigured } from "@/server/db/mongoose";
import { Website } from "@/server/models";
import { LearnerAuthForm, type LearnerAuthBranding } from "@/components/learn/learner-auth-form";

function sanitizeNextPath(raw?: string): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/learn";
  return raw;
}

function extractSiteSlug(siteParam?: string, nextPath?: string): string | null {
  if (siteParam && /^[a-z0-9-]+$/i.test(siteParam.trim())) {
    return siteParam.trim().toLowerCase();
  }
  const match = nextPath?.match(/^\/site\/([a-z0-9-]+)(?:\/|$|\?)/i);
  return match ? match[1].toLowerCase() : null;
}

async function resolveSiteBranding(slug: string | null): Promise<LearnerAuthBranding | null> {
  if (!slug || !isDatabaseConfigured()) return null;
  await connectDB();
  const site = await Website.findOne({ slug })
    .select("slug branding theme")
    .lean();
  if (!site) return null;
  return {
    slug: site.slug,
    businessName: site.branding.businessName,
    logoUrl: site.branding.logoUrl,
    tagline: site.branding.tagline,
    primaryColor: site.theme?.primaryColor || "#2563EB",
    mode: site.theme?.mode === "dark" ? "dark" : "light",
  };
}

export default async function LearnerSignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; site?: string }>;
}) {
  const sp = await searchParams;
  const nextPath = sanitizeNextPath(sp.next);
  const slug = extractSiteSlug(sp.site, nextPath);
  const siteBranding = await resolveSiteBranding(slug);

  return (
    <LearnerAuthForm
      flow="sign-up"
      nextPath={nextPath}
      siteBranding={siteBranding}
    />
  );
}
