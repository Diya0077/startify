import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
    title: "Terms & Conditions",
    description: "Review the Terms and Conditions governing your use of Startify platform services.",
};

export default function TermsPage() {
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
                        <FileText className="mr-2 h-3.5 w-3.5" />
                        Terms of Service
                    </Badge>
                    <h1 className="text-4xl font-black tracking-tight text-foreground sm:text-5xl">
                        Terms & Conditions
                    </h1>
                    <p className="text-sm text-muted-foreground">Last updated: July 2026</p>
                </div>

                <Card className="mt-8 border-border/60 bg-background/80 shadow-xl backdrop-blur-xl dark:border-white/10">
                    <CardContent className="prose prose-slate dark:prose-invert max-w-none p-6 sm:p-10 space-y-6 leading-7 text-muted-foreground">
                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">1. Acceptance of Terms</h2>
                            <p>
                                By registering for or using <strong>Startify</strong>, you agree to comply with and be bound by these Terms and Conditions. If you are entering into this agreement on behalf of a company or legal entity, you confirm that you have the authority to bind such entity.
                            </p>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">2. Workspace Responsibilities</h2>
                            <p>
                                You are responsible for safeguarding your workspace login credentials, maintaining accurate billing details, and for all activities conducted within your Startify workspace account.
                            </p>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">3. Subscriptions & Billing</h2>
                            <p>
                                Subscriptions renew automatically on a monthly or annual basis unless cancelled prior to the renewal date. All pricing details are clearly shown in your workspace dashboard prior to checkout.
                            </p>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">4. LMS Course Marketplace & Revenue Share (80% / 20%)</h2>
                            <p>
                                Businesses publishing paid courses on Startify may collect student enrollments through Startify Checkout. For every paid course enrollment processed via Startify&apos;s payment checkout, the business owner earns <strong>80% of the gross course fee</strong>, and Startify retains a <strong>20% platform commission</strong> covering payment gateway processing, unified student hosting, certificates, and Startify Learn delivery.
                            </p>
                            <p>
                                In the event of a confirmed student refund or payment dispute, the refunded amount is reversed from creator earnings and the student&apos;s enrollment access is automatically revoked.
                            </p>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">5. Intellectual Property</h2>
                            <p>
                                You retain all rights and ownership over the content, branding, courses, and customer records uploaded to your workspace. Startify retains all proprietary rights, trademarks, and code powering the platform.
                            </p>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">6. Termination</h2>
                            <p>
                                You may terminate your subscription at any time via your account settings. Startify reserves the right to suspend accounts that violate platform policies or engage in abusive behavior.
                            </p>
                        </section>
                    </CardContent>
                </Card>
            </main>

            <LandingFooter />
        </div>
    );
}
