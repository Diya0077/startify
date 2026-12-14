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
  page: {
    id: string;
    title: string;
    slug: string;
    pageMode?: "BLOCKS" | "CUSTOM_HTML";
    customHtml?: string;
    blocks: CustomPageBlockView[];
  };
}) {
  const tree = getLayoutTreeForCustomPage(page);

  return (
    <StorefrontRenderer
      site={site}
      treeOverride={page.pageMode === "CUSTOM_HTML" ? undefined : tree}
      customHtmlOverride={page.pageMode === "CUSTOM_HTML" ? (page.customHtml ?? "") : undefined}
    />
  );
}
