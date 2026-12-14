import type { ElementorNode, LayoutTree, WidgetNode } from "@/lib/constants/elementor-tree";
import { nextTreeNodeId } from "@/lib/constants/elementor-tree";
import { migrateAndValidateLayoutTree, type ValidatedLayoutTree } from "@/lib/validators/page-schema";
import { formatMoney } from "@/lib/money";
import type { StorefrontData } from "@/components/site/storefront-renderer";

const ALLOWED_HTML_TAGS = new Set([
  "section",
  "header",
  "main",
  "footer",
  "article",
  "aside",
  "nav",
  "div",
  "span",
  "p",
  "br",
  "hr",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "small",
  "mark",
  "blockquote",
  "code",
  "pre",
  "ul",
  "ol",
  "li",
  "dl",
  "dt",
  "dd",
  "a",
  "img",
  "button",
  "figure",
  "figcaption",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "badge",
  "style",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeSafeUrl(rawUrl: string, allowDataImage = false): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^(javascript|vbscript|data:text\/html)/i.test(trimmed)) return null;
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)) {
    return trimmed.replace(/"/g, "&quot;");
  }
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/i.test(trimmed)) {
    return trimmed.replace(/"/g, "&quot;");
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) {
    return `https://${trimmed.replace(/"/g, "&quot;")}`;
  }
  return null;
}

