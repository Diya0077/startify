import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAuthenticatedSession } from "@/server/auth/session";
import { isDatabaseConfigured } from "@/server/db/mongoose";
import { getPublicCustomPageBySlug } from "@/server/services/website.service";
import { CustomPageRenderer } from "@/components/site/custom-page-renderer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; pageSlug: string }>;
}): Promise<Metadata> {
  const { slug, pageSlug } = await params;
  if (!isDatabaseConfigured()) {
    return { title: "Page | Startify" };
  }
  const res = await getPublicCustomPageBySlug(slug, pageSlug);
  if (res.kind !== "READY") {
    return { title: "Page | Startify" };
  }
  return {
    title: `${res.page.title} | ${res.site.branding.businessName}`,
    description: res.site.seo?.description || res.site.sections.hero.subheadline,
  };
}

export default async function PublicCustomPage({
  params,
}: {
  params: Promise<{ slug: string; pageSlug: string }>;
}) {
  const { slug, pageSlug } = await params;
  if (!isDatabaseConfigured()) {
    notFound();
  }

  const auth = await getAuthenticatedSession().catch(() => null);
  const res = await getPublicCustomPageBySlug(slug, pageSlug, auth?.userId);

  if (res.kind !== "READY") {
    notFound();
  }

  return <CustomPageRenderer site={res.site} page={res.page} />;
}
