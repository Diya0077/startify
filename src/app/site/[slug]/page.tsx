import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Globe, Rocket } from "lucide-react";
import { getAuthenticatedSession } from "@/server/auth/session";
import { isDatabaseConfigured } from "@/server/db/mongoose";
import { getWebsiteForViewerBySlug } from "@/server/services/website.service";
import { StorefrontRenderer } from "@/components/site/storefront-renderer";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isDatabaseConfigured()) {
    return { title: "Business Site | Startify" };
  }
  const res = await getWebsiteForViewerBySlug(slug);
  if (res.kind !== "READY") {
    return { title: "Startify Business Site" };
  }

  return {
    title: res.site.seo?.title || res.site.branding.businessName,
    description: res.site.seo?.description || res.site.sections.hero.subheadline,
    keywords: res.site.seo?.keywords ?? [],
  };
}

export default async function PublicBusinessSitePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isDatabaseConfigured()) {
    notFound();
  }

  const auth = await getAuthenticatedSession().catch(() => null);
  const result = await getWebsiteForViewerBySlug(slug, auth?.userId);

  if (result.kind === "NOT_FOUND") {
    notFound();
  }

  if (result.kind === "UNPUBLISHED") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.14),transparent_40%)] px-4">
        <Card className="w-full max-w-lg border-border/70 bg-background/90 p-8 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Globe className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-black tracking-tight">{result.businessName}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This business website is currently in draft mode and has not been published yet.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/"
              className="inline-flex h-9 items-center rounded-full border border-border px-4 text-xs font-medium hover:bg-muted"
            >
              Startify Home
            </Link>
            <Link
              href="/sign-in"
              className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Owner Sign In
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <div className="min-h-screen">
      {result.isDraftPreview && auth && (
        <div className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-2 border-b border-blue-400/40 bg-blue-600 px-4 py-2 text-xs text-white">
          <span className="font-medium">
            Draft Preview — Only visible to your workspace team until published live.
          </span>
          <Link
            href={`/u/${auth.userId}/dashboard/website`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-bold text-blue-700 hover:bg-blue-50"
          >
            <Rocket className="h-3.5 w-3.5" /> Open Website Builder to Publish
          </Link>
        </div>
      )}
      <StorefrontRenderer site={result.site} />
    </div>
  );
}
