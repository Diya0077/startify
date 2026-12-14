import { describe, expect, it } from "vitest";
import { migrateAndValidateLayoutTree, PAGE_SCHEMA_VERSION } from "@/lib/validators/page-schema";
import { buildUpiUri } from "@/server/services/website-payment.service";
import { normalizeDomainInput } from "@/server/services/domain.service";
import { PLANS } from "@/lib/constants/plans";
import { sanitizeRichTextHtml } from "@/lib/rich-text";
import {
  exportPageToHtmlDocument,
  importHtmlIntoLayoutTree,
  sanitizeCustomPageHtml,
} from "@/lib/website-html";
import { registerUser } from "@/server/services/auth.service";
import { createBusinessWorkspace } from "@/server/services/workspace.service";
import { assertPlanLimit } from "@/server/services/entitlement.service";
import { Subscription } from "@/server/models";
import { Types } from "mongoose";

describe("Website Builder v2 Schema, Domains & Payments", () => {
  it("migrates and validates v1 LayoutTree to v2 with new widget types", () => {
    const legacyTree = {
      rootId: "root",
      nodes: {
        root: {
          id: "root",
          kind: "container",
          label: "Page Root",
          settings: {
            display: "flex",
            flexDirection: "column",
            gridColumns: 1,
            gap: "lg",
            padding: "none",
            justifyContent: "start",
            alignItems: "stretch",
            wrap: false,
          },
          children: ["w-pricing", "w-payment"],
        },
        "w-pricing": {
          id: "w-pricing",
          kind: "widget",
          widgetType: "pricing",
          label: "Pricing",
          settings: {
            heading: "Our Plans",
            pricingPlans: [{ name: "Basic", price: "₹999", ctaText: "Start" }],
          },
        },
        "w-payment": {
          id: "w-payment",
          kind: "widget",
          widgetType: "payment",
          label: "Payment",
          settings: {
            heading: "Pay Online",
            paymentAmount: 999,
          },
        },
      },
    };

    const validated = migrateAndValidateLayoutTree(legacyTree);
    expect(validated.schemaVersion).toBe(PAGE_SCHEMA_VERSION);
    expect(validated.nodes["w-pricing"].kind).toBe("widget");
    expect(validated.nodes["w-payment"].kind).toBe("widget");
  });

  it("normalizes custom domain inputs and rejects invalid domains", () => {
    expect(normalizeDomainInput("https://WWW.Example.com/about")).toBe("www.example.com");
    expect(normalizeDomainInput("example.in")).toBe("example.in");
    expect(() => normalizeDomainInput("not a domain")).toThrow();
  });

  it("enforces Free plan limit of 1 custom domain and disables AI for Free", () => {
    expect(PLANS.FREE.entitlements.customDomain).toBe(true);
    expect(PLANS.FREE.entitlements.maxCustomDomains).toBe(1);
    expect(PLANS.FREE.entitlements.aiEnabled).toBe(false);
    expect(PLANS.GROWTH.entitlements.aiEnabled).toBe(true);
  });

  it("builds valid UPI payment URIs", () => {
    const uri = buildUpiUri({
      upiId: "business@upi",
      payeeName: "Akash Coding Hub",
      amountInr: 1499,
      transactionRef: "TXN123",
      note: "Course Fee",
    });
    expect(uri.startsWith("upi://pay?")).toBe(true);
    expect(uri).toContain("pa=business%40upi");
    expect(uri).toContain("am=1499.00");
    expect(uri).toContain("tr=TXN123");
    expect(uri).toContain("cu=INR");
  });

  it("sanitizes rich text HTML while preserving Word formatting and stripping scripts", () => {
    const dirty =
      '<p><b onclick="alert(1)">Personal Info</b>: <em>italic</em> <u>underlined</u></p><ul><li>Item 1</li></ul><script>evil()</script>';
    const clean = sanitizeRichTextHtml(dirty);
    expect(clean).toContain("<strong>Personal Info</strong>");
    expect(clean).toContain("<em>italic</em>");
    expect(clean).toContain("<u>underlined</u>");
    expect(clean).toContain("<ul><li>Item 1</li></ul>");
    expect(clean).not.toContain("<script>");
    expect(clean).not.toContain("onclick");
  });

  it("normalizes LLM enum synonyms (e.g. padding: 'xl', buttonVariant: 'primary') in AI LayoutTree", () => {
    const aiRawTree = {
      rootId: "root",
      nodes: {
        root: {
          id: "root",
          kind: "container",
          label: "Page Root",
          settings: {
            display: "flex",
            flexDirection: "column",
            gridColumns: "2",
            gap: "large",
            padding: "none",
            justifyContent: "space-between",
            alignItems: "flex-start",
            wrap: false,
          },
          children: ["hero-section", "card-section", "missing-node-id"],
        },
        "hero-section": {
          id: "hero-section",
          kind: "widget",
          widgetType: "banner",
          label: "Hero",
          settings: {
            title: "Welcome to Akash Coding Hub",
            subtitle: "Hands-on coding cohorts",
            ctaText: "Join Cohort",
            ctaHref: "/courses",
            padding: "xl",
            margin: "2xl",
            fontSize: "base",
            borderRadius: "lg",
            buttonSize: "xs",
            buttonVariant: "primary",
            align: "middle",
          },
        },
        "card-section": {
          id: "card-section",
          kind: "widget",
          widgetType: "text",
          label: "Structured Mentorship",
          settings: {
            title: "Structured Mentorship",
            description: "Weekly live code reviews and system design workshops.",
          },
        },
      },
    };

    const validated = migrateAndValidateLayoutTree(aiRawTree);
    expect(validated.nodes.root.kind).toBe("container");
    if (validated.nodes.root.kind === "container") {
      expect(validated.nodes.root.settings.gridColumns).toBe(2);
      expect(validated.nodes.root.settings.gap).toBe("lg");
      expect(validated.nodes.root.settings.justifyContent).toBe("between");
      expect(validated.nodes.root.settings.alignItems).toBe("start");
      expect(validated.nodes.root.children).toEqual(["hero-section", "card-section"]);
    }
    const hero = validated.nodes["hero-section"];
    expect(hero.kind).toBe("widget");
    if (hero.kind === "widget") {
      expect(hero.widgetType).toBe("hero");
      expect(hero.settings.heading).toBe("Welcome to Akash Coding Hub");
      expect(hero.settings.subheadline).toBe("Hands-on coding cohorts");
      expect(hero.settings.buttonText).toBe("Join Cohort");
      expect(hero.settings.buttonHref).toBe("/courses");
      expect(hero.settings.padding).toBe("lg");
      expect(hero.settings.margin).toBe("lg");
      expect(hero.settings.fontSize).toBe("md");
      expect(hero.settings.borderRadius).toBe("xl");
      expect(hero.settings.buttonSize).toBe("sm");
      expect(hero.settings.buttonVariant).toBe("solid");
      expect(hero.settings.align).toBe("center");
    }
    const card = validated.nodes["card-section"];
    if (card.kind === "widget") {
      expect(card.settings.heading).toBe("Structured Mentorship");
      expect(card.settings.body).toBe("Weekly live code reviews and system design workshops.");
    }
  });

  it("gates Custom HTML pages & HTML import/export from Free plan and allows from Starter plan+", async () => {
    expect(PLANS.FREE.entitlements.customHtmlEnabled).toBe(false);
    expect(PLANS.STARTER.entitlements.customHtmlEnabled).toBe(true);

    const owner = await registerUser({
      name: "Site Owner",
      email: "owner-html@site.in",
      password: "Password123",
    });
    const biz = await createBusinessWorkspace({
      userId: owner.user.id,
      name: "Studio HTML Test",
      industry: "SALON",
    });

    await expect(assertPlanLimit(biz.businessId, "custom_html")).rejects.toMatchObject({
      code: "PLAN_FEATURE_LOCKED",
    });

    await Subscription.findOneAndUpdate(
      { businessId: new Types.ObjectId(biz.businessId) },
      { $set: { planId: "STARTER", status: "ACTIVE" } },
      { upsert: true }
    );

    await expect(assertPlanLimit(biz.businessId, "custom_html")).resolves.toBeUndefined();
  });

  it("sanitizes custom HTML, exports page to HTML5 document, and safely imports HTML into LayoutTree", () => {
    const clean = sanitizeCustomPageHtml(
      `<!DOCTYPE html><html><head><style>body { padding: 12px; } .card { border: 1px solid #ccc; }</style></head><body><section class="card" onclick="steal()"><h1 style="color:#2563eb">Hello</h1><script>alert(1)</script><a href="javascript:alert(2)">Bad</a><a href="https://startify.in">Safe</a></section></body></html>`
    );
    expect(clean).toContain(".startify-custom-html-root { padding: 12px; }");
    expect(clean).toContain('<h1 style="color:#2563eb">Hello</h1>');
    expect(clean).toContain('href="https://startify.in"');
    expect(clean).not.toContain("<script>");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("javascript:");

    const importedTree = importHtmlIntoLayoutTree(clean, "Custom Landing");
    const firstChildId = (importedTree.nodes.root as { children: string[] }).children[0];
    expect(importedTree.nodes[firstChildId]?.kind).toBe("widget");

    const exported = exportPageToHtmlDocument({
      pageTitle: "Home",
      tree: importedTree,
      site: {
        slug: "demo-salon",
        templateId: "luxury-salon",
        industry: "SALON",
        currency: "INR",
        theme: { primaryColor: "#2563eb", mode: "light", fontStyle: "modern" },
        branding: { businessName: "Demo Salon" },
        sections: {
          hero: { headline: "Welcome", subheadline: "Sub", ctaText: "Book" },
          about: { title: "About", body: "About body" },
          gallery: [],
          testimonials: [],
          faqs: [],
          showServices: false,
          showPricing: false,
          showContactForm: false,
        },
        services: [],
      },
    });
    expect(exported).toContain("<!DOCTYPE html>");
    expect(exported).toContain("Demo Salon");
    expect(exported).toContain("Hello");
  });
});
