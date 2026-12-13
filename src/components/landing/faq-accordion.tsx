"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";
import { Plus } from "lucide-react";

const faqItems = [
  {
    id: "faq-1",
    q: "What is Startify?",
    a: "Startify is an all-in-one Business Operating System that helps you build your online presence, manage customers, handle bookings, generate invoices, track revenue, and grow your business from one unified dashboard. Instead of juggling multiple tools, everything works together seamlessly.",
  },
  {
    id: "faq-2",
    q: "Who is Startify built for?",
    a: "Startify is designed for small and medium-sized businesses including coaching institutes, gyms, salons, clinics, restaurants, freelancers, real estate agencies, photographers, lawyers, boutiques, and many more. Every workspace is tailored to your industry.",
  },
  {
    id: "faq-3",
    q: "Can I create a professional website without coding?",
    a: "Absolutely. Choose a beautiful industry-specific template, customize your branding, add your services, and publish your website in minutes without writing a single line of code.",
  },
  {
    id: "faq-4",
    q: "Do I need separate software for CRM, bookings, invoices and analytics?",
    a: "No. That's exactly why Startify exists. CRM, appointment booking, invoicing, payments, customer management, business analytics, AI assistance and your website all work together inside one platform.",
  },
  {
    id: "faq-5",
    q: "Can my employees access the dashboard?",
    a: "Yes. Invite your team members, assign roles and permissions, and collaborate securely from a shared workspace. Every member only sees what they're allowed to access.",
  },
  {
    id: "faq-6",
    q: "Is my business data secure?",
    a: "Security is one of our highest priorities. Your data is encrypted, securely stored, protected with authentication, role-based permissions, and industry-standard security practices.",
  },
  {
    id: "faq-7",
    q: "Can I switch from my existing software?",
    a: "Yes. Whether you're using spreadsheets or another business management platform, Startify is designed to make migrating your customers, bookings and business information as simple as possible.",
  },
  {
    id: "faq-8",
    q: "Is there a free plan available?",
    a: "Yes. Start with our free plan to explore the platform, create your workspace, and experience the core features before upgrading as your business grows.",
  },
  {
    id: "faq-9",
    q: "Can I upgrade or cancel my subscription anytime?",
    a: "Absolutely. There are no long-term contracts. Upgrade, downgrade or cancel your subscription whenever your business needs change.",
  },
] as const;

export function FaqAccordion() {
  const leftColumnFaqs = faqItems.slice(0, 5);
  const rightColumnFaqs = faqItems.slice(5, 10);

  return (
    <section
      id="faq"
      className="relative mx-auto max-w-7xl scroll-mt-32 px-4 py-20 sm:px-6 lg:px-8"
    >
      {/* Centered Heading & Shiny Subtitle Badge */}
      <div className="mx-auto max-w-3xl text-center space-y-4">
        <h2 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          Frequently Asked Questions
        </h2>
        <p className="text-base text-muted-foreground sm:text-lg">
          Everything you need to know about the services, tools, and the ecosystem.
        </p>
      </div>

      {/* Two-Column Grid */}
      <div className="mt-12 grid gap-4 md:grid-cols-2 md:items-start">
        {/* Left Column */}
        <Accordion multiple={false} className="space-y-4">
          {leftColumnFaqs.map((item) => (
            <AccordionItem
              key={item.id}
              value={item.id}
              className="
                group
                rounded-2xl
                border
                border-border/70
                bg-linear-to-br
                from-white/95
                via-background
                to-blue-50/20
                px-6
                py-1
                shadow-xs
                backdrop-blur-sm
                transition-all
                duration-300
                hover:-translate-y-1
                hover:scale-[1.01]
                hover:border-primary/50
                hover:shadow-md
                data-[state=open]:border-primary/50
                data-[state=open]:bg-primary/5
                dark:border-white/10
                dark:from-slate-900/90
                dark:via-slate-950/90
                dark:to-slate-900/80
                dark:data-[state=open]:border-sky-500/40
                dark:data-[state=open]:bg-sky-500/10
              "
            >
              <AccordionTrigger className="flex w-full items-center justify-between gap-4 py-5 text-left text-base font-bold text-foreground hover:no-underline [&[data-state=open]>div>svg]:rotate-45">
                <span className="flex-1 pr-2">{item.q}</span>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-muted-foreground transition-all duration-300 group-hover:bg-primary/15 group-hover:text-primary dark:bg-white/10 dark:text-slate-300">
                  <Plus className="h-4 w-4 transition-transform duration-300" />
                </div>
              </AccordionTrigger>

              <AccordionContent className="pb-5 pt-1 text-sm leading-7 text-muted-foreground sm:text-base">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        {/* Right Column */}
        <Accordion multiple={false} className="space-y-4">
          {rightColumnFaqs.map((item) => (
            <AccordionItem
              key={item.id}
              value={item.id}
              className="
                group
                rounded-2xl
                border
                border-border/70
                bg-gradient-to-br
                from-white/95
                via-background
                to-blue-50/20
                px-6
                py-1
                shadow-xs
                backdrop-blur-sm
                transition-all
                duration-300
                hover:-translate-y-1
                hover:scale-[1.01]
                hover:border-primary/50
                hover:shadow-md
                data-[state=open]:border-primary/50
                data-[state=open]:bg-primary/5
                dark:border-white/10
                dark:from-slate-900/90
                dark:via-slate-950/90
                dark:to-slate-900/80
                dark:data-[state=open]:border-sky-500/40
                dark:data-[state=open]:bg-sky-500/10
              "
            >
              <AccordionTrigger className="flex w-full items-center justify-between gap-4 py-5 text-left text-base font-bold text-foreground hover:no-underline [&[data-state=open]>div>svg]:rotate-45">
                <span className="flex-1 pr-2">{item.q}</span>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-muted-foreground transition-all duration-300 group-hover:bg-primary/15 group-hover:text-primary dark:bg-white/10 dark:text-slate-300">
                  <Plus className="h-4 w-4 transition-transform duration-300" />
                </div>
              </AccordionTrigger>

              <AccordionContent className="pb-5 pt-1 text-sm leading-7 text-muted-foreground sm:text-base">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}