function sanitizeInlineStyleValue(rawStyle: string): string {
  const lower = rawStyle.toLowerCase();
  if (
    lower.includes("expression(") ||
    lower.includes("javascript:") ||
    lower.includes("vbscript:") ||
    lower.includes("-moz-binding") ||
    lower.includes("behavior:")
  ) {
    return "";
  }
  return rawStyle.replace(/"/g, "'").trim();
}

function sanitizeScopedCss(rawCss: string): string {
  const cleaned = rawCss
    .replace(/@import[^;]*;?/gi, "")
    .replace(/expression\s*\([^)]*\)/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/vbscript\s*:/gi, "")
    .replace(/-moz-binding\s*:[^;]+;?/gi, "")
    .replace(/behavior\s*:[^;]+;?/gi, "")
    .replace(/(^|[\s,{])(?:html|body|:root)(?=[\s,{:.#])/gi, "$1.startify-custom-html-root")
    .trim();
  return cleaned;
}

export function extractHtmlTitle(rawHtml: string): string | undefined {
  const match = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const cleaned = match?.[1]?.replace(/<[^>]+>/g, "").trim();
  return cleaned ? cleaned.slice(0, 120) : undefined;
}

function extractBodyContent(rawHtml: string): { headStyles: string[]; bodyHtml: string } {
  const headStyles: string[] = [];
  const headMatch = rawHtml.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  if (headMatch?.[1]) {
    const styleMatches = headMatch[1].matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi);
    for (const m of styleMatches) {
      if (m[1]?.trim()) headStyles.push(m[1]);
    }
  }
  const bodyMatch = rawHtml.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  let bodyHtml = bodyMatch?.[1] ?? rawHtml;
  if (bodyHtml.includes('class="stf-wrap"') && bodyHtml.includes('class="stf-header"')) {
    const mainMatch = bodyHtml.match(/<main[^>]*class="stf-wrap"[^>]*>([\s\S]*?)<\/main>/i);
    if (mainMatch?.[1]) {
      bodyHtml = mainMatch[1];
    }
  }
  return { headStyles, bodyHtml };
}

/**
 * Strictly sanitizes creator-imported HTML pages so custom landing layouts, CSS styles,
 * Tailwind utility classes, images, links, and tables render safely without XSS or script execution.
 */
export function sanitizeCustomPageHtml(rawHtml: string): string {
  if (!rawHtml || !rawHtml.trim()) return "";

  const { headStyles, bodyHtml } = extractBodyContent(rawHtml);
  const combinedInput =
    headStyles.length > 0
      ? `${headStyles.map((css) => `<style>${css}</style>`).join("\n")}\n${bodyHtml}`
      : bodyHtml;

  // Strip dangerous active tags and their inner content completely
  let cleaned = combinedInput
    .replace(/<!DOCTYPE[^>]*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript[\s\S]*?>[\s\S]*?<\/noscript>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[\s\S]*?>[\s\S]*?<\/embed>/gi, "")
    .replace(/<applet[\s\S]*?>[\s\S]*?<\/applet>/gi, "")
    .replace(/<svg[\s\S]*?>[\s\S]*?<\/svg>/gi, "")
    .replace(/<(base|meta|link|title)[^>]*>/gi, "");

  // Sanitize <style> contents safely without stripping CSS rules
  cleaned = cleaned.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_m, css: string) => {
    const safeCss = sanitizeScopedCss(css);
    return safeCss ? `<style>${safeCss}</style>` : "";
  });

  // Clean tags and attributes outside <style> blocks
  const styleBlocks: string[] = [];
  cleaned = cleaned.replace(/<style>[\s\S]*?<\/style>/gi, (block) => {
    const idx = styleBlocks.length;
    styleBlocks.push(block);
    return `__STARTIFY_STYLE_${idx}__`;
  });

  cleaned = cleaned.replace(
    /<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g,
    (_match, slash: string, tagName: string, attrsRaw: string) => {
      const tag = tagName.toLowerCase();
      if (!ALLOWED_HTML_TAGS.has(tag) || tag === "style") return "";
      const isClosing = slash === "/";
      if (isClosing) {
        return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
      }

      const safeAttrs: string[] = [];

      const idMatch = attrsRaw.match(/\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const rawId = idMatch?.[1] ?? idMatch?.[2];
      if (rawId && /^[a-zA-Z0-9_-]{1,80}$/.test(rawId)) {
        safeAttrs.push(`id="${rawId}"`);
      }

      const classMatch = attrsRaw.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const rawClass = classMatch?.[1] ?? classMatch?.[2];
      if (rawClass) {
        const safeClass = rawClass.replace(/[^a-zA-Z0-9_\-:\s/[\].()%]/g, "").trim();
        if (safeClass) safeAttrs.push(`class="${safeClass}"`);
      }

      const styleMatch = attrsRaw.match(/\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const rawStyle = styleMatch?.[1] ?? styleMatch?.[2];
      if (rawStyle) {
        const safeStyle = sanitizeInlineStyleValue(rawStyle);
        if (safeStyle) safeAttrs.push(`style="${safeStyle}"`);
      }

      if (tag === "a") {
        const hrefMatch = attrsRaw.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        const safeHref = sanitizeSafeUrl(hrefMatch?.[1] ?? hrefMatch?.[2] ?? "");
        if (safeHref) {
          safeAttrs.push(`href="${safeHref}"`);
          if (/^https?:\/\//i.test(safeHref)) {
            safeAttrs.push('target="_blank"', 'rel="noopener noreferrer"');
          }
        }
      }

      if (tag === "img") {
        const srcMatch = attrsRaw.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        const safeSrc = sanitizeSafeUrl(srcMatch?.[1] ?? srcMatch?.[2] ?? "", true);
        if (!safeSrc) return "";
        safeAttrs.push(`src="${safeSrc}"`);

        const altMatch = attrsRaw.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        const altVal = escapeHtml((altMatch?.[1] ?? altMatch?.[2] ?? "").slice(0, 200));
        safeAttrs.push(`alt="${altVal}"`);
        safeAttrs.push('loading="lazy"');
      }

      const titleMatch = attrsRaw.match(/\btitle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const rawTitle = titleMatch?.[1] ?? titleMatch?.[2];
      if (rawTitle) {
        safeAttrs.push(`title="${escapeHtml(rawTitle.slice(0, 200))}"`);
      }

      if (VOID_TAGS.has(tag)) {
        return safeAttrs.length > 0 ? `<${tag} ${safeAttrs.join(" ")} />` : `<${tag} />`;
      }
      return safeAttrs.length > 0 ? `<${tag} ${safeAttrs.join(" ")}>` : `<${tag}>`;
    }
  );

  for (let i = 0; i < styleBlocks.length; i++) {
    cleaned = cleaned.replace(`__STARTIFY_STYLE_${i}__`, styleBlocks[i]);
  }

  return cleaned.trim();
}

function renderWidgetNodeToHtml(node: WidgetNode, site: StorefrontData): string {
  const s = node.settings ?? {};
  const accent = site.theme?.primaryColor || "#2563eb";
  const alignStyle = s.align ? `text-align: ${s.align};` : "";
  const colorStyle = s.textColor ? `color: ${escapeHtml(s.textColor)};` : "";
  const bgStyle = s.bgColor ? `background-color: ${escapeHtml(s.bgColor)};` : "";
  const boxStyle = [alignStyle, colorStyle, bgStyle].filter(Boolean).join(" ");
  const styleAttr = boxStyle ? ` style="${boxStyle}"` : "";

  switch (node.widgetType) {
    case "html":
      return `<section class="stf-section stf-custom-html"${styleAttr}>\n${sanitizeCustomPageHtml(
        s.body || ""
      )}\n</section>`;

    case "hero":
      return `<section class="stf-section stf-hero"${styleAttr}>
  <span class="stf-badge">${escapeHtml(site.branding.businessName)}</span>
  <h1>${escapeHtml(s.heading || site.sections.hero.headline)}</h1>
  <p class="stf-lead">${escapeHtml(s.subheadline || site.sections.hero.subheadline)}</p>
  <div class="stf-actions">
    <a class="stf-btn" href="${escapeHtml(s.buttonHref || "#contact")}">${escapeHtml(
        s.buttonText || site.sections.hero.ctaText || "Get Started"
      )}</a>
  </div>
  ${
    s.imageUrl || site.sections.hero.heroImageUrl
      ? `<img class="stf-hero-img" src="${escapeHtml(
          s.imageUrl || site.sections.hero.heroImageUrl || ""
        )}" alt="${escapeHtml(site.branding.businessName)}" />`
      : ""
  }
</section>`;

    case "about":
      return `<section class="stf-section stf-card"${styleAttr}>
  <h2>${escapeHtml(s.heading || site.sections.about.title)}</h2>
  <p>${escapeHtml(s.body || site.sections.about.body)}</p>
</section>`;

    case "services":
      return `<section id="services" class="stf-section"${styleAttr}>
  <h2>${escapeHtml(s.heading || site.sections.servicesTitle || "Services & Offerings")}</h2>
  <p class="stf-muted">${escapeHtml(s.subheadline || site.sections.servicesSubtitle || "")}</p>
  <div class="stf-grid">
    ${(site.services ?? [])
      .map(
        (svc) => `<article class="stf-card">
      <h3>${escapeHtml(svc.name)}</h3>
      <p>${escapeHtml(svc.description || "")}</p>
      <strong>${escapeHtml(formatMoney(svc.priceMinor, site.currency))}</strong>
    </article>`
      )
      .join("\n    ")}
  </div>
</section>`;

    case "courses":
      return `<section id="courses" class="stf-section"${styleAttr}>
  <h2>${escapeHtml(s.heading || "Courses & Programs")}</h2>
  <div class="stf-grid">
    ${(site.courses ?? [])
      .map(
        (c) => `<article class="stf-card">
      <h3>${escapeHtml(c.title)}</h3>
      <p>${escapeHtml(c.subtitle || c.description || "")}</p>
      <strong>${c.priceMinor > 0 ? escapeHtml(formatMoney(c.discountedPriceMinor ?? c.priceMinor, c.currency)) : "Free"}</strong>
    </article>`
      )
      .join("\n    ")}
  </div>
</section>`;

    case "heading":
      return `<div class="stf-section"${styleAttr}>
  <h2>${escapeHtml(s.heading || "Heading")}</h2>
  ${s.subheadline ? `<p class="stf-muted">${escapeHtml(s.subheadline)}</p>` : ""}
</div>`;

    case "text":
      return `<div class="stf-section"${styleAttr}>
  ${s.heading ? `<h3>${escapeHtml(s.heading)}</h3>` : ""}
  <div class="stf-prose">${s.body ? sanitizeCustomPageHtml(s.body) : ""}</div>
</div>`;

    case "image":
      return `<figure class="stf-section"${styleAttr}>
  ${s.imageUrl ? `<img src="${escapeHtml(s.imageUrl)}" alt="${escapeHtml(s.heading || "Image")}" />` : ""}
  ${s.heading ? `<figcaption>${escapeHtml(s.heading)}</figcaption>` : ""}
</figure>`;

    case "button":
      return `<div class="stf-section"${styleAttr}>
  <a class="stf-btn" href="${escapeHtml(s.buttonHref || "#contact")}">${escapeHtml(
        s.buttonText || "Learn More"
      )}</a>
</div>`;

    case "cta":
      return `<section class="stf-section stf-cta" style="background-color: ${escapeHtml(
        s.bgColor || accent
      )}; color: ${escapeHtml(s.textColor || "#ffffff")};">
  <h2>${escapeHtml(s.heading || "Ready to get started?")}</h2>
  ${s.body ? `<p>${escapeHtml(s.body)}</p>` : ""}
  <a class="stf-btn stf-btn-light" href="${escapeHtml(s.buttonHref || "#contact")}">${escapeHtml(
        s.buttonText || "Get Started"
      )}</a>
