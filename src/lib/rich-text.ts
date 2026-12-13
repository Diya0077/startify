const ALLOWED_TAGS = new Set(["b", "strong", "i", "em", "u", "ul", "ol", "li", "p", "br", "div"]);

/**
 * Strictly sanitizes rich-text HTML to allow only safe inline formatting
 * (bold, italic, underline, lists, paragraphs, line breaks) with zero attributes or scripts.
 */
export function sanitizeRichTextHtml(raw: string): string {
  if (!raw) return "";

  // Remove script/style blocks completely before tag stripping
  let cleaned = raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "");

  // Normalize tags and strip all attributes
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9-]+)(?:\s[^>]*)?\/?>/g, (match, tagName: string) => {
    const tag = tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    const isClosing = match.startsWith("</");
    if (tag === "br") return isClosing ? "" : "<br />";
    const normalized = tag === "b" ? "strong" : tag === "i" ? "em" : tag === "div" ? "p" : tag;
    return isClosing ? `</${normalized}>` : `<${normalized}>`;
  });

  return cleaned.trim();
}

export function hasRichTextMarkup(value: string): boolean {
  return /<(strong|em|u|ul|ol|li|p|br|b|i|div)[\s>]/i.test(value);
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
