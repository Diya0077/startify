const ALLOWED_TAGS = new Set([
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "del",
  "strike",
  "code",
  "h1",
  "h2",
  "h3",
  "p",
  "br",
  "ul",
  "ol",
  "li",
  "a",
  "span",
  "div",
  "font",
]);

const SAFE_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*[01]?\.?\d+)?\s*\)|transparent|inherit)$/;
const SAFE_SIZE_RE = /^(\d{1,2}(?:\.\d+)?)(px|rem|em)$/;
const SAFE_ALIGN_RE = /^(left|center|right|justify)$/;

function sanitizeStyleAttr(rawStyle: string): string {
  const safeParts: string[] = [];
  for (const decl of rawStyle.split(";")) {
    const colonIdx = decl.indexOf(":");
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!val) continue;
    if ((prop === "color" || prop === "background-color") && SAFE_COLOR_RE.test(val)) {
      safeParts.push(`${prop}: ${val}`);
    } else if (prop === "font-size" && SAFE_SIZE_RE.test(val)) {
      safeParts.push(`font-size: ${val}`);
    } else if (prop === "text-align" && SAFE_ALIGN_RE.test(val)) {
      safeParts.push(`text-align: ${val}`);
    }
  }
  return safeParts.join("; ");
}

export function sanitizeLinkHref(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (/^(https?:\/\/|mailto:|\/|#)/i.test(trimmed)) {
    return trimmed.replace(/"/g, "&quot;");
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) {
    return `https://${trimmed.replace(/"/g, "&quot;")}`;
  }
  return null;
}

/**
 * Strictly sanitizes rich-text HTML to allow only safe formatting tags,
 * safe links, and validated inline color/font-size/alignment styles.
 */
export function sanitizeRichTextHtml(raw: string): string {
  if (!raw) return "";

  let cleaned = raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "");

  cleaned = cleaned.replace(
    /<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g,
    (_match, slash: string, tagName: string, attrsRaw: string) => {
      const tag = tagName.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      const isClosing = slash === "/";

      if (tag === "br") return isClosing ? "" : "<br />";

      const mappedTag =
        tag === "b"
          ? "strong"
          : tag === "i"
            ? "em"
            : tag === "strike" || tag === "del"
              ? "s"
              : tag === "div"
                ? "p"
                : tag === "font"
                  ? "span"
                  : tag;

      if (isClosing) {
        return `</${mappedTag}>`;
      }

      const safeAttrs: string[] = [];

      if (mappedTag === "a") {
        const hrefMatch = attrsRaw.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        const rawHref = hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? "";
        const safeHref = sanitizeLinkHref(rawHref);
        if (safeHref) {
          safeAttrs.push(`href="${safeHref}"`);
          if (/^https?:\/\//i.test(safeHref)) {
            safeAttrs.push('target="_blank"', 'rel="noopener noreferrer"');
          }
        }
      }

      if (tag === "font") {
        const colorMatch = attrsRaw.match(/color\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        const colorVal = colorMatch?.[1] ?? colorMatch?.[2] ?? "";
        if (SAFE_COLOR_RE.test(colorVal.trim())) {
          safeAttrs.push(`style="color: ${colorVal.trim()}"`);
        }
      } else {
        const styleMatch = attrsRaw.match(/style\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        const rawStyle = styleMatch?.[1] ?? styleMatch?.[2] ?? "";
        if (rawStyle) {
          const safeStyle = sanitizeStyleAttr(rawStyle);
          if (safeStyle) {
            safeAttrs.push(`style="${safeStyle}"`);
          }
        }
      }

      return safeAttrs.length > 0 ? `<${mappedTag} ${safeAttrs.join(" ")}>` : `<${mappedTag}>`;
    }
  );

  return cleaned.trim();
}

export function hasRichTextMarkup(value: string): boolean {
  return /<(strong|em|u|s|del|code|h1|h2|h3|ul|ol|li|p|br|a|span|font|b|i|div)[\s>]/i.test(value);
}

/**
 * Converts plain text with newlines into initial HTML for contentEditable editing.
 */
export function toEditableHtml(value: string): string {
  if (!value) return "";
  if (hasRichTextMarkup(value)) {
    return sanitizeRichTextHtml(value);
  }
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br />");
}