</section>`;

    case "gallery":
      return `<section class="stf-section"${styleAttr}>
  <h2>${escapeHtml(s.heading || "Gallery")}</h2>
  <div class="stf-grid">
    ${(site.sections.gallery ?? [])
      .map(
        (g) => `<figure class="stf-card">
      <img src="${escapeHtml(g.url)}" alt="${escapeHtml(g.caption || "Gallery image")}" />
      ${g.caption ? `<figcaption>${escapeHtml(g.caption)}</figcaption>` : ""}
    </figure>`
      )
      .join("\n    ")}
  </div>
</section>`;

    case "testimonials":
      return `<section class="stf-section"${styleAttr}>
  <h2>${escapeHtml(s.heading || "Testimonials")}</h2>
  <div class="stf-grid">
    ${(site.sections.testimonials ?? [])
      .map(
        (t) => `<blockquote class="stf-card">
      <p>"${escapeHtml(t.quote)}"</p>
      <footer><strong>${escapeHtml(t.author)}</strong>${t.role ? ` — ${escapeHtml(t.role)}` : ""}</footer>
    </blockquote>`
      )
      .join("\n    ")}
  </div>
</section>`;

    case "faqs":
      return `<section class="stf-section"${styleAttr}>
  <h2>${escapeHtml(s.heading || "Frequently Asked Questions")}</h2>
  ${(site.sections.faqs ?? [])
    .map(
      (f) => `<div class="stf-card">
    <h3>${escapeHtml(f.question)}</h3>
    <p>${escapeHtml(f.answer)}</p>
  </div>`
    )
    .join("\n  ")}
