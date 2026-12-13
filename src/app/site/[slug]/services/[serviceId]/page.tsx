import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAuthenticatedSession } from "@/server/auth/session";
import { isDatabaseConfigured } from "@/server/db/mongoose";
import { getPublicServiceDetail } from "@/server/services/website.service";
import { ServiceDetailView } from "@/components/site/service-detail-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; serviceId: string }>;
}): Promise<Metadata> {
  const { slug, serviceId } = await params;
  if (!isDatabaseConfigured()) {
    return { title: "Program Details | Startify" };
  }
  const res = await getPublicServiceDetail(slug, serviceId);
  if (res.kind !== "READY") {
    return { title: "Program Details | Startify" };
  }
  return {
    title: `${res.service.name} | ${res.site.branding.businessName}`,
    description: res.service.description || res.site.sections.hero.subheadline,
  };
}

export default async function PublicServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string; serviceId: string }>;
}) {
  const { slug, serviceId } = await params;
  if (!isDatabaseConfigured()) {
    notFound();
  }

  const auth = await getAuthenticatedSession().catch(() => null);
  const res = await getPublicServiceDetail(slug, serviceId, auth?.userId);

  if (res.kind !== "READY") {
    notFound();
  }

  return <ServiceDetailView site={res.site} service={res.service} />;
}
