import { describe, expect, it } from "vitest";
import { migrateAndValidateLayoutTree, PAGE_SCHEMA_VERSION } from "@/lib/validators/page-schema";
import { buildUpiUri } from "@/server/services/website-payment.service";
import { normalizeDomainInput } from "@/server/services/domain.service";
import { PLANS } from "@/lib/constants/plans";
import { sanitizeRichTextHtml } from "@/lib/rich-text";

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
});