</section>`;

    case "pricing":
      return `<section class="stf-section"${styleAttr}>
  <h2>${escapeHtml(s.heading || "Pricing Plans")}</h2>
  <div class="stf-grid">
    ${(s.pricingPlans ?? [])
      .map(
        (p) => `<article class="stf-card">
      <h3>${escapeHtml(p.name)}</h3>
      <p class="stf-price">${escapeHtml(p.price)}</p>
      ${p.description ? `<p>${escapeHtml(p.description)}</p>` : ""}
      ${
        p.features?.length
          ? `<ul>${p.features.map((feat) => `<li>${escapeHtml(feat)}</li>`).join("")}</ul>`
          : ""
      }
    </article>`
      )
      .join("\n    ")}
  </div>
</section>`;

    case "contact":
      return `<section id="contact" class="stf-section stf-card"${styleAttr}>
  <h2>${escapeHtml(s.heading || "Contact Us")}</h2>
  ${site.branding.email ? `<p>Email: <a href="mailto:${escapeHtml(site.branding.email)}">${escapeHtml(site.branding.email)}</a></p>` : ""}
  ${site.branding.phone ? `<p>Phone: ${escapeHtml(site.branding.phone)}</p>` : ""}
  ${site.branding.address ? `<p>Address: ${escapeHtml(site.branding.address)}</p>` : ""}
