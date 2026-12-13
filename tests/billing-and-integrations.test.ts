import { describe, expect, it } from "vitest";
import { calculateInvoiceTotals } from "@/lib/money";
import { hmacSha256Hex } from "@/server/security/crypto";
import {
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "@/server/integrations/razorpay";
import { generateImageKitUploadAuth } from "@/server/integrations/imagekit";
import { registerUser } from "@/server/services/auth.service";
import { createBusinessWorkspace } from "@/server/services/workspace.service";
import { createCustomer, updateCustomer } from "@/server/services/crm.service";
import {
  createInvoice,
  getInvoiceById,
  recordCustomerPayment,
} from "@/server/services/billing.service";
import { processRazorpayWebhook } from "@/server/services/subscription.service";
import {
  getPublishedWebsiteBySlug,
  setWebsitePublicationStatus,
} from "@/server/services/website.service";
import { deleteMediaAsset, registerMediaAsset } from "@/server/services/media.service";
import { WebhookEvent } from "@/server/models";

describe("GST Billing, Razorpay, ImageKit, Entitlements & Public Websites", () => {
  it("computes integer minor-unit GST accurately and preserves immutable invoice snapshots", async () => {
    const totals = calculateInvoiceTotals(
      [{ name: "Bridal Makeup", quantity: 1, unitPriceMinor: 100000, taxRateBps: 1800 }],
      10000, // ₹100 discount
      "INTRA_STATE"
    );
    // ₹1000 - ₹100 = ₹900 taxable; 18% GST = ₹162 (81 CGST + 81 SGST) => ₹1062 = 106200 paise
    expect(totals.taxableAmountMinor).toBe(90000);
    expect(totals.taxTotalMinor).toBe(16200);
    expect(totals.cgstMinor).toBe(8100);
    expect(totals.sgstMinor).toBe(8100);
    expect(totals.igstMinor).toBe(0);
    expect(totals.totalMinor).toBe(106200);

    const owner = await registerUser({
      name: "Bill Owner",
      email: "billing@salon.in",
      password: "Password123",
    });
    const ws = await createBusinessWorkspace({
      userId: owner.user.id,
      name: "Billing Salon",
      industry: "SALON",
    });

    const cust = await createCustomer(ws.businessId, owner.user.id, {
      name: "Original Name",
      email: "orig@client.in",
    });

    const inv = await createInvoice(ws.businessId, owner.user.id, {
      customerId: cust.id,
      status: "SENT",
      gstType: "INTER_STATE",
      dueDate: new Date(Date.now() + 86400000).toISOString(),
      items: [{ name: "Keratin Ritual", quantity: 1, unitPriceMinor: 200000, taxRateBps: 1800 }],
    });
    expect(inv.igstMinor).toBe(36000);
    expect(inv.totalMinor).toBe(236000);

    // Updating customer name later must NOT change historical invoice snapshot
    await updateCustomer(ws.businessId, cust.id, owner.user.id, { name: "Updated Name" });
    const fetched = await getInvoiceById(ws.businessId, inv.id);
    expect(fetched.invoice.customerSnapshot.name).toBe("Original Name");

    // Partial payment then full payment transitions status cleanly
    const p1 = await recordCustomerPayment(ws.businessId, owner.user.id, {
      invoiceId: inv.id,
      amountMinor: 100000,
      method: "UPI",
    });
    expect(p1.invoice.status).toBe("PARTIALLY_PAID");
    expect(p1.invoice.balanceDueMinor).toBe(136000);

    const p2 = await recordCustomerPayment(ws.businessId, owner.user.id, {
      invoiceId: inv.id,
      amountMinor: 136000,
      method: "CARD",
    });
    expect(p2.invoice.status).toBe("PAID");
    expect(p2.invoice.balanceDueMinor).toBe(0);
  });

  it("verifies Razorpay signatures, rejects tampered signatures, and enforces webhook idempotency", async () => {
    const orderId = "order_test123";
    const paymentId = "pay_test456";
    const validSig = hmacSha256Hex(
      process.env.RAZORPAY_KEY_SECRET!,
      `${orderId}|${paymentId}`
    );

    expect(
      verifyRazorpayCheckoutSignature({ orderId, paymentId, signature: validSig })
    ).toBe(true);
    expect(
      verifyRazorpayCheckoutSignature({ orderId, paymentId, signature: "tampered_sig_000" })
    ).toBe(false);

    const rawWebhook = JSON.stringify({
      event: "payment.captured",
      payload: { payment: { entity: { id: paymentId, order_id: orderId, amount: 249900 } } },
    });
    const webhookSig = hmacSha256Hex(process.env.RAZORPAY_WEBHOOK_SECRET!, rawWebhook);

    expect(verifyRazorpayWebhookSignature(rawWebhook, webhookSig)).toBe(true);
    expect(verifyRazorpayWebhookSignature(rawWebhook, "bad_sig")).toBe(false);

    const first = await processRazorpayWebhook({
      rawBody: rawWebhook,
      signature: webhookSig,
      eventIdHeader: "evt_unique_100",
    });
    expect(first.duplicate).toBe(false);

    // Replay same event ID -> ignored idempotently
    const second = await processRazorpayWebhook({
      rawBody: rawWebhook,
      signature: webhookSig,
      eventIdHeader: "evt_unique_100",
    });
    expect(second.duplicate).toBe(true);
    expect(await WebhookEvent.countDocuments({ eventId: "evt_unique_100" })).toBe(1);
  });

  it("enforces ImageKit auth, tenant asset isolation, FREE plan limits, and website publishing", async () => {
    const ownerA = await registerUser({
      name: "Site Owner A",
      email: "sitea@test.in",
      password: "Password123",
    });
    const ownerB = await registerUser({
      name: "Site Owner B",
      email: "siteb@test.in",
      password: "Password123",
    });

    const wsA = await createBusinessWorkspace({
      userId: ownerA.user.id,
      name: "Aura Salon",
      slug: "aura-salon-test",
      industry: "SALON",
    });
    const wsB = await createBusinessWorkspace({
      userId: ownerB.user.id,
      name: "Other Biz",
      slug: "other-biz-test",
      industry: "GYM",
    });

    // ImageKit signed upload auth validation
    const ikAuth = generateImageKitUploadAuth({
      businessId: wsA.businessId,
      category: "gallery",
      mimeType: "image/webp",
      fileSize: 1024 * 500,
    });
    expect(ikAuth.folder).toBe(`/startify/businesses/${wsA.businessId}/gallery`);
    expect(ikAuth.signature).toHaveLength(40);

    expect(() =>
      generateImageKitUploadAuth({
        businessId: wsA.businessId,
        category: "gallery",
        mimeType: "application/pdf",
        fileSize: 1000,
      })
    ).toThrow();

    // Asset ownership isolation
    const asset = await registerMediaAsset({
      businessId: wsA.businessId,
      userId: ownerA.user.id,
      imageKitFileId: "ik_file_1",
      fileName: "hero.webp",
      originalName: "hero.webp",
      mimeType: "image/webp",
      size: 2048,
      url: "https://ik.imagekit.io/startifytest/hero.webp",
      thumbnailUrl: "https://ik.imagekit.io/startifytest/tr:w-200/hero.webp",
      folder: `/startify/businesses/${wsA.businessId}/gallery`,
      category: "gallery",
    });

    await expect(
      deleteMediaAsset(wsB.businessId, asset.id, ownerB.user.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Website draft is hidden publicly; published site renders public data only
    expect(await getPublishedWebsiteBySlug("aura-salon-test")).toBeNull();
    await setWebsitePublicationStatus(wsA.businessId, ownerA.user.id, "PUBLISHED");
    const pubSite = await getPublishedWebsiteBySlug("aura-salon-test");
    expect(pubSite).not.toBeNull();
    expect(pubSite?.branding.businessName).toBe("Aura Salon");
    expect(pubSite?.services.length).toBeGreaterThan(0);

    // FREE plan blocks 11th customer
    for (let i = 1; i <= 10; i++) {
      await createCustomer(wsA.businessId, ownerA.user.id, {
        name: `Client ${i}`,
        email: `client${i}@test.in`,
      });
    }
    await expect(
      createCustomer(wsA.businessId, ownerA.user.id, {
        name: "Client 11",
        email: "client11@test.in",
      })
    ).rejects.toMatchObject({ code: "PLAN_LIMIT_REACHED" });
  });
});
