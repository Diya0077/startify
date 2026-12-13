"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
    BarChart3,
    BookOpen,
    Building2,
    Calendar,
    FileText,
    Globe,
    HelpCircle,
    LogIn,
    Menu,
    Search,
    Sparkles,
    Tag,
    UserRoundPlus,
    Users,
    X,
} from "lucide-react";

import { ModeToggle } from "@/components/mode-toggle";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const navLinks = [
    { label: "Features", href: "/#features", icon: Sparkles },
    { label: "Industries", href: "/#industries", icon: Building2 },
    { label: "Pricing", href: "/#pricing", icon: Tag },
    { label: "FAQ", href: "/#faq", icon: HelpCircle },
    { label: "Contact", href: "/contact", icon: Search },
] as const;

const solutions = [
    {
        title: "CRM",
        href: "/#features",
        icon: Users,
        badgeBg: "bg-red-500/10 text-red-500 dark:bg-red-500/20 dark:text-red-400",
    },
    {
        title: "Bookings",
        href: "/#features",
        icon: Calendar,
        badgeBg: "bg-emerald-500/10 text-emerald-500 dark:bg-emerald-500/20 dark:text-emerald-400",
    },
    {
        title: "Invoicing",
        href: "/#features",
        icon: FileText,
        badgeBg: "bg-amber-500/10 text-amber-500 dark:bg-amber-500/20 dark:text-amber-400",
    },
    {
        title: "Analytics",
        href: "/#features",
        icon: BarChart3,
        badgeBg: "bg-cyan-500/10 text-cyan-500 dark:bg-cyan-500/20 dark:text-cyan-400",
    },
    {
        title: "Website",
        href: "/#features",
        icon: Globe,
        badgeBg: "bg-blue-500/10 text-blue-500 dark:bg-blue-500/20 dark:text-blue-400",
    },
    {
        title: "Docs & Handbook",
        href: "/#features",
        icon: BookOpen,
        badgeBg: "bg-purple-500/10 text-purple-500 dark:bg-purple-500/20 dark:text-purple-400",
    },
] as const;