</section>`;

    case "divider":
      return `<hr class="stf-divider" />`;

    case "spacer":
      return `<div style="height: ${Math.max(16, s.height ?? 40)}px;"></div>`;

    default:
      return `<div class="stf-section"${styleAttr}>${
        s.heading ? `<h3>${escapeHtml(s.heading)}</h3>` : ""
      }${s.body ? `<p>${escapeHtml(s.body)}</p>` : ""}</div>`;
  }
}

function renderTreeNodeToHtml(
  nodeId: string,
  tree: LayoutTree,
  site: StorefrontData
): string {
  const node: ElementorNode | undefined = tree.nodes[nodeId];
  if (!node) return "";
  if (node.kind === "widget") {
    return renderWidgetNodeToHtml(node, site);
  }
  const inner = node.children
    .map((childId) => renderTreeNodeToHtml(childId, tree, site))
    .filter(Boolean)
    .join("\n");
  const isGrid = node.settings.display === "grid";
  const cols = node.settings.gridColumns || 1;
  const cls = isGrid ? `stf-container stf-grid-${cols}` : `stf-container stf-${node.settings.flexDirection}`;
  return `<div class="${cls}">\n${inner}\n</div>`;
}

/**
 * Exports either a CUSTOM_HTML page or a visual LayoutTree page into a portable,
 * responsive standalone HTML5 document styled to match the business theme.
 */
export function exportPageToHtmlDocument(params: {
  site: StorefrontData;
  tree: LayoutTree;
  pageTitle: string;
  pageMode?: "BLOCKS" | "CUSTOM_HTML";
  customHtml?: string;
}): string {
  const accent = params.site.theme?.primaryColor || "#2563eb";
  const isDark = params.site.theme?.mode === "dark";
  const bg = isDark ? "#020617" : "#f8fafc";
  const cardBg = isDark ? "#0f172a" : "#ffffff";
  const fg = isDark ? "#f8fafc" : "#0f172a";
  const muted = isDark ? "#94a3b8" : "#475569";
  const border = isDark ? "#1e293b" : "#e2e8f0";

  const bodyMarkup =
    params.pageMode === "CUSTOM_HTML" && params.customHtml?.trim()
      ? sanitizeCustomPageHtml(params.customHtml)
      : renderTreeNodeToHtml(params.tree.rootId, params.tree, params.site);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.pageTitle)} | ${escapeHtml(params.site.branding.businessName)}</title>
  <style>
    :root { --accent: ${escapeHtml(accent)}; --bg: ${bg}; --card: ${cardBg}; --fg: ${fg}; --muted: ${muted}; --border: ${border}; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: var(--bg); color: var(--fg); line-height: 1.6; }
    .stf-wrap { max-width: 1120px; margin: 0 auto; padding: 32px 20px; }
    .stf-header { border-bottom: 1px solid var(--border); padding: 16px 20px; background: var(--card); }
    .stf-header-inner { max-width: 1120px; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
    .stf-brand { font-weight: 800; font-size: 18px; color: var(--fg); text-decoration: none; }
    .stf-nav { display: flex; flex-wrap: wrap; gap: 16px; font-size: 14px; }
    .stf-nav a { color: var(--muted); text-decoration: none; }
    .stf-section { margin-bottom: 28px; }
    .stf-card { background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 24px; }
    .stf-cta { border-radius: 20px; padding: 32px; }
    .stf-badge { display: inline-block; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 999px; background: color-mix(in srgb, var(--accent) 15%, transparent); color: var(--accent); }
    .stf-lead { font-size: 17px; color: var(--muted); max-width: 700px; }
    .stf-muted { color: var(--muted); }
    .stf-btn { display: inline-block; background: var(--accent); color: #ffffff; padding: 10px 22px; border-radius: 999px; font-weight: 600; text-decoration: none; font-size: 14px; }
    .stf-btn-light { background: #ffffff; color: #0f172a; }
    .stf-grid, .stf-grid-2 { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
    .stf-grid-3 { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
    .stf-grid-4 { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); }
    .stf-row { display: flex; flex-wrap: wrap; gap: 16px; }
    .stf-column { display: flex; flex-direction: column; gap: 16px; }
    img { max-width: 100%; border-radius: 12px; height: auto; }
    .stf-divider { border: 0; border-top: 1px solid var(--border); margin: 24px 0; }
    .stf-footer { border-top: 1px solid var(--border); padding: 24px 20px; text-align: center; color: var(--muted); font-size: 13px; }
  </style>
</head>
<body>
  <header class="stf-header">
    <div class="stf-header-inner">
      <span class="stf-brand">${escapeHtml(params.site.branding.businessName)}</span>
      <nav class="stf-nav">
        ${(params.site.sections.navbar?.links ?? [])
          .map((lnk) => `<a href="${escapeHtml(lnk.href)}">${escapeHtml(lnk.label)}</a>`)
          .join("\n        ")}
      </nav>
    </div>
  </header>
  <main class="stf-wrap">
    ${bodyMarkup}
  </main>
  <footer class="stf-footer">
    ${escapeHtml(
      params.site.sections.footer?.copyrightText ||
        params.site.sections.footerNote ||
        `© ${new Date().getFullYear()} ${params.site.branding.businessName}. All rights reserved.`
    )}
  </footer>
</body>
</html>`;
}

