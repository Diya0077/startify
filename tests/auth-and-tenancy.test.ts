import { describe, expect, it } from "vitest";
import {
  loginUser,
  registerUser,
  requestPasswordReset,
  resetPasswordWithToken,
  verifyEmailByOtp,
  verifyEmailByToken,
} from "@/server/services/auth.service";
import { OtpVerificationEmail } from "@/server/emails/OtpVerificationEmail";
import { PurchaseInvoiceEmail } from "@/server/emails/PurchaseInvoiceEmail";
import { SalesContactEmail } from "@/server/emails/SalesContactEmail";
import { renderEmailTemplate } from "@/server/integrations/mailer";
import { createBusinessWorkspace } from "@/server/services/workspace.service";
import {
  createCustomer,
  getCustomerDetail,
  listCustomers,
  updateCustomer,
} from "@/server/services/crm.service";
import { createInvoice, getInvoiceById } from "@/server/services/billing.service";
import { Session } from "@/server/models";

describe("Authentication & Multi-Tenant Isolation", () => {
  it("registers, verifies email, logs in, rejects invalid credentials, and resets password", async () => {
    const reg = await registerUser({
      name: "Aarav Mehta",
      email: "aarav@salon.in",
      password: "Password123",
    });

    expect(reg.user.email).toBe("aarav@salon.in");
    expect(reg.user.emailVerified).toBe(false);
    expect(reg.verificationTokenDev).toBeTruthy();

    // Duplicate registration fails
    await expect(
      registerUser({
        name: "Aarav Dup",
        email: "aarav@salon.in",
        password: "Password123",
      })
    ).rejects.toMatchObject({ code: "EMAIL_EXISTS" });

    // Verify email
    const verified = await verifyEmailByToken(reg.verificationTokenDev!);
    expect(verified.verified).toBe(true);

    // Invalid password fails
    await expect(
      loginUser({ email: "aarav@salon.in", password: "WrongPassword9" })
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });

    // Valid login succeeds
    const loginRes = await loginUser({ email: "aarav@salon.in", password: "Password123" });
    expect(loginRes.user.emailVerified).toBe(true);

    // Forgot & reset password revokes active sessions
    const resetReq = await requestPasswordReset("aarav@salon.in");
    expect(resetReq.resetTokenDev).toBeTruthy();

    await resetPasswordWithToken(resetReq.resetTokenDev!, "NewPassword456");

    const activeSessions = await Session.countDocuments({
      userId: reg.user.id,
      revokedAt: { $exists: false },
    });
    expect(activeSessions).toBe(0);

    await expect(
      loginUser({ email: "aarav@salon.in", password: "Password123" })
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });

    const newLogin = await loginUser({ email: "aarav@salon.in", password: "NewPassword456" });
    expect(newLogin.user.id).toBe(reg.user.id);
  });

  it("strictly isolates Business A and Business B customers and invoices", async () => {
    const userA = await registerUser({
      name: "Owner A",
      email: "ownera@test.in",
      password: "Password123",
    });
    const userB = await registerUser({
      name: "Owner B",
      email: "ownerb@test.in",
      password: "Password123",
    });

    const bizA = await createBusinessWorkspace({
      userId: userA.user.id,
      name: "Glow Salon A",
      industry: "SALON",
    });
    const bizB = await createBusinessWorkspace({
      userId: userB.user.id,
      name: "Apex Gym B",
      industry: "GYM",
    });

    const custA = await createCustomer(bizA.businessId, userA.user.id, {
      name: "Priya Client",
      email: "priya@client.in",
      phone: "9876543210",
    });

    const invA = await createInvoice(bizA.businessId, userA.user.id, {
      customerId: custA.id,
      status: "SENT",
      gstType: "INTRA_STATE",
      dueDate: new Date(Date.now() + 86400000).toISOString(),
      items: [{ name: "Haircut", quantity: 1, unitPriceMinor: 100000, taxRateBps: 1800 }],
    });

    // Business B list must NOT return Business A customers
    const listB = await listCustomers({ businessId: bizB.businessId });
    expect(listB.total).toBe(0);

    // Business B cannot read or modify Business A customer
    await expect(getCustomerDetail(bizB.businessId, custA.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      updateCustomer(bizB.businessId, custA.id, userB.user.id, { name: "Hijacked" })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Business B cannot read Business A invoice
    await expect(getInvoiceById(bizB.businessId, invA.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("verifies email via 6-digit OTP and renders all 3 React Email templates", async () => {
    const reg = await registerUser({
      name: "OTP Tester",
      email: "otp@salon.in",
      password: "Password123",
    });
    expect(reg.otpDev).toMatch(/^\d{6}$/);

    await expect(verifyEmailByOtp("otp@salon.in", "000000")).rejects.toMatchObject({
      code: "INVALID_OTP",
    });

    const verified = await verifyEmailByOtp("otp@salon.in", reg.otpDev!);
    expect(verified.verified).toBe(true);

    const otpHtml = await renderEmailTemplate(
      OtpVerificationEmail({ name: "OTP Tester", otp: "221807" })
    );
    expect(otpHtml).toContain("2 2 1 8 0 7");

    const invHtml = await renderEmailTemplate(
      PurchaseInvoiceEmail({
        customerName: "Priya",
        businessName: "Aura Salon",
        invoiceNumber: "INV-2026-0001",
        statusLabel: "Paid",
        items: [{ name: "Keratin", quantity: 1, totalFormatted: "₹2,360" }],
        subtotalFormatted: "₹2,000",
        taxFormatted: "₹360",
        totalFormatted: "₹2,360",
      })
    );
    expect(invHtml).toContain("INV-2026-0001");

    const contactHtml = await renderEmailTemplate(
      SalesContactEmail({
        senderName: "Rohan",
        senderEmail: "rohan@biz.in",
        subject: "Enterprise Demo",
        message: "We have 8 branches.",
      })
    );
    expect(contactHtml).toContain("Enterprise Demo");
  });
});