export function LandingNavbar() {
    const [mobileOpen, setMobileOpen] = useState(false);

    return (
        <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-4 sm:pt-4 lg:px-6">
            <div className="mx-auto max-w-7xl rounded-full border border-border/60 bg-white/75 px-3 py-2 shadow-[0_18px_70px_-25px_rgba(15,23,42,0.22)] backdrop-blur-2xl dark:border-border/50 dark:bg-slate-950/70">
                <div className="flex items-center gap-3">
                    <Link href="/" className="flex min-w-0 items-center gap-3">
                        <Image src="/logo.png" alt="Startify" width={48} height={48} priority className="rounded-2xl shadow-sm ring-1 ring-black/5" />
                        <span className="bg-linear-to-r from-blue-600 via-sky-500 to-cyan-400 bg-clip-text text-xl font-black tracking-tight text-transparent sm:text-2xl">
                            Startify
                        </span>
                    </Link>

                    <nav className="hidden flex-1 items-center justify-center gap-1 lg:flex">
                        {navLinks.map((link) => (
                            <Link
                                key={link.href}
                                href={link.href}
                                className="rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition hover:bg-white/70 hover:text-foreground dark:hover:bg-white/10"
                            >
                                {link.label}
                            </Link>
                        ))}
                    </nav>

                    <div className="ml-auto flex items-center gap-2 sm:gap-2.5">
                        <ModeToggle />

                        <Link
                            href="/sign-in"
                            className={cn(
                                buttonVariants({ variant: "outline", size: "sm" }),
                                "hidden rounded-full border-border/70 bg-background/80 shadow-sm hover:bg-background/95 lg:inline-flex"
                            )}
                        >
                            <LogIn className="mr-2 h-4 w-4" />
                            Sign in
                        </Link>

                        <Link
                            href="/sign-up"
                            className={cn(buttonVariants({ size: "sm" }), "hidden rounded-full shadow-sm lg:inline-flex")}
                        >
                            <UserRoundPlus className="mr-2 h-4 w-4" />
                            Sign up
                        </Link>

                        <button
                            type="button"
                            aria-label="Open navigation menu"
                            className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }), "rounded-full lg:hidden")}
                            onClick={() => setMobileOpen(true)}
                        >
                            <Menu className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Right Side Sliding Mobile Drawer Menu */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetContent
                    side="right"
                    showCloseButton={false}
                    className="flex h-full w-[85vw] max-w-sm flex-col border-l border-border/60 bg-background/95 p-5 backdrop-blur-2xl dark:border-border/40 sm:max-w-md"
                >
                    {/* Drawer Header with Brand Logo Card & Close Button */}
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-linear-to-br from-blue-500/10 via-cyan-500/5 to-transparent px-4 py-3 shadow-xs">
                            <Image src="/logo.png" alt="Startify" width={38} height={38} className="rounded-xl shadow-sm ring-1 ring-black/5" />
                            <span className="bg-linear-to-r from-blue-600 via-sky-500 to-cyan-400 bg-clip-text text-xl font-black tracking-tight text-transparent">
                                Startify
                            </span>
                        </div>

                        <button
                            type="button"
                            onClick={() => setMobileOpen(false)}
                            aria-label="Close navigation menu"
                            className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }), "rounded-full shadow-xs hover:bg-muted")}
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>

                    {/* Search Bar Trigger Mockup */}
                    <div className="mt-4 flex items-center justify-between rounded-xl border border-border/70 bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground transition hover:border-primary/30">
                        <div className="flex items-center gap-2.5">
                            <Search className="h-4 w-4 text-muted-foreground" />
                            <span>Search features...</span>
                        </div>
                        <kbd className="pointer-events-none rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground shadow-2xs">
                            Ctrl K
                        </kbd>
                    </div>

                    {/* Main Nav Links Stack */}
                    <div className="mt-5 space-y-1">
                        {navLinks.map((link) => {
                            const Icon = link.icon;
                            return (
                                <Link
                                    key={link.href}
                                    href={link.href}
                                    onClick={() => setMobileOpen(false)}
                                    className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-foreground/90 transition hover:bg-primary/10 hover:text-primary"
                                >
                                    <Icon className="h-4 w-4 text-muted-foreground" />
                                    <span>{link.label}</span>
                                </Link>
                            );
                        })}
                    </div>

                    {/* ALL SOLUTIONS Section */}
                    <div className="mt-6 flex-1 overflow-y-auto invisible-scroll">
                        <div className="mb-3 px-1 text-[11px] font-bold tracking-widest text-muted-foreground/70 uppercase">
                            All Solutions
                        </div>

                        <div className="grid gap-2">
                            {solutions.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <Link
                                        key={item.title}
                                        href={item.href}
                                        onClick={() => setMobileOpen(false)}
                                        className="group flex items-center justify-between rounded-2xl border border-border/50 bg-background/80 px-3.5 py-3 shadow-2xs transition hover:-translate-y-0.5 hover:border-primary/30 hover:bg-muted/60 hover:shadow-xs"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl p-2 transition-transform duration-200 group-hover:scale-105", item.badgeBg)}>
                                                <Icon className="h-4 w-4" />
                                            </div>
                                            <span className="text-sm font-medium text-foreground">{item.title}</span>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>

                    {/* Drawer Footer Actions */}
                    <div className="mt-auto border-t border-border/50 pt-4">
                        <div className="flex items-center justify-between gap-2">
                            <ModeToggle />
                            <div className="flex items-center gap-2">
                                <Link
                                    href="/sign-in"
                                    onClick={() => setMobileOpen(false)}
                                    className={cn(buttonVariants({ variant: "outline", size: "sm" }), "rounded-full shadow-2xs")}
                                >
                                    <LogIn className="mr-1.5 h-3.5 w-3.5" />
                                    Sign in
                                </Link>
                                <Link
                                    href="/sign-up"
                                    onClick={() => setMobileOpen(false)}
                                    className={cn(buttonVariants({ size: "sm" }), "rounded-full shadow-2xs")}
                                >
                                    <UserRoundPlus className="mr-1.5 h-3.5 w-3.5" />
                                    Sign up
                                </Link>
                            </div>
                        </div>
                    </div>
                </SheetContent>
            </Sheet>
        </header>
    );
}