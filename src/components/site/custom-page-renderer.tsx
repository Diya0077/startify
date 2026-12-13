"use client";

import { getLayoutTreeForCustomPage } from "@/lib/constants/elementor-tree";
import { StorefrontRenderer, type StorefrontData } from "@/components/site/storefront-renderer";

export interface CustomPageBlockView {
  id: string;
  type: string;
  heading?: string;
  body?: string;
  data?: Record<string, unknown>;
}

export function CustomPageRenderer({
  site,
  page,
}: {
  site: StorefrontData;
  page: { id: string; title: string; slug: string; blocks: CustomPageBlockView[] };
}) {
  const tree = getLayoutTreeForCustomPage(page);

  return (
    <StorefrontRenderer
      site={site}
      treeOverride={tree}
      customPageTitle={page.title}
    />
  );
}
