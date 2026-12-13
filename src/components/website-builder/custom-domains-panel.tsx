"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Globe,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  Star,
  Trash2,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface DnsRecordItem {
  type: "CNAME" | "A" | "TXT";
  name: string;
  value: string;
  verified: boolean;
}

interface CustomDomainItem {
  id: string;
  domain: string;
  isPrimary: boolean;
  status: "PENDING_VERIFICATION" | "VERIFIED" | "FAILED";
  dnsRecords: DnsRecordItem[];
  errorMessage?: string;
}

interface DomainsResponse {
  planId: string;
  maxCustomDomains: number | null;
  usedCustomDomains: number;
  domains: CustomDomainItem[];
}

export function CustomDomainsPanel({
  currentSlug,
  onSlugSaved,
}: {
  currentSlug?: string;
  onSlugSaved?: (nextSlug: string) => void;
}) {
  const params = useParams<{ uid?: string }>();
  const uid = params?.uid;
  const [data, setData] = useState<DomainsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [newDomain, setNewDomain] = useState("");
  const [slugInput, setSlugInput] = useState(currentSlug ?? "");
  const [savingSlug, setSavingSlug] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDomains = useCallback(async () => {
    try {
      const res = await apiFetch<DomainsResponse>("/api/website/domains");
      setData(res);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load domains");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadDomains();
    }, 0);
    return () => clearTimeout(t);
  }, [loadDomains]);

  async function handleSaveSlug(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = slugInput.trim().toLowerCase();
    if (!cleaned) return;
    setSavingSlug(true);
    try {
      await apiFetch("/api/website", {
        method: "PATCH",
        body: JSON.stringify({ slug: cleaned }),
      });
      onSlugSaved?.(cleaned);
      toast.success("Public website URL slug updated!");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not update slug");
    } finally {
      setSavingSlug(false);
    }
  }

  async function handleAddDomain(e: React.FormEvent) {
    e.preventDefault();
    if (!newDomain.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch("/api/website/domains", {
        method: "POST",
        body: JSON.stringify({ domain: newDomain.trim() }),
      });
      setNewDomain("");
      toast.success("Custom domain added! Configure the DNS records below to verify.");
      await loadDomains();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not connect domain");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDomainAction(domainId: string, action: "verify" | "set_primary") {
    setBusyId(domainId);
    try {
      await apiFetch(`/api/website/domains/${domainId}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      toast.success(action === "verify" ? "DNS verification checked" : "Primary domain updated");
      await loadDomains();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveDomain(domainId: string) {
    setBusyId(domainId);
    try {
      await apiFetch(`/api/website/domains/${domainId}`, { method: "DELETE" });
      toast.success("Custom domain removed");
      await loadDomains();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not remove domain");
    } finally {
      setBusyId(null);
    }
  }

  const atLimit =
    data !== null &&
    data.maxCustomDomains !== null &&
    data.usedCustomDomains >= data.maxCustomDomains;

  return (
    <div className="space-y-4">
      {typeof currentSlug === "string" && (
        <Card className="border-border/70 p-4">
          <form onSubmit={(e) => void handleSaveSlug(e)} className="space-y-2">
            <Label className="text-xs font-semibold">Default Startify Website URL</Label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex flex-1 items-center rounded-lg border border-border bg-muted/40 px-3 text-xs">
                <span className="text-muted-foreground">/site/</span>
                <Input
                  value={slugInput}
                  onChange={(e) => setSlugInput(e.target.value)}
                  className="h-8 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0"
                  placeholder="your-business-slug"
                />
              </div>
              <Button type="submit" size="sm" disabled={savingSlug}>
                {savingSlug && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                Update Slug
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="border-border/70 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-bold">
              <Globe className="h-4 w-4 text-primary" /> Custom Domains
            </h3>
            <p className="text-xs text-muted-foreground">
              Connect a domain you own (e.g. www.yourbusiness.com) with automatic SSL.
            </p>
          </div>
          {data && (
            <Badge variant={atLimit ? "destructive" : "secondary"}>
              {data.usedCustomDomains} / {data.maxCustomDomains ?? "∞"} used ({data.planId})
            </Badge>
          )}
        </div>

        <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-3 text-xs text-muted-foreground space-y-1">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <Info className="h-3.5 w-3.5 text-blue-500" /> How Custom Domains &amp; DNS Work
          </p>
          <p>
            1. Add your domain below, then add the generated <strong>CNAME</strong> (for <code>www</code>) or{" "}
            <strong>A</strong> record (for apex domains) plus the <code>_startify</code> <strong>TXT</strong>{" "}
            verification record in your registrar (GoDaddy, Cloudflare, Namecheap).
          </p>
          <p>
            2. Click <strong>Verify DNS</strong> to confirm propagation via live DNS lookup. Once verified, Startify
            routes requests matching your hostname directly to <code>/site/{currentSlug || "your-slug"}</code> and
            provisions SSL via Vercel when <code>VERCEL_API_TOKEN</code> is configured.
          </p>
        </div>

        <form onSubmit={(e) => void handleAddDomain(e)} className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder="www.example.com"
            disabled={submitting || atLimit}
          />
          <Button type="submit" disabled={submitting || atLimit}>
            {submitting ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}
            Connect Domain
          </Button>
        </form>

        {atLimit && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
            <span>
              Your {data?.planId} plan allows {data?.maxCustomDomains} custom domain. Upgrade to connect more.
            </span>
            {uid && (
              <Link href={`/u/${uid}/dashboard/settings?tab=billing`}>
                <Button size="sm" variant="outline">Upgrade Plan</Button>
              </Link>
            )}
          </div>
        )}

        {loading ? (
          <p className="text-xs text-muted-foreground">Loading connected domains...</p>
        ) : !data || data.domains.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            No custom domains connected yet. Add your domain above to get DNS instructions.
          </p>
        ) : (
          <div className="space-y-3">
            {data.domains.map((d) => (
              <div key={d.id} className="rounded-xl border border-border/70 bg-background p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{d.domain}</span>
                    {d.isPrimary && <Badge variant="secondary" className="text-[10px]">Primary</Badge>}
                    <Badge
                      variant={
                        d.status === "VERIFIED"
                          ? "default"
                          : d.status === "FAILED"
                            ? "destructive"
                            : "outline"
                      }
                      className="text-[10px]"
                    >
                      {d.status === "VERIFIED" && <CheckCircle2 className="mr-1 h-3 w-3" />}
                      {d.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === d.id}
                      onClick={() => void handleDomainAction(d.id, "verify")}
                    >
                      <RefreshCw className="mr-1 h-3 w-3" /> Verify DNS
                    </Button>
                    {!d.isPrimary && d.status === "VERIFIED" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busyId === d.id}
                        onClick={() => void handleDomainAction(d.id, "set_primary")}
                      >
                        <Star className="mr-1 h-3 w-3" /> Primary
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === d.id}
                      onClick={() => void handleRemoveDomain(d.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>

                {d.errorMessage && (
                  <p className="flex items-center gap-1.5 text-xs text-destructive">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {d.errorMessage}
                  </p>
                )}

                <div className="space-y-2.5 rounded-xl border border-border/60 bg-muted/30 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Required DNS Records
                  </p>
                  {d.dnsRecords.map((rec, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-lg border border-border/70 bg-background p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="font-mono text-[10px] font-bold">
                          {rec.type} Record
                        </Badge>
                        <Badge variant={rec.verified ? "default" : "secondary"} className="text-[10px]">
                          {rec.verified ? "Verified" : "Pending"}
                        </Badge>
                      </div>

                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="space-y-1">
                          <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                            Host / Name
                          </span>
                          <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/40 px-2.5 py-1.5">
                            <code className="truncate font-mono text-[11px] text-foreground">
                              {rec.name}
                            </code>
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              onClick={() => {
                                void navigator.clipboard.writeText(rec.name);
                                toast.success("Copied Host / Name");
                              }}
                              title="Copy Host / Name"
                              className="h-6 w-6 shrink-0"
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                            Value / Target
                          </span>
                          <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/40 px-2.5 py-1.5">
                            <code className="truncate font-mono text-[11px] text-foreground">
                              {rec.value}
                            </code>
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              onClick={() => {
                                void navigator.clipboard.writeText(rec.value);
                                toast.success("Copied Value / Target");
                              }}
                              title="Copy Value / Target"
                              className="h-6 w-6 shrink-0"
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
