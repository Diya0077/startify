"use client";

import Image from "next/image";
import Link from "next/link";
import { Github, Heart, Instagram, Linkedin, Mail, MapPin, Twitter, Youtube } from "lucide-react";

const quickLinks = [
    { label: "Features", href: "/#features" },
    { label: "Industries", href: "/#industries" },
    { label: "Preview", href: "/#preview" },
    { label: "Pricing", href: "/#pricing" },
    { label: "FAQ", href: "/#faq" },
    { label: "Contact", href: "/contact" },
    { label: "Contact Sales", href: "/contact" },
];

const products = [
    { label: "CRM System", href: "/#features" },
    { label: "Bookings & Appointments", href: "/#features" },
    { label: "Invoicing & Payments", href: "/#features" },
    { label: "Business Analytics", href: "/#features" },
    { label: "Website Builder", href: "/#features" },
];

const legalLinks = [
    { label: "Privacy Policy", href: "/privacy-policy" },
    { label: "Terms & Conditions", href: "/terms" },
    { label: "Refund Policy", href: "/refund-policy" },
];

const socialLinks = [
    { label: "GitHub", href: "https://github.com", icon: Github },
    { label: "LinkedIn", href: "https://linkedin.com", icon: Linkedin },
    { label: "Instagram", href: "https://instagram.com", icon: Instagram },
    { label: "Twitter", href: "https://x.com", icon: Twitter },
    { label: "YouTube", href: "https://youtube.com", icon: Youtube },
];

export function LandingFooter() {
    return (
        <footer className="relative border-t border-border/60 bg-background/80 pt-16 pb-12 backdrop-blur-xl dark:border-border/40">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                {/* Top Multi-Column Grid */}
                <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5">
                    {/* Brand Column (Spans 2 on desktop) */}
                    <div className="space-y-4 sm:col-span-2 lg:col-span-2">
                        <Link href="/" className="inline-flex items-center gap-3 transition-opacity hover:opacity-90">
                            <Image
                                src="/logo.png"
                                alt="Startify Logo"
                                width={42}
                                height={42}
                                className="rounded-xl shadow-sm ring-1 ring-black/5 dark:ring-white/10"
                            />
                            <span className="bg-linear-to-r from-blue-600 via-sky-500 to-cyan-400 bg-clip-text text-2xl font-black tracking-tight text-transparent">
                                Startify
                            </span>
                        </Link>

                        <p className="max-w-sm text-sm leading-6 text-muted-foreground">
                            A complete business operating system for modern teams. Build real products, manage clients, automate bookings, and scale faster in one place.
                        </p>

                        {/* Social Links */}
                        <div className="flex items-center gap-2 pt-2">
                            {socialLinks.map((social) => {
                                const Icon = social.icon;
                                return (
                                    <a
                                        key={social.label}
                                        href={social.href}
                                        target="_blank"
                                        rel="noreferrer"
                                        aria-label={social.label}
                                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/60 bg-background/80 text-muted-foreground shadow-2xs transition-all duration-200 hover:border-primary/40 hover:bg-primary/10 hover:text-primary dark:border-white/10"
                                    >
                                        <Icon className="h-4 w-4" />
                                    </a>
                                );
                            })}
                        </div>
                    </div>

                    {/* Quick Links Column */}
                    <div className="space-y-3">
                        <h4 className="text-sm font-bold tracking-wider text-foreground uppercase">Quick Links</h4>
                        <ul className="space-y-2.5 text-sm">
                            {quickLinks.map((link) => (
                                <li key={link.label}>
                                    <Link href={link.href} className="text-muted-foreground transition hover:text-primary">
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Products Column */}
                    <div className="space-y-3">
                        <h4 className="text-sm font-bold tracking-wider text-foreground uppercase">Products</h4>
                        <ul className="space-y-2.5 text-sm">
                            {products.map((link) => (
                                <li key={link.label}>
                                    <Link href={link.href} className="text-muted-foreground transition hover:text-primary">
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Legal & Get In Touch Column */}
                    <div className="space-y-6">
                        <div className="space-y-3">
                            <h4 className="text-sm font-bold tracking-wider text-foreground uppercase">Legal</h4>
                            <ul className="space-y-2.5 text-sm">
                                {legalLinks.map((link) => (
                                    <li key={link.label}>
                                        <Link href={link.href} className="text-muted-foreground transition hover:text-primary">
                                            {link.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="space-y-2.5 pt-1 text-sm text-muted-foreground">
                            <h4 className="text-sm font-bold tracking-wider text-foreground uppercase">Get In Touch</h4>
                            <div className="flex items-center gap-2 text-xs">
                                <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                                <span>West Bengal, India - Remote</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Bottom Divider & Rights / Credits */}
                <div className="mt-12 border-t border-border/50 pt-8 flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
                    <p className="text-xs text-muted-foreground">
                        &copy; 2026 <strong className="font-semibold text-blue-500 hover:underline"><Link href="https://akashhalder.in" target="_blank">Akash Halder Technologia</Link></strong>. All rights reserved.
                    </p>

                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <span>Designed and built with</span>
                        <Heart className="h-3.5 w-3.5 fill-red-500 text-red-500 animate-pulse" />
                        <span>using <strong className="font-semibold text-foreground">Next.js</strong>, <strong className="font-semibold text-foreground">Tailwind CSS</strong></span>
                    </div>
                </div>
            </div>
        </footer>
    );
}
