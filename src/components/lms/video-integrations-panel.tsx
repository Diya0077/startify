"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, Cloud, ExternalLink, KeyRound, Loader2, Unplug, Video } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface IntegrationItem {
  provider: "YOUTUBE" | "VIMEO" | "GOOGLE_DRIVE" | "DROPBOX" | "IMAGEKIT";
  status: "CONNECTED" | "DISCONNECTED" | "ERROR";
  accountLabel: string;
  publicConfig?: {
    urlEndpoint?: string;
    publicKey?: string;
  };
  lastVerifiedAt?: string;
  oauthConfigured: boolean;
}

const PROVIDER_META: Record<
  IntegrationItem["provider"],
  { title: string; subtitle: string; oauthSlug?: string }
> = {
  YOUTUBE: {
    title: "YouTube (OAuth 2.0)",
    subtitle: "Required only for importing private playlists; public & unlisted playlists work with API key.",
    oauthSlug: "youtube",
  },
  VIMEO: {
    title: "Vimeo (OAuth 2.0)",
    subtitle: "Inspect private/domain-restricted Vimeo videos and retrieve thumbnails from your Vimeo account.",
    oauthSlug: "vimeo",
  },
  GOOGLE_DRIVE: {
    title: "Google Drive (OAuth 2.0)",
    subtitle: "Validate file sharing permissions and retrieve Drive video metadata.",
    oauthSlug: "google_drive",
  },
  DROPBOX: {
    title: "Dropbox (OAuth 2.0)",
    subtitle: "Validate Dropbox shared video links and check link access restrictions.",
    oauthSlug: "dropbox",
  },
  IMAGEKIT: {
    title: "Creator ImageKit Account",
    subtitle: "Use your own ImageKit storage & CDN bandwidth (never billed to Startify's ImageKit quota).",
  },
};

export function VideoIntegrationsPanel() {
  const [items, setItems] = useState<IntegrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingIk, setSavingIk] = useState(false);

  const [ikEndpoint, setIkEndpoint] = useState("");
  const [ikPublicKey, setIkPublicKey] = useState("");
  const [ikPrivateKey, setIkPrivateKey] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ integrations: IntegrationItem[] }>("/api/lms/video-integrations");
      setItems(res.integrations);
      const ik = res.integrations.find((i) => i.provider === "IMAGEKIT");
      if (ik?.publicConfig?.urlEndpoint) setIkEndpoint(ik.publicConfig.urlEndpoint);
      if (ik?.publicConfig?.publicKey) setIkPublicKey(ik.publicConfig.publicKey);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load video integrations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleSaveImageKit(e: React.FormEvent) {
    e.preventDefault();
    setSavingIk(true);
    try {
      await apiFetch("/api/lms/video-integrations", {
        method: "POST",
        body: JSON.stringify({
          provider: "IMAGEKIT",
          urlEndpoint: ikEndpoint,
          publicKey: ikPublicKey,
          ...(ikPrivateKey.trim() ? { privateKey: ikPrivateKey.trim() } : {}),
        }),
      });
      setIkPrivateKey("");
      toast.success("Creator ImageKit account connected!");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save ImageKit config");
    } finally {
      setSavingIk(false);
    }
  }

  async function handleDisconnect(provider: IntegrationItem["provider"]) {
    try {
      await apiFetch("/api/lms/video-integrations", {
        method: "DELETE",
        body: JSON.stringify({ provider }),
      });
      toast.success(`${provider} disconnected`);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Disconnect failed");
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-xs text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading external video connections...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4 text-xs text-muted-foreground">
        <strong className="text-foreground">Zero Startify Video Hosting Cost:</strong> Startify stores only course structures and external video references. You remain responsible for your external provider account, storage, and bandwidth. Private keys &amp; OAuth tokens are encrypted server-side and never exposed to browsers.
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => {
          const meta = PROVIDER_META[item.provider];
          const isConnected = item.status === "CONNECTED";
          return (
            <Card key={item.provider} className="rounded-2xl border-border/70">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Video className="h-4 w-4 text-primary" />
                    {meta.title}
                  </CardTitle>
                  <Badge variant={isConnected ? "default" : "secondary"}>
                    {isConnected ? "Connected" : "Not Connected"}
                  </Badge>
                </div>
                <CardDescription className="text-xs">{meta.subtitle}</CardDescription>
              </CardHeader>

              <CardContent className="space-y-3">
                {item.provider === "IMAGEKIT" ? (
                  <form onSubmit={handleSaveImageKit} className="space-y-2.5">
                    <div className="space-y-1">
                      <Label className="text-xs">Creator ImageKit URL Endpoint</Label>
                      <Input
                        required
                        placeholder="https://ik.imagekit.io/your_id"
                        value={ikEndpoint}
                        onChange={(e) => setIkEndpoint(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Public Key</Label>
                        <Input
                          required
                          placeholder="public_..."
                          value={ikPublicKey}
                          onChange={(e) => setIkPublicKey(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">
                          Private Key {isConnected ? "(leave blank to keep)" : "*"}
                        </Label>
                        <Input
                          type="password"
                          required={!isConnected}
                          placeholder="private_..."
                          value={ikPrivateKey}
                          onChange={(e) => setIkPrivateKey(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button type="submit" size="sm" disabled={savingIk} className="rounded-xl">
                        {savingIk ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Save Creator ImageKit
                      </Button>
                      {isConnected && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleDisconnect("IMAGEKIT")}
                          className="rounded-xl"
                        >
                          <Unplug className="mr-1.5 h-3.5 w-3.5" /> Disconnect
                        </Button>
                      )}
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-muted-foreground">
                      {isConnected ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" /> {item.accountLabel}
                        </span>
                      ) : item.oauthConfigured ? (
                        "Ready to authorize via OAuth 2.0"
                      ) : (
                        "Server OAuth credentials not configured yet"
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {meta.oauthSlug && (
                        <a href={`/api/lms/video-integrations/oauth/${meta.oauthSlug}`}>
                          <Button type="button" size="sm" variant="outline" className="rounded-xl">
                            <Cloud className="mr-1.5 h-3.5 w-3.5" />
                            {isConnected ? "Reconnect" : "Connect OAuth"}
                            <ExternalLink className="ml-1 h-3 w-3" />
                          </Button>
                        </a>
                      )}
                      {isConnected && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDisconnect(item.provider)}
                          className="text-destructive"
                        >
                          Disconnect
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
