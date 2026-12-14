"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Lottie } from "lottie-react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Crown,
  Globe,
  Loader2,
  Sparkles,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { INDUSTRIES, INDUSTRY_IDS, type IndustryId } from "@/lib/constants/industries";
import { PLANS, type PlanId } from "@/lib/constants/plans";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export default function OnboardingPage() {
  const router = useRouter();
  const [checkingPlan, setCheckingPlan] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [blockedUpgrade, setBlockedUpgrade] = useState<{ planId: PlanId; max: number } | null>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [industry, setIndustry] = useState<IndustryId>("SALON");
  const [name, setName] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [currency, setCurrency] = useState("INR");
  const [loading, setLoading] = useState(false);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [nameAvailable, setNameAvailable] = useState<boolean | null>(null);
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{
      user: { id: string; email: string; systemRole?: string; isPlatformAdmin?: boolean };
      planId: PlanId | null;
      workspaces: Array<{ role: string }>;
    }>("/api/auth/me")
      .then((res) => {
        if (!active) return;
        if (res.user.isPlatformAdmin || res.user.systemRole === "SUPER_ADMIN") {
          router.replace("/admin");
          return;
        }
        if (res.user.systemRole === "LEARNER") {
          router.replace("/learn");
          return;
        }
        setUserId(res.user.id);
        setEmail((prev) => prev || res.user.email);
        const ownedCount = res.workspaces.filter((w) => w.role === "OWNER").length;
        if (ownedCount > 0 && res.planId) {
          const max = PLANS[res.planId].entitlements.maxWorkspaces;
          if (max !== null && ownedCount >= max) {
            setBlockedUpgrade({ planId: res.planId, max });
          }
        }
      })
      .catch(() => null)
      .finally(() => {
        if (active) setCheckingPlan(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const previewSlug = useMemo(() => {
    const src = customSlug.trim() || name.trim() || "your-business";
    return (
      src
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 48) || "your-business"
    );
  }, [customSlug, name]);

  useEffect(() => {
    const trimmedName = name.trim();
    const effectiveSlug = previewSlug === "your-business" ? "" : previewSlug;
    if (trimmedName.length < 2 && effectiveSlug.length < 2) {
      setNameAvailable(null);
      setSlugAvailable(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setCheckingAvailability(true);
      try {
        const res = await apiFetch<{ nameAvailable: boolean; slugAvailable: boolean }>(
          `/api/workspaces/check-availability?name=${encodeURIComponent(trimmedName)}&slug=${encodeURIComponent(effectiveSlug)}`
        );
        if (!cancelled) {
          setNameAvailable(trimmedName.length >= 2 ? res.nameAvailable : null);
          setSlugAvailable(effectiveSlug.length >= 2 ? res.slugAvailable : null);
        }
      } catch {
        if (!cancelled) {
          setNameAvailable(null);
          setSlugAvailable(null);
        }
      } finally {
        if (!cancelled) setCheckingAvailability(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [name, previewSlug]);

  async function handleCreateWorkspace(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch("/api/workspaces", {
        method: "POST",
        body: JSON.stringify({
          name,
          slug: customSlug.trim() || undefined,
          industry,
          description: description || undefined,
          email: email || undefined,
          phone: phone || undefined,
          address: address || undefined,
          timezone,
          currency,
        }),
      });
      toast.success("Workspace ready! Welcome to Startify.");
      router.push(userId ? `/u/${userId}/dashboard` : "/dashboard");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to create workspace");
    } finally {
      setLoading(false);
    }
  }

  if (checkingPlan) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Preparing workspace setup...
      </div>
    );
  }

  if (blockedUpgrade && userId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.14),transparent_40%)] px-4">
        <Card className="w-full max-w-lg border-border/70 bg-background/95 shadow-2xl">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-primary">
              <Crown className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl font-bold">Workspace limit reached</CardTitle>
            <CardDescription>
              Your <strong>{PLANS[blockedUpgrade.planId].name}</strong> plan includes up to{" "}
              {blockedUpgrade.max} workspace(s). Upgrade to Growth (3 workspaces) or Scale (10 workspaces) to launch additional branches.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href={`/u/${userId}/dashboard/settings`}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 text-sm font-semibold text-white"
            >
              Upgrade Plan
            </Link>
            <Link
              href={`/u/${userId}/dashboard`}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-border px-5 text-sm font-medium"
            >
              Back to Dashboard
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.14),transparent_40%)] px-4 py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Workspace Setup · Step {step} of 2
            </div>
            <h1 className="text-3xl font-black tracking-tight">Configure your Business OS</h1>
            <p className="text-sm text-muted-foreground">
              Startify pre-configures your industry workflows, starter services, and public microsite.
            </p>
          </div>
          {userId && (
            <Link
              href={`/u/${userId}/dashboard`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Dashboard
            </Link>
          )}
        </div>

        {step === 1 ? (
          <Card className="border-border/70 bg-background/90 shadow-xl backdrop-blur">
            <CardHeader>
              <CardTitle>1. Select your industry</CardTitle>
              <CardDescription>
                Pick your category to unlock industry terminology, starter services, and templates.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {INDUSTRY_IDS.map((id) => {
                  const cfg = INDUSTRIES[id];
                  const selected = industry === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setIndustry(id)}
                      className={cn(
                        "group flex flex-col overflow-hidden rounded-2xl border text-left transition-all",
                        selected
                          ? "border-primary bg-primary/10 ring-2 ring-primary/30 shadow-md"
                          : "border-border/70 hover:border-primary/40 hover:bg-muted/30"
                      )}
                    >
                      <div className="relative h-28 w-full overflow-hidden">
                        <Image
                          src={cfg.imageUrl}
                          alt={cfg.name}
                          fill
                          sizes="(max-width: 768px) 100vw, 33vw"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                        {cfg.isPrimaryDemo && (
                          <span className="absolute left-2.5 top-2.5 rounded-full bg-blue-600 px-2.5 py-0.5 text-[10px] font-semibold text-white shadow">
                            Featured Demo
                          </span>
                        )}
                        {selected && (
                          <span className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white shadow">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                      <div className="space-y-1 p-3.5">
                        <p className="text-sm font-bold">{cfg.name}</p>
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {cfg.shortDescription}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end">
                <Button
                  size="lg"
                  className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white"
                  onClick={() => setStep(2)}
                >
                  Continue with {INDUSTRIES[industry].name}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border/70 bg-background/90 shadow-xl backdrop-blur">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                2. Business Details ({INDUSTRIES[industry].name})
              </CardTitle>
              <CardDescription>
                Customize your public microsite URL and workspace preferences.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid items-stretch gap-6 lg:grid-cols-12">
                <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-border/60 bg-gradient-to-br from-blue-500/10 via-cyan-500/5 to-transparent p-6 text-center lg:col-span-5">
                  <Lottie
                    src="/animations/present.json"
                    autoplay
                    loop
                    className="h-52 w-full max-w-[240px] sm:h-64"
                  />
                  <p className="mt-3 text-sm font-semibold">Your workspace is almost ready</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    We will pre-configure your {INDUSTRIES[industry].name} site, CRM, and bookings.
                  </p>
                </div>

                <form onSubmit={handleCreateWorkspace} className="space-y-5 lg:col-span-7">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="biz-name">
                        Business name <span className="text-red-500">*</span>
                      </Label>
                      <Input
                        id="biz-name"
                        required
                        minLength={2}
                        placeholder="e.g., Aura Luxe Salon"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                      {name.trim().length >= 2 && (
                        <p
                          className={`text-[11px] ${
                            checkingAvailability
                              ? "text-muted-foreground"
                              : nameAvailable === false
                                ? "font-medium text-destructive"
                                : nameAvailable === true
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-muted-foreground"
                          }`}
                        >
                          {checkingAvailability
                            ? "Checking availability..."
                            : nameAvailable === false
                              ? "Business name is already taken."
                              : nameAvailable === true
                                ? "Business name is available."
                                : null}
                        </p>
                      )}
                    </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="biz-slug">Public Site Slug (Optional)</Label>
                    <Input
                      id="biz-slug"
                      placeholder={previewSlug}
                      value={customSlug}
                      onChange={(e) => setCustomSlug(e.target.value.toLowerCase())}
                    />
                    <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Globe className="h-3 w-3 text-primary" /> Preview URL: <code>/site/{previewSlug}</code>
                    </p>
                    {previewSlug.length >= 2 && previewSlug !== "your-business" && (
                      <p
                        className={`text-[11px] ${
                          checkingAvailability
                            ? "text-muted-foreground"
                            : slugAvailable === false
                              ? "font-medium text-destructive"
                              : slugAvailable === true
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-muted-foreground"
                        }`}
                      >
                        {checkingAvailability
                          ? "Checking slug..."
                          : slugAvailable === false
                            ? "This slug is already taken."
                            : slugAvailable === true
                              ? "Slug is available."
                              : null}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="biz-email">Business email</Label>
                    <Input
                      id="biz-email"
                      type="email"
                      placeholder="hello@aurasalon.in"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="biz-phone">Phone / WhatsApp</Label>
                    <Input
                      id="biz-phone"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="biz-address">Address / City</Label>
                    <Input
                      id="biz-address"
                      placeholder="Indiranagar, Bengaluru"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label>Timezone</Label>
                    <Select value={timezone} onValueChange={(v) => v && setTimezone(v)}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST)</SelectItem>
                        <SelectItem value="UTC">UTC</SelectItem>
                        <SelectItem value="America/New_York">America/New_York (EST)</SelectItem>
                        <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Currency</Label>
                    <Select value={currency} onValueChange={(v) => v && setCurrency(v)}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="INR">INR (₹)</SelectItem>
                        <SelectItem value="USD">USD ($)</SelectItem>
                        <SelectItem value="EUR">EUR (€)</SelectItem>
                        <SelectItem value="GBP">GBP (£)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="biz-desc">Short description</Label>
                    <Textarea
                      id="biz-desc"
                      rows={3}
                      placeholder="Tell customers what makes your business special..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Button type="button" variant="outline" onClick={() => setStep(1)}>
                    Back
                  </Button>
                  <Button
                    type="submit"
                    size="lg"
                    className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white"
                    disabled={
                      loading ||
                      checkingAvailability ||
                      nameAvailable === false ||
                      slugAvailable === false
                    }
                  >
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Launch Workspace
                  </Button>
                </div>
              </form>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
