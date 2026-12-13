"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Menu,
  Moon,
  Phone,
  Repeat,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
} from "lucide-react";
import { getIndustryConfig, getServiceDisplayImage } from "@/lib/constants/industries";
import { formatMoney } from "@/lib/money";
import { PublicContactForm } from "@/components/site/public-contact-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { WhatsAppIcon, type StorefrontData } from "@/components/site/storefront-renderer";

export interface PublicServiceDetailData {
  id: string;
  name: string;
  description?: string;
  priceMinor: number;
  pricingType: "ONE_TIME" | "SUBSCRIPTION" | "FREE";
  billingInterval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
  durationMinutes: number;
  category: string;
  image?: string;
  level?: string;
  instructorName?: string;
  highlights: string[];
  curriculum: Array<{ title: string; duration?: string; description?: string }>;
  pricingTiers: Array<{
    name: string;
    priceMinor: number;
    billingType: "ONE_TIME" | "SUBSCRIPTION";
    interval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
    badge?: string;
    features: string[];
  }>;
  taxRateBps: number;
  assignedStaff: Array<{
    id: string;
    name: string;
    roleTitle: string;
    avatar?: string;
    bio?: string;
  }>;
}

const INTERVAL_LABEL: Record<string, string> = {
  MONTHLY: "/ month",
  QUARTERLY: "/ quarter",
  YEARLY: "/ year",
};

