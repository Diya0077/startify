"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, Sparkles } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";
import { cn } from "@/lib/utils";
import { PLAN_IDS, PLANS, type BillingInterval } from "@/lib/constants/plans";
import { formatMoney } from "@/lib/money";

export function LandingPricing() {
    const [interval, setInterval] = useState<BillingInterval>("MONTHLY");

    return (
        <section id="pricing" className="mx-auto max-w-7xl scroll-mt-36 px-4 py-20 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center space-y-3">
                <div className="inline-flex items-center rounded-full border border-primary/25 bg-white/80 px-3.5 py-1 text-xs font-semibold shadow-xs backdrop-blur dark:border-white/15 dark:bg-slate-900/80">
                    <AnimatedShinyText className="inline-flex items-center text-primary font-bold">
                        Simple pricing
                    </AnimatedShinyText>
                </div>
                <h2 className="text-3xl font-extrabold tracking-tight text-balance text-foreground md:text-4xl">
                    One platform, transparent price.
                </h2>
                <p className="text-base leading-7 text-muted-foreground md:text-lg">
                    No hidden fees, no locked modules. Pick the plan that fits where your business is today and upgrade any time.
                </p>
            </div>

            {/* Billing Interval Toggle */}
            <div className="mt-8 flex items-center justify-center">
                <div className="inline-flex items-center rounded-full border border-border/70 bg-white/80 p-1 shadow-xs backdrop-blur dark:border-white/10 dark:bg-slate-900/80">
                    <button
                        type="button"
                        onClick={() => setInterval("MONTHLY")}
                        className={cn(
                            "rounded-full px-4 py-1.5 text-sm font-semibold transition-all",
                            interval === "MONTHLY"
                                ? "bg-primary text-primary-foreground shadow-xs"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        Monthly
                    </button>
                    <button
                        type="button"
                        onClick={() => setInterval("YEARLY")}
                        className={cn(
                            "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition-all",
                            interval === "YEARLY"
                                ? "bg-primary text-primary-foreground shadow-xs"
                                : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        Yearly
                        <span
                            className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                                interval === "YEARLY"
                                    ? "bg-white/20 text-white"
                                    : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            )}
                        >
                            2 months free
                        </span>
                    </button>
                </div>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {PLAN_IDS.map((pid) => {
                    const plan = PLANS[pid];
                    const isPopular = Boolean(plan.popular);
                    const priceMinor = interval === "YEARLY" ? plan.yearlyPriceMinor : plan.monthlyPriceMinor;
                    const priceText =
                        priceMinor === null
                            ? "Custom"
                            : priceMinor === 0
                              ? "Free"
                              : formatMoney(priceMinor, "INR");

                    const ctaHref =
                        plan.id === "ENTERPRISE"
                            ? "/contact"
                            : plan.id === "FREE"
                              ? "/sign-up"
                              : `/sign-up?plan=${plan.id.toLowerCase()}`;

                    const ctaLabel =
                        plan.id === "ENTERPRISE"
                            ? "Contact sales"
                            : plan.id === "FREE"
                              ? "Get started free"
                              : `Start ${plan.name}`;

                    return (
                        <Card
                            key={plan.id}
                            className={cn(
                                "group relative flex flex-col overflow-hidden transition-all duration-300",
                                isPopular
                                    ? "border-2 border-primary/60 bg-gradient-to-br from-blue-600 via-sky-500 to-cyan-500 text-white shadow-[0_20px_60px_-15px_rgba(59,130,246,0.55)] hover:-translate-y-2 hover:shadow-[0_30px_70px_-15px_rgba(59,130,246,0.65)] dark:border-sky-400/60"
                                    : "border border-border/70 bg-gradient-to-br from-white/90 via-background to-blue-50/20 shadow-md backdrop-blur-md hover:-translate-y-2 hover:border-primary/40 hover:shadow-[0_24px_60px_-20px_rgba(59,130,246,0.22)] dark:border-white/10 dark:from-slate-900/90 dark:via-slate-950/90 dark:to-slate-900/80 dark:hover:border-sky-500/40"
                            )}
                        >
                            {isPopular ? (
                                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.16),transparent_50%)]" />
                            ) : (
                                <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100 bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,0.09),transparent_55%)]" />
                            )}

                            <CardHeader className="relative space-y-3 p-6">
                                <div className="flex items-center justify-between gap-2">
                                    <CardTitle className={cn("text-lg font-bold", isPopular ? "text-white" : "text-foreground")}>
                                        {plan.name}
                                    </CardTitle>
                                    {isPopular ? (
                                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white backdrop-blur-sm ring-1 ring-white/30">
                                            <Sparkles className="h-3 w-3" />
                                            Popular
                                        </span>
                                    ) : null}
                                </div>
                                <CardDescription className={cn("min-h-[40px] text-xs leading-5", isPopular ? "text-blue-100" : "text-muted-foreground")}>
                                    {plan.tagline}
                                </CardDescription>
                                <div className="flex items-baseline gap-1 pt-1">
                                    <span className={cn("text-3xl font-black tracking-tight", isPopular ? "text-white" : "text-foreground")}>
                                        {priceText}
                                    </span>
                                    {priceMinor !== null && priceMinor > 0 ? (
                                        <span className={cn("text-xs font-medium", isPopular ? "text-blue-100" : "text-muted-foreground")}>
                                            /{interval === "YEARLY" ? "yr" : "mo"}
                                        </span>
                                    ) : null}
                                </div>
                            </CardHeader>

                            <CardContent className="relative flex flex-1 flex-col gap-5 px-6 pb-6">
                                <ul className={cn("space-y-2.5 text-xs leading-5", isPopular ? "text-blue-50" : "text-muted-foreground")}>
                                    {plan.features.map((f) => (
                                        <li key={f} className="flex items-start gap-2.5">
                                            <span
                                                className={cn(
                                                    "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full",
                                                    isPopular
                                                        ? "bg-white/20 text-white ring-1 ring-white/30"
                                                        : "bg-primary/10 text-primary dark:bg-sky-500/15 dark:text-sky-400"
                                                )}
                                            >
                                                <Check className="h-2.5 w-2.5" />
                                            </span>
                                            <span>{f}</span>
                                        </li>
                                    ))}
                                </ul>

                                <div className="mt-auto pt-2">
                                    <Link
                                        href={ctaHref}
                                        className={cn(
                                            buttonVariants({ variant: isPopular ? "default" : "outline", size: "default" }),
                                            "w-full rounded-full transition-all duration-200 hover:scale-[1.01]",
                                            isPopular
                                                ? "bg-white font-bold text-blue-600 shadow-lg hover:bg-blue-50"
                                                : ""
                                        )}
                                    >
                                        {ctaLabel}
                                        {isPopular ? <ArrowRight className="ml-1.5 h-3.5 w-3.5" /> : null}
                                    </Link>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {/* Value-prop strip below cards */}
            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-muted-foreground">
                {["No credit card for free plan", "Cancel any time", "Indian pricing (GST inclusive)", "Instant access after sign-up"].map((item) => (
                    <span key={item} className="flex items-center gap-2">
                        <BadgeCheck className="h-4 w-4 text-primary shrink-0 dark:text-sky-400" />
                        {item}
                    </span>
                ))}
            </div>
        </section>
    );
}
