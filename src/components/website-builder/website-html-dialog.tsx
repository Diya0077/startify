"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  Check,
  Code2,
  Copy,
  Crown,
  Download,
  FileCode2,
  Loader2,
  Upload,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { LayoutTree } from "@/lib/constants/elementor-tree";
import { exportPageToHtmlDocument } from "@/lib/website-html";
import type { StorefrontData } from "@/components/site/storefront-renderer";
import { HtmlCodeEditor } from "@/components/website-builder/html-code-editor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface ImportedCustomPagePayload {
  id: string;
  title: string;
  slug: string;
  isPublished: boolean;
  pageMode?: "BLOCKS" | "CUSTOM_HTML";
  customHtml?: string;
  blocks: Array<{
    type: "heading" | "text" | "image" | "cta" | "contact" | "spacer" | "html";
    heading?: string;
    body?: string;
    data?: Record<string, unknown>;
  }>;
}

export function WebsiteHtmlDialog({
  open,
  onOpenChange,
  customHtmlEnabled,
  planId,
  site,
  activeTree,
  activePageId,
  activePageTitle,
  activeCustomPage,
  onImportIntoCurrentTree,
  onPageSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customHtmlEnabled: boolean;
  planId: string;
  site: StorefrontData;
  activeTree: LayoutTree;
  activePageId: string;
  activePageTitle: string;
  activeCustomPage?: ImportedCustomPagePayload;
  onImportIntoCurrentTree: (nextTree: LayoutTree) => void;
  onPageSaved: (page: ImportedCustomPagePayload, linkInNavbar: boolean, isUpdate: boolean) => Promise<void> | void;
}) {
  const params = useParams<{ uid?: string }>();
  const uid = params?.uid;
  const [tab, setTab] = useState<"export" | "import">("export");
  const [copied, setCopied] = useState(false);

  const [importTarget, setImportTarget] = useState<
    "create_custom_html_page" | "update_custom_html_page" | "import_into_blocks"
  >(activeCustomPage?.pageMode === "CUSTOM_HTML" ? "update_custom_html_page" : "create_custom_html_page");
  const [importTitle, setImportTitle] = useState("");
  const [importSlug, setImportSlug] = useState("");
  const [importHtml, setImportHtml] = useState("");
  const [linkNavbar, setLinkNavbar] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const exportedHtml = useMemo(() => {
    if (!open) return "";
    return exportPageToHtmlDocument({
      site,
      tree: activeTree,
      pageTitle: activePageTitle,
      pageMode: activeCustomPage?.pageMode ?? "BLOCKS",
      customHtml: activeCustomPage?.customHtml,
    });
  }, [open, site, activeTree, activePageTitle, activeCustomPage]);

  async function handleCopyExport() {
    if (!exportedHtml) return;
    try {
      await navigator.clipboard.writeText(exportedHtml);
      setCopied(true);
      toast.success("HTML code copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  }

  function handleDownloadExport() {
    if (!exportedHtml) return;
    const safeSlug = activeCustomPage?.slug || "home";
    const blob = new Blob([exportedHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${site.slug}-${safeSlug}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${site.slug}-${safeSlug}.html`);
  }

  function handleHtmlFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200_000) {
      toast.error("HTML file must be 200 KB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      setImportHtml(content);
      if (!importTitle.trim()) {
        const baseName = file.name.replace(/\.(html?|txt)$/i, "");
        setImportTitle(baseName.replace(/[-_]+/g, " "));
        setImportSlug(
          baseName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "")
        );
      }
      toast.success(`Loaded "${file.name}"`);
    };
    reader.readAsText(file);
  }

  async function handleImportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!importHtml.trim()) {
      toast.error("Paste HTML code or upload a .html file first.");
      return;
    }

    setSubmitting(true);
    try {
      if (importTarget === "import_into_blocks") {
        const res = await apiFetch<{ layoutTree: LayoutTree }>("/api/website/html", {
          method: "POST",
          body: JSON.stringify({
            mode: "import_into_blocks",
            html: importHtml,
            title: importTitle.trim() || activePageTitle,
          }),
        });
        onImportIntoCurrentTree(res.layoutTree);
        toast.success(`Imported HTML into "${activePageTitle}" canvas! Save to publish.`);
        onOpenChange(false);
        return;
      }

      if (importTarget === "update_custom_html_page" && activeCustomPage) {
        const res = await apiFetch<{ page: ImportedCustomPagePayload }>("/api/website/html", {
          method: "POST",
          body: JSON.stringify({
            mode: "update_custom_html_page",
            pageId: activeCustomPage.id,
            html: importHtml,
          }),
        });
        await onPageSaved(res.page, false, true);
        toast.success(`Updated custom HTML page "${res.page.title}"!`);
        onOpenChange(false);
        return;
      }

      const cleanTitle = importTitle.trim() || "Custom HTML Page";
      const cleanSlug = (importSlug || cleanTitle)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

      const res = await apiFetch<{ page: ImportedCustomPagePayload }>("/api/website/html", {
        method: "POST",
        body: JSON.stringify({
          mode: "create_custom_html_page",
          title: cleanTitle,
          slug: cleanSlug,
          html: importHtml,
          isPublished: true,
        }),
      });
      await onPageSaved(res.page, linkNavbar, false);
      toast.success(`Created custom HTML page "/site/${site.slug}/${res.page.slug}"!`);
      setImportHtml("");
      setImportTitle("");
      setImportSlug("");
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "HTML import failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-x-hidden overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            <FileCode2 className="h-4 w-4 text-primary" />
            <span>Website HTML Import / Export</span>
            <Badge variant="outline" className="text-[10px]">
              Starter Plan &amp; Above
            </Badge>
          </DialogTitle>
        </DialogHeader>

        {!customHtmlEnabled ? (
          <div className="space-y-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-sm">
            <div className="flex items-center gap-2 font-bold text-amber-600 dark:text-amber-400">
              <Crown className="h-5 w-5" /> Starter Plan Required (Current: {planId})
            </div>
            <p className="text-xs leading-6 text-muted-foreground">
              Adding custom HTML pages, importing external HTML code, and exporting your website pages
              as standalone HTML files are available starting from the <strong>Starter</strong> plan and above.
            </p>
            {uid && (
              <Link href={`/u/${uid}/dashboard/settings?tab=billing`} onClick={() => onOpenChange(false)}>
                <Button size="sm">Upgrade to Starter Plan</Button>
              </Link>
            )}
          </div>
        ) : (
          <Tabs value={tab} onValueChange={(v) => v && setTab(v as "export" | "import")} className="space-y-4">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="export" className="gap-1.5">
                <Download className="h-3.5 w-3.5" /> Export Page HTML
              </TabsTrigger>
              <TabsTrigger value="import" className="gap-1.5">
                <Upload className="h-3.5 w-3.5" /> Import HTML / Custom Page
              </TabsTrigger>
            </TabsList>

            <TabsContent value="export" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/30 px-3.5 py-2.5 text-xs">
                <div>
                  <span className="font-semibold">Active Page:</span>{" "}
                  <span>{activePageTitle}</span>{" "}
                  <span className="text-muted-foreground">
                    ({activePageId === "HOME" ? `/site/${site.slug}` : `/site/${site.slug}/${activeCustomPage?.slug}`})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" size="xs" variant="outline" onClick={() => void handleCopyExport()}>
                    {copied ? <Check className="mr-1 h-3.5 w-3.5 text-emerald-500" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
                    {copied ? "Copied" : "Copy HTML"}
                  </Button>
                  <Button type="button" size="xs" onClick={handleDownloadExport}>
                    <Download className="mr-1 h-3.5 w-3.5" /> Download .html
                  </Button>
                </div>
              </div>

              <HtmlCodeEditor value={exportedHtml} readOnly height="340px" />
              <p className="text-[11px] text-muted-foreground">
                This standalone HTML5 export includes your business theme colors, navigation links, sections, and content.
              </p>
            </TabsContent>

            <TabsContent value="import">
              <form onSubmit={(e) => void handleImportSubmit(e)} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Import Destination</Label>
                    <select
                      value={importTarget}
                      onChange={(e) =>
                        setImportTarget(
                          e.target.value as
                            | "create_custom_html_page"
                            | "update_custom_html_page"
                            | "import_into_blocks"
                        )
                      }
                      className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs"
                    >
                      <option value="create_custom_html_page">Create New Custom HTML Page</option>
                      {activeCustomPage && (
                        <option value="update_custom_html_page">
                          Replace Active Page ({activePageTitle}) with Custom HTML
                        </option>
                      )}
                      <option value="import_into_blocks">
                        Import into Current Canvas ({activePageTitle}) as HTML Block
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Upload .html File (optional)</Label>
                    <Input
                      type="file"
                      accept=".html,.htm,text/html"
                      onChange={handleHtmlFileUpload}
                      className="h-9 cursor-pointer text-xs"
                    />
                  </div>
                </div>

                {importTarget === "create_custom_html_page" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs">New Page Title *</Label>
                      <Input
                        required
                        placeholder="e.g. Admissions Landing Page"
                        value={importTitle}
                        onChange={(e) => {
                          const val = e.target.value;
                          setImportTitle(val);
                          setImportSlug(
                            val
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, "-")
                              .replace(/^-|-$/g, "")
                          );
                        }}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">URL Slug *</Label>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <span className="shrink-0">/site/{site.slug}/</span>
                        <Input
                          required
                          value={importSlug}
                          onChange={(e) => setImportSlug(e.target.value.toLowerCase())}
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="flex items-center gap-1.5 text-xs">
                      <Code2 className="h-3.5 w-3.5 text-primary" /> Custom HTML Code
                    </Label>
                    <span className="text-[10px] text-muted-foreground">
                      Scripts &amp; unsafe attributes are automatically stripped on save.
                    </span>
                  </div>
                  <HtmlCodeEditor
                    value={importHtml}
                    onChange={setImportHtml}
                    height="270px"
                    placeholder={"<section style='padding: 40px; text-align: center;'>\n  <h1>Welcome to our Custom Page</h1>\n  <p>Edit or paste full HTML + CSS styles here.</p>\n</section>"}
                  />
                </div>

                {importTarget === "create_custom_html_page" && (
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={linkNavbar}
                      onChange={(e) => setLinkNavbar(e.target.checked)}
                    />
                    Add this page link to the top website navbar
                  </label>
                )}

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    Import HTML
                  </Button>
                </div>
              </form>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