export function ServiceDetailView({
  site,
  service,
}: {
  site: StorefrontData;
  service: PublicServiceDetailData;
}) {
  const [themeMode, setThemeMode] = useState<"light" | "dark">(site.theme.mode ?? "light");
  const isDark = themeMode === "dark";
  const accent = site.theme.primaryColor || "#2563eb";
  const industryCfg = getIndustryConfig(site.industry);
  const coverImg = getServiceDisplayImage(site.industry, service.image);
  const showModeToggle = site.sections.navbar?.showThemeToggle !== false;
  const whatsappText =
    site.sections.whatsappPrefillText?.trim() ||
    `Hi ${site.branding.businessName}, I'm interested in "${service.name}".`;
  const whatsappRaw =
    site.branding.whatsappNumber?.trim() || site.branding.phone?.trim() || "";
  const whatsappNumeric = whatsappRaw.replace(/[^0-9]/g, "");
  const whatsappHref = whatsappNumeric
    ? `https://wa.me/${whatsappNumeric}?text=${encodeURIComponent(whatsappText)}`
    : null;
  const phoneDigits = site.branding.phone?.replace(/[^0-9+]/g, "") || "";
  const phoneTelHref = phoneDigits ? `tel:${phoneDigits}` : null;

  // Build available plan options (either custom pricingTiers or synthesized primary plan)
  const planOptions =
    service.pricingTiers.length > 0
      ? service.pricingTiers
      : [
          {
            name:
              service.pricingType === "SUBSCRIPTION"
                ? `${service.billingInterval ?? "Monthly"} Membership`
                : service.pricingType === "FREE"
                  ? "Free Intro Session"
                  : "Standard Access",
            priceMinor: service.priceMinor,
            billingType:
              service.pricingType === "SUBSCRIPTION"
                ? ("SUBSCRIPTION" as const)
                : ("ONE_TIME" as const),
            interval: service.billingInterval,
            badge: service.pricingType === "SUBSCRIPTION" ? "Recurring" : "One-time",
            features:
              service.highlights.length > 0
                ? service.highlights.slice(0, 4)
                : [
                    `${service.durationMinutes} min guided session`,
                    "Direct booking confirmation",
                    "GST compliant digital invoice",
                  ],
          },
        ];

  const [selectedTierIdx, setSelectedTierIdx] = useState(0);
  const activeTier = planOptions[selectedTierIdx] ?? planOptions[0];
  const priceDisplay =
    activeTier.priceMinor === 0
      ? "Free"
      : `${formatMoney(activeTier.priceMinor, site.currency)}${
          activeTier.billingType === "SUBSCRIPTION"
            ? ` ${INTERVAL_LABEL[activeTier.interval ?? "MONTHLY"] ?? "/ mo"}`
            : ""
        }`;

  const defaultHighlights =
    service.highlights.length > 0
      ? service.highlights
      : [
          `Tailored ${industryCfg.terminology.serviceLabel.toLowerCase()} guided by experienced ${industryCfg.terminology.staffPlural.toLowerCase()}.`,
          "Transparent pricing with downloadable GST invoice.",
          "Instant WhatsApp / Email scheduling confirmation.",
          "Dedicated follow-up tracking in our client workspace.",
        ];

  return (
    <div className={`${isDark ? "dark bg-slate-950 text-slate-50" : "bg-slate-50 text-slate-950"} min-h-screen`}>
      {/* Responsive Navbar */}
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/site/${site.slug}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/70 px-3 text-xs font-medium hover:bg-muted"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back to {site.branding.businessName}</span>
              <span className="sm:hidden">Back</span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {showModeToggle && (
              <button
                type="button"
                onClick={() => setThemeMode((m) => (m === "dark" ? "light" : "dark"))}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/70 bg-background/80 hover:bg-muted"
                aria-label="Toggle light or dark mode"
              >
                {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>
            )}
            <div className="sm:hidden">
              <Sheet>
                <SheetTrigger
                  render={
                    <Button type="button" variant="outline" size="icon-sm" aria-label="Menu">
                      <Menu className="h-4 w-4" />
                    </Button>
                  }
                />
                <SheetContent side="right" className="w-64">
                  <SheetHeader className="border-b border-border/60 pb-3">
                    <SheetTitle>{site.branding.businessName}</SheetTitle>
                  </SheetHeader>
                  <div className="flex flex-col gap-2 p-4">
                    <Link
                      href={`/site/${site.slug}`}
                      className="rounded-xl px-3 py-2 text-sm font-medium hover:bg-muted"
                    >
                      Home Storefront
                    </Link>
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </header>

      {/* Main Udemy-Style 2-Column Layout */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="grid gap-8 lg:grid-cols-[1fr_390px] lg:items-start">
          {/* Left Column: Course / Service Overview, Highlights, Curriculum, Staff */}
          <div className="space-y-8">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge style={{ backgroundColor: `${accent}20`, color: accent }}>
                  {service.category}
                </Badge>
                {service.level && <Badge variant="outline">{service.level}</Badge>}
                {service.pricingType === "SUBSCRIPTION" && (
                  <Badge className="bg-blue-600 text-white">
                    <Repeat className="mr-1 h-3 w-3" /> Subscription Available
                  </Badge>
                )}
              </div>

              <h1 className="text-3xl font-black tracking-tight sm:text-4xl leading-tight">
                {service.name}
              </h1>

              {service.description && (
                <p className="text-base leading-7 text-muted-foreground">{service.description}</p>
              )}

              <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4" style={{ color: accent }} />
                  {service.durationMinutes} min per session
                </span>
                {service.instructorName && (
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="h-4 w-4" style={{ color: accent }} />
                    Led by <strong className="text-foreground">{service.instructorName}</strong>
                  </span>
                )}
                {service.curriculum.length > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-4 w-4" style={{ color: accent }} />
                    {service.curriculum.length} modules included
                  </span>
                )}
              </div>
            </div>

            {/* Cover Preview Banner */}
            <div className="relative aspect-[16/9] overflow-hidden rounded-3xl border border-border/70 shadow-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={coverImg} alt={service.name} className="h-full w-full object-cover" />
            </div>

            {/* Highlights ("What you get") */}
            <Card className="rounded-2xl border-border/70">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Sparkles className="h-4 w-4" style={{ color: accent }} />
                  What&apos;s Included
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                {defaultHighlights.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <span className="text-muted-foreground">{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Curriculum / Syllabus Modules */}
            {service.curriculum.length > 0 && (
              <Card className="rounded-2xl border-border/70">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Layers className="h-4 w-4" style={{ color: accent }} />
                    Program Syllabus & Structure
                  </CardTitle>
                  <CardDescription>
                    Step-by-step breakdown of what you cover in this program
                  </CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-border/60">
                  {service.curriculum.map((mod, idx) => (
                    <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold">
                          {idx + 1}. {mod.title}
                        </p>
                        {mod.duration && (
                          <Badge variant="secondary" className="text-[11px]">
                            {mod.duration}
                          </Badge>
                        )}
                      </div>
                      {mod.description && (
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          {mod.description}
                        </p>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Assigned Specialists / Instructors */}
            {service.assignedStaff.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-bold tracking-tight">
                  Your {industryCfg.terminology.staffPlural}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {service.assignedStaff.map((st) => (
                    <Card key={st.id} className="rounded-2xl border-border/70">
                      <CardContent className="flex items-start gap-3 p-4">
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
                          style={{ backgroundColor: accent }}
                        >
                          {st.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm">{st.name}</p>
                          <p className="text-xs text-muted-foreground">{st.roleTitle}</p>
                          {st.bio && (
                            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{st.bio}</p>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Sticky Column: Plan Switcher (One-Time / Subscription) + Enroll Form */}
          <div className="lg:sticky lg:top-20 space-y-5">
            <Card className="overflow-hidden rounded-3xl border-border/80 p-0 shadow-xl">
              <CardHeader
                className="p-6 text-white"
                style={{ backgroundColor: accent }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-white/85">
                      {activeTier.billingType === "SUBSCRIPTION" ? "Recurring Plan" : "One-Time Access"}
                    </p>
                    <p className="mt-1 text-3xl font-black tracking-tight text-white">{priceDisplay}</p>
                  </div>
                  {activeTier.badge && (
                    <Badge className="border-white/25 bg-white/20 text-white backdrop-blur-xs">
                      {activeTier.badge}
                    </Badge>
                  )}
                </div>
                <p className="pt-1 text-[11px] text-white/85">
                  Includes {(service.taxRateBps / 100).toFixed(0)}% applicable GST invoice
                </p>
              </CardHeader>

              <CardContent className="space-y-4 p-6">
                {planOptions.length > 1 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold">Choose Plan Option</p>
                    <div className="grid gap-2">
                      {planOptions.map((tier, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedTierIdx(idx)}
                          className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs transition ${
                            selectedTierIdx === idx
                              ? "border-primary bg-primary/5 ring-1 ring-primary"
                              : "border-border/70 hover:bg-muted/50"
                          }`}
                        >
                          <div>
                            <p className="font-bold">{tier.name}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {tier.billingType === "SUBSCRIPTION"
                                ? `Billed ${tier.interval?.toLowerCase() ?? "monthly"}`
                                : "Single payment"}
                            </p>
                          </div>
                          <span className="font-bold">
                            {tier.priceMinor === 0
                              ? "Free"
                              : `${formatMoney(tier.priceMinor, site.currency)}${
                                  tier.billingType === "SUBSCRIPTION"
                                    ? INTERVAL_LABEL[tier.interval ?? "MONTHLY"] ?? ""
                                    : ""
                                }`}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeTier.features.length > 0 && (
                  <ul className="space-y-1.5 border-y border-border/60 py-3 text-xs text-muted-foreground">
                    {activeTier.features.map((feat, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                    Book / Enroll in {service.name}
                  </p>
                  <PublicContactForm
                    slug={site.slug}
                    accentColor={accent}
                    defaultMessage={`Interested in "${service.name}" (${activeTier.name} - ${priceDisplay})`}
                  />
                </div>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground pt-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  Direct workspace inquiry · Powered by Startify
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
      {/* Floating Left-Side Stacked WhatsApp & Phone Dialer Dock */}
      {(whatsappHref || phoneTelHref) && (
        <div className="fixed bottom-6 left-6 z-40 flex flex-col items-center gap-3.5 print:hidden">
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              aria-label="Chat on WhatsApp"
              title="Chat on WhatsApp"
              className="flex h-13 w-13 items-center justify-center rounded-full bg-[#25D366] p-3 text-white shadow-xl ring-2 ring-white/25 transition hover:scale-105 hover:opacity-95 sm:h-14 sm:w-14"
            >
              <WhatsAppIcon className="h-6 w-6 sm:h-7 sm:w-7" />
            </a>
          )}
          {phoneTelHref && (
            <a
              href={phoneTelHref}
              aria-label="Call Business"
              title={`Call ${site.branding.phone}`}
              style={{ backgroundColor: accent }}
              className="flex h-13 w-13 items-center justify-center rounded-full p-3 text-white shadow-xl ring-2 ring-white/25 transition hover:scale-105 hover:opacity-95 sm:h-14 sm:w-14"
            >
              <Phone className="h-6 w-6 sm:h-7 sm:w-7" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