/**
 * Converts imported HTML into a validated Startify LayoutTree using sanitized `html` widgets
 * so creators can import full custom sections or pages onto visual pages safely.
 */
export function importHtmlIntoLayoutTree(rawHtml: string, label = "Imported HTML Section"): ValidatedLayoutTree {
  const sanitized = sanitizeCustomPageHtml(rawHtml);
  if (!sanitized) {
    throw new Error("The imported HTML is empty or contains no safe displayable markup.");
  }

  const rootId = "root";
  const widgetId = nextTreeNodeId("html");

  // Chunk oversized imported documents safely under widget body limits (20k per widget)
  const MAX_CHUNK = 18000;
  const nodes: Record<string, unknown> = {};
  const childIds: string[] = [];

  if (sanitized.length <= MAX_CHUNK) {
    nodes[widgetId] = {
      id: widgetId,
      kind: "widget",
      widgetType: "html",
      label: label.slice(0, 120) || "Imported HTML",
      settings: {
        heading: label.slice(0, 120),
        body: sanitized,
        padding: "none",
      },
    };
    childIds.push(widgetId);
  } else {
    // Split on top-level </section> boundaries or fixed safe chunks
    let remaining = sanitized;
    let part = 1;
    while (remaining.length > 0 && part <= 12) {
      let cut = remaining.length;
      if (remaining.length > MAX_CHUNK) {
        const splitIdx = remaining.lastIndexOf("</section>", MAX_CHUNK);
        cut = splitIdx > 1000 ? splitIdx + "</section>".length : MAX_CHUNK;
      }
      const chunk = remaining.slice(0, cut).trim();
      remaining = remaining.slice(cut).trim();
      const wId = nextTreeNodeId(`html-${part}`);
      nodes[wId] = {
        id: wId,
        kind: "widget",
        widgetType: "html",
        label: `${label.slice(0, 100)} (${part})`,
        settings: {
          heading: label.slice(0, 120),
          body: chunk,
          padding: "none",
        },
      };
      childIds.push(wId);
      part += 1;
    }
  }

  nodes[rootId] = {
    id: rootId,
    kind: "container",
    label: "Page Root",
    settings: {
      display: "flex",
      flexDirection: "column",
      gridColumns: 1,
      gap: "lg",
      padding: "none",
      justifyContent: "start",
      alignItems: "stretch",
      wrap: false,
    },
    children: childIds,
  };

  return migrateAndValidateLayoutTree({
    schemaVersion: 2,
    rootId,
    nodes,
  });
}
