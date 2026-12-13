import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingNavbar } from "@/components/landing/landing-navbar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
    title: "Privacy Policy",
    description: "Learn how Startify collects, uses, and protects your personal and business information.",
};

export default function PrivacyPolicyPage() {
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
                        <ShieldCheck className="mr-2 h-3.5 w-3.5" />
                        Legal & Compliance
                    </Badge>
                    <h1 className="text-4xl font-black tracking-tight text-foreground sm:text-5xl">
                        Privacy Policy
                    </h1>
                    <p className="text-sm text-muted-foreground">Last updated: July 2026</p>
                </div>

                <Card className="mt-8 border-border/60 bg-background/80 shadow-xl backdrop-blur-xl dark:border-white/10">
                    <CardContent className="prose prose-slate dark:prose-invert max-w-none p-6 sm:p-10 space-y-6 leading-7 text-muted-foreground">
                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">1. Introduction</h2>
                            <p>
                                At <strong>Startify</strong> (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;), protecting your privacy and business data is paramount. This Privacy Policy details how we collect, use, store, and safeguard your personal information when you access or use the Startify Operating System and related services.
                            </p>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">2. Information We Collect</h2>
                            <p>We collect information you directly provide when setting up an account or operating your business workspace:</p>
                            <ul className="list-disc pl-6 space-y-1">
                                <li><strong>Account Details:</strong> Name, email address, password, phone number, and business details.</li>
                                <li><strong>Customer Data:</strong> Client contact details, booking information, and invoice records processed within your workspace.</li>
                                <li><strong>Payment Information:</strong> Transaction metadata collected securely via PCI-compliant payment gateways.</li>
                                <li><strong>Usage Metrics:</strong> Log data, device type, IP address, and interaction statistics.</li>
                            </ul>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">3. How We Use Your Information</h2>
                            <p>Your information is utilized solely to provide and improve Startify primitives:</p>
                            <ul className="list-disc pl-6 space-y-1">
                                <li>Provisioning your workspace, booking channels, CRM pipelines, and invoicing tools.</li>
                                <li>Sending transaction confirmations, automated appointment reminders, and billing receipts.</li>
                                <li>Ensuring platform reliability, detecting unauthorized security breaches, and enforcing compliance.</li>
                                <li>Improving performance and developing new platform features based on aggregated analytics.</li>
                            </ul>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">4. Data Storage & Security</h2>
                            <p>
                                All data transmitted through Startify is encrypted using TLS 1.3 in transit and AES-256 at rest. Access controls and strict database isolation ensure that your business and customer records remain private and accessible only to authorized members of your team.
                            </p>
                        </section>

                        <section className="space-y-3">
                            <h2 className="text-xl font-bold tracking-tight text-foreground">5. Your Privacy Rights</h2>
                            <p>
                                You retain full ownership of your data. You may request access to, correction of, or permanent deletion of your personal and business records at any time by contacting our support team at <a href="mailto:privacy@startify.com" className="text-primary hover:underline">privacy@startify.com</a>.
                            </p>
                        </section>
                    </CardContent>
                </Card>
            </main>

            <LandingFooter />
        </div>
    );
}
