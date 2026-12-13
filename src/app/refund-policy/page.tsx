import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";

import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
    title: "Refund Policy",
    description: "Learn about Startify subscription refund policies and eligibility terms.",
};

export default function RefundPolicyPage() {
    return (
        <div className="relative min-h-screen bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.12),transparent_34%),linear-gradient(to_bottom,rgba(248,250,252,0.98),rgba(241,245,249,0.88))] dark:bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.16),transparent_34%),linear-gradient(to_bottom,rgba(2,6,23,0.98),rgba(15,23,42,0.96))] pt-28 sm:pt-32">
            <LandingNavbar />

            <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
                <Link
                    href="/"
                    className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "mb-8 inline-flex rounded-full border-border/70 shadow-2xs"
                    )}
                >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back to Home
                </Link>

                <div className="space-y-4">
                    <Badge variant="outline" className="border-primary/20 bg-primary/5 px-3.5 py-1.5 text-xs font-semibold text-primary dark:border-white/10 dark:bg-slate-900/80 dark:text-sky-400">
                        <RefreshCw className="mr-2 h-3.5 w-3.5" />
                        Billing & Refunds
                    </Badge>
                    <h1 className="text-4xl font-black tracking-tight text-foreground sm:text-5xl">
                        Refund Policy
                    </h1>
                    <p className="text-sm text-muted-foreground">Last updated: July 2026</p>
                </div>

                <Card className="mt-8 border-border/60 bg-background/80 shadow-xl backdrop-blur-xl dark:border-white/10">
                    <CardContent className="prose prose-slate dark:prose-invert max-w-none p-6 sm:p-10 space-y-6 leading-7 text-muted-foreground">
                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">1. Free Tier & Trials</h2>
                            <p>
                                Startify offers a free tier allowing users to evaluate core platform features risk-free. No credit card is required to get started with the free plan.
                            </p>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">2. Paid Subscription Refunds</h2>
                            <p>
                                If you upgrade to a paid Startify subscription plan and find that the platform does not meet your business requirements, you are eligible for a <strong>14-day full money-back guarantee</strong> on your initial purchase.
                            </p>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">3. Requesting a Refund</h2>
                            <p>
                                To request a refund, contact our billing team through the contact form within 14 days of your purchase with your workspace ID and payment transaction receipt. Approved refunds will be processed back to your original payment method within 5–7 business days.
                            </p>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">4. Cancellation Policy</h2>
                            <p>
                                You can cancel your subscription at any time via your account settings. Upon cancellation, your workspace will remain active until the end of your paid billing cycle without any further charges.
                            </p>
                        </section>
                    </CardContent>
                </Card>
            </main>

            <LandingFooter />
        </div>
    );
}
