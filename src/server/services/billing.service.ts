import { Types } from "mongoose";
import { calculateInvoiceTotals, formatMoney, type GstType, type RawInvoiceItemInput } from "@/lib/money";
import { connectDB } from "@/server/db/mongoose";
import { PurchaseInvoiceEmail } from "@/server/emails/PurchaseInvoiceEmail";
import { renderEmailTemplate } from "@/server/integrations/mailer";
import { Business, Course, CoursePurchase, Customer, Invoice, LeadActivity, Payment } from "@/server/models";
import { AppError } from "@/server/security/http";
import { assertPlanLimit } from "./entitlement.service";
import { recordAuditLog } from "./audit.service";
import { syncLearnerToCustomer } from "./crm.service";
import { sendTransactionalEmail } from "./notification.service";

export async function ensureInvoiceForCoursePurchase(params: {
  purchaseId: string;
  businessId: string;
  courseId: string;
  learnerUserId: string;
  courseTitle?: string;
  amountMinor: number;
  currency?: string;
  paymentRef?: string;
  paidAt?: Date;
}) {
  await connectDB();
  if (
    !Types.ObjectId.isValid(params.purchaseId) ||
    !Types.ObjectId.isValid(params.businessId) ||
    !Types.ObjectId.isValid(params.learnerUserId)
  ) {
    return null;
  }

  const pId = new Types.ObjectId(params.purchaseId);
  const existing = await Invoice.findOne({ coursePurchaseId: pId }).lean();
  if (existing) {
    return { ...existing, id: existing._id.toString() };
  }

  const bId = new Types.ObjectId(params.businessId);
  const amount = Math.max(0, Math.round(params.amountMinor));
  if (amount <= 0) return null;

  const [customerDoc, courseDoc] = await Promise.all([
    syncLearnerToCustomer({
      businessId: params.businessId,
      learnerUserId: params.learnerUserId,
    }),
    !params.courseTitle && Types.ObjectId.isValid(params.courseId)
      ? Course.findById(new Types.ObjectId(params.courseId)).select("title").lean()
      : null,
  ]);
  if (!customerDoc) return null;

  const business = await Business.findOneAndUpdate(
    { _id: bId },
    { $inc: { "settings.nextInvoiceSeq": 1 } },
    { returnDocument: "before" }
  ).lean();
  if (!business) return null;

  const prefix = business.settings?.invoicePrefix || "INV";
  const seq = business.settings?.nextInvoiceSeq || 1;
  const issueDate = params.paidAt ? new Date(params.paidAt) : new Date();
  const year = issueDate.getFullYear();
  let invoiceNumber = `${prefix}-${year}-${String(seq).padStart(4, "0")}`;
  const courseName = (params.courseTitle || courseDoc?.title || "Course Enrollment").slice(0, 160);
  const noteText = params.paymentRef
    ? `Course checkout payment ref: ${params.paymentRef}`
    : "Paid via Startify Learn Checkout";

  const payloadBase = {
    businessId: bId,
    customerId: customerDoc._id,
    coursePurchaseId: pId,
    learnerUserId: new Types.ObjectId(params.learnerUserId),
    status: "PAID" as const,
    currency: params.currency || business.currency || "INR",
    gstType: "NONE" as const,
    issueDate,
    dueDate: issueDate,
    businessSnapshot: {
      name: business.name,
      legalName: business.taxInformation?.legalName,
      gstin: business.taxInformation?.gstin,
      email: business.email,
      phone: business.phone,
      address: business.address,
    },
    customerSnapshot: {
      name: customerDoc.name,
      email: customerDoc.email,
      phone: customerDoc.phone,
      address: customerDoc.address,
      gstin: customerDoc.gstin,
    },
    items: [
      {
        name: courseName,
        description: "Startify Learn Course Enrollment Payment",
        quantity: 1,
        unitPriceMinor: amount,
        taxRateBps: 0,
        lineSubtotalMinor: amount,
        taxAmountMinor: 0,
        totalMinor: amount,
      },
    ],
    discountMinor: 0,
    subtotalMinor: amount,
    taxTotalMinor: 0,
    cgstMinor: 0,
    sgstMinor: 0,
    igstMinor: 0,
    totalMinor: amount,
    amountPaidMinor: amount,
    balanceDueMinor: 0,
    notes: noteText,
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const created = await Invoice.create({
        ...payloadBase,
        invoiceNumber,
      });

      await LeadActivity.create({
        businessId: bId,
        customerId: customerDoc._id,
        type: "INVOICE",
        title: `Course invoice ${created.invoiceNumber} issued (${formatMoney(amount, created.currency)})`,
      }).catch(() => null);

      return { ...created.toObject(), id: created._id.toString() };
    } catch (err) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        (err as { code?: number }).code === 11000
      ) {
        const winner = await Invoice.findOne({ coursePurchaseId: pId }).lean();
        if (winner) return { ...winner, id: winner._id.toString() };
        // Retry once with a unique non-colliding sequence suffix if invoiceNumber collided
        invoiceNumber = `${prefix}-${year}-${String(seq).padStart(4, "0")}-${pId.toString().slice(-4).toUpperCase()}`;
        continue;
      }
      throw err;
    }
  }
  return null;
}

export async function backfillCourseInvoices(params: {
  businessId?: string;
  learnerUserId?: string;
}) {
  await connectDB();
  const filter: Record<string, unknown> = {
    status: "PAID",
    amountMinor: { $gt: 0 },
  };
  if (params.businessId && Types.ObjectId.isValid(params.businessId)) {
    filter.businessId = new Types.ObjectId(params.businessId);
  }
  if (params.learnerUserId && Types.ObjectId.isValid(params.learnerUserId)) {
    filter.learnerUserId = new Types.ObjectId(params.learnerUserId);
  }

  const paidPurchases = await CoursePurchase.find(filter).sort({ createdAt: -1 }).limit(50).lean();
  if (paidPurchases.length === 0) return;

  const existingInvoices = await Invoice.find({
    coursePurchaseId: { $in: paidPurchases.map((p) => p._id) },
  })
    .select("coursePurchaseId")
    .lean();
  const existingSet = new Set(
    existingInvoices
      .map((i) => i.coursePurchaseId?.toString())
      .filter((id): id is string => Boolean(id))
  );

  for (const p of paidPurchases) {
    if (existingSet.has(p._id.toString())) continue;
    await ensureInvoiceForCoursePurchase({
      purchaseId: p._id.toString(),
      businessId: p.businessId.toString(),
      courseId: p.courseId.toString(),
      learnerUserId: p.learnerUserId.toString(),
      amountMinor: p.amountMinor,
      currency: p.currency,
      paymentRef: p.razorpayPaymentId || p.razorpayOrderId,
      paidAt: p.paidAt || p.createdAt,
    }).catch(() => null);
  }
}

export async function listInvoices(params: {
  businessId: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  await connectDB();
  await backfillCourseInvoices({ businessId: params.businessId });
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {
    businessId: new Types.ObjectId(params.businessId),
  };
  if (params.status) filter.status = params.status;

  const [items, total] = await Promise.all([
    Invoice.find(filter).sort({ issueDate: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Invoice.countDocuments(filter),
  ]);

  return {
    items: items.map((i) => ({ ...i, id: i._id.toString() })),
    total,
    page,
    limit,
  };
}

export async function getInvoiceById(businessId: string, invoiceId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(invoiceId)) {
    throw new AppError("INVALID_ID", "Invalid invoice ID.", 400);
  }
  const invoice = await Invoice.findOne({
    _id: new Types.ObjectId(invoiceId),
    businessId: new Types.ObjectId(businessId),
  }).lean();

  if (!invoice) {
    throw new AppError("NOT_FOUND", "Invoice not found.", 404);
  }

  const payments = await Payment.find({
    businessId: new Types.ObjectId(businessId),
    invoiceId: invoice._id,
  })
    .sort({ paidAt: -1 })
    .lean();

  return {
    invoice: { ...invoice, id: invoice._id.toString() },
    payments: payments.map((p) => ({ ...p, id: p._id.toString() })),
  };
}

export async function createInvoice(
  businessId: string,
  actorId: string,
  data: {
    customerId: string;
    bookingId?: string;
    status?: "DRAFT" | "SENT";
    gstType: GstType;
    issueDate?: string;
    dueDate: string;
    items: RawInvoiceItemInput[];
    discountMinor?: number;
    notes?: string;
  }
) {
  await connectDB();
  await assertPlanLimit(businessId, "invoices");
  const bId = new Types.ObjectId(businessId);

  if (!Types.ObjectId.isValid(data.customerId)) {
    throw new AppError("INVALID_ID", "Invalid customer ID.", 400);
  }

  const [customer, business] = await Promise.all([
    Customer.findOne({ _id: new Types.ObjectId(data.customerId), businessId: bId }).lean(),
    Business.findOneAndUpdate(
      { _id: bId },
      { $inc: { "settings.nextInvoiceSeq": 1 } },
      { returnDocument: "before" }
    ).lean(),
  ]);

  if (!customer) throw new AppError("NOT_FOUND", "Customer not found in this workspace.", 404);
  if (!business) throw new AppError("NOT_FOUND", "Business not found.", 404);

  const prefix = business.settings?.invoicePrefix || "INV";
  const seq = business.settings?.nextInvoiceSeq || 1;
  const year = new Date().getFullYear();
  const invoiceNumber = `${prefix}-${year}-${String(seq).padStart(4, "0")}`;

  const totals = calculateInvoiceTotals(data.items, data.discountMinor ?? 0, data.gstType);

  const invoice = await Invoice.create({
    businessId: bId,
    customerId: customer._id,
    bookingId:
      data.bookingId && Types.ObjectId.isValid(data.bookingId)
        ? new Types.ObjectId(data.bookingId)
        : undefined,
    invoiceNumber,
    status: data.status ?? "DRAFT",
    currency: business.currency || "INR",
    gstType: data.gstType,
    issueDate: data.issueDate ? new Date(data.issueDate) : new Date(),
    dueDate: new Date(data.dueDate),
    businessSnapshot: {
      name: business.name,
      legalName: business.taxInformation?.legalName,
      gstin: business.taxInformation?.gstin,
      email: business.email,
      phone: business.phone,
      address: business.address,
    },
    customerSnapshot: {
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: customer.address,
      gstin: customer.gstin,
    },
    items: totals.items.map((item) => ({
      serviceId:
        item.serviceId && Types.ObjectId.isValid(item.serviceId)
          ? new Types.ObjectId(item.serviceId)
          : undefined,
      name: item.name,
      description: item.description,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      taxRateBps: item.taxRateBps,
      lineSubtotalMinor: item.lineSubtotalMinor,
      taxAmountMinor: item.taxAmountMinor,
      totalMinor: item.totalMinor,
    })),
    discountMinor: totals.discountMinor,
    subtotalMinor: totals.subtotalMinor,
    taxTotalMinor: totals.taxTotalMinor,
    cgstMinor: totals.cgstMinor,
    sgstMinor: totals.sgstMinor,
    igstMinor: totals.igstMinor,
    totalMinor: totals.totalMinor,
    amountPaidMinor: 0,
    balanceDueMinor: totals.totalMinor,
    notes: data.notes?.trim(),
    createdBy: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
  });

  await LeadActivity.create({
    businessId: bId,
    customerId: customer._id,
    type: "INVOICE",
    title: `Invoice ${invoice.invoiceNumber} created`,
    actorId: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
  });

  if (invoice.status === "SENT" && customer.email) {
    const html = await renderEmailTemplate(
      PurchaseInvoiceEmail({
        customerName: customer.name,
        businessName: business.name,
        invoiceNumber: invoice.invoiceNumber,
        statusLabel: "Invoice Issued",
        items: invoice.items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          totalFormatted: formatMoney(item.totalMinor, invoice.currency),
        })),
        subtotalFormatted: formatMoney(invoice.subtotalMinor, invoice.currency),
        taxFormatted: formatMoney(invoice.taxTotalMinor, invoice.currency),
        totalFormatted: formatMoney(invoice.totalMinor, invoice.currency),
        balanceFormatted: formatMoney(invoice.balanceDueMinor, invoice.currency),
        supportEmail: business.email || process.env.GMAIL_USER || "support@startify.in",
      })
    );
    await sendTransactionalEmail({
      businessId,
      to: customer.email,
      type: "INVOICE_SENT",
      subject: `Invoice ${invoice.invoiceNumber} from ${business.name}`,
      html,
      idempotencyKey: `invoice-sent-${invoice._id.toString()}`,
    });
  }

  return { ...invoice.toObject(), id: invoice._id.toString() };
}

export async function updateInvoice(
  businessId: string,
  invoiceId: string,
  actorId: string,
  updates: {
    status?: "DRAFT" | "SENT" | "PARTIALLY_PAID" | "PAID" | "OVERDUE" | "CANCELLED";
    gstType?: GstType;
    dueDate?: string;
    items?: RawInvoiceItemInput[];
    discountMinor?: number;
    notes?: string;
  }
) {
  await connectDB();
  if (!Types.ObjectId.isValid(invoiceId)) {
    throw new AppError("INVALID_ID", "Invalid invoice ID.", 400);
  }
  const bId = new Types.ObjectId(businessId);
  const invoice = await Invoice.findOne({ _id: new Types.ObjectId(invoiceId), businessId: bId });
  if (!invoice) {
    throw new AppError("NOT_FOUND", "Invoice not found.", 404);
  }

  if (updates.items && invoice.status !== "DRAFT") {
    throw new AppError("FORBIDDEN", "Only DRAFT invoices can have line items edited.", 400);
  }

  if (updates.items || updates.discountMinor !== undefined || updates.gstType) {
    const gstType = updates.gstType ?? invoice.gstType;
    const rawItems =
      updates.items ??
      invoice.items.map((i) => ({
        serviceId: i.serviceId?.toString(),
        name: i.name,
        description: i.description,
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor,
        taxRateBps: i.taxRateBps,
      }));
    const totals = calculateInvoiceTotals(
      rawItems,
      updates.discountMinor ?? invoice.discountMinor,
      gstType
    );

    invoice.gstType = gstType;
    invoice.items = totals.items.map((item) => ({
      serviceId:
        item.serviceId && Types.ObjectId.isValid(item.serviceId)
          ? new Types.ObjectId(item.serviceId)
          : undefined,
      name: item.name,
      description: item.description,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      taxRateBps: item.taxRateBps,
      lineSubtotalMinor: item.lineSubtotalMinor,
      taxAmountMinor: item.taxAmountMinor,
      totalMinor: item.totalMinor,
    }));
    invoice.discountMinor = totals.discountMinor;
    invoice.subtotalMinor = totals.subtotalMinor;
    invoice.taxTotalMinor = totals.taxTotalMinor;
    invoice.cgstMinor = totals.cgstMinor;
    invoice.sgstMinor = totals.sgstMinor;
    invoice.igstMinor = totals.igstMinor;
    invoice.totalMinor = totals.totalMinor;
    invoice.balanceDueMinor = Math.max(0, totals.totalMinor - invoice.amountPaidMinor);
  }

  if (updates.status) invoice.status = updates.status;
  if (updates.dueDate) invoice.dueDate = new Date(updates.dueDate);
  if (updates.notes !== undefined) invoice.notes = updates.notes;

  await invoice.save();
  await recordAuditLog({
    businessId,
    actorId,
    action: "INVOICE_UPDATED",
    resourceType: "Invoice",
    resourceId: invoiceId,
  });

  return { ...invoice.toObject(), id: invoice._id.toString() };
}

export async function deleteDraftInvoice(businessId: string, invoiceId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(invoiceId)) {
    throw new AppError("INVALID_ID", "Invalid invoice ID.", 400);
  }
  const invoice = await Invoice.findOne({
    _id: new Types.ObjectId(invoiceId),
    businessId: new Types.ObjectId(businessId),
  }).select("status");

  if (!invoice) throw new AppError("NOT_FOUND", "Invoice not found.", 404);
  if (invoice.status !== "DRAFT") {
    throw new AppError("FORBIDDEN", "Only DRAFT invoices can be deleted.", 400);
  }

  await Invoice.deleteOne({ _id: invoice._id });
  return { deleted: true };
}

export async function listPayments(params: {
  businessId: string;
  flow?: "BUSINESS_CUSTOMER" | "SAAS_SUBSCRIPTION";
  page?: number;
  limit?: number;
}) {
  await connectDB();
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {
    businessId: new Types.ObjectId(params.businessId),
  };
  if (params.flow) filter.flow = params.flow;

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .populate("invoiceId", "invoiceNumber customerSnapshot")
      .sort({ paidAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Payment.countDocuments(filter),
  ]);

  return {
    items: items.map((p) => ({ ...p, id: p._id.toString() })),
    total,
    page,
    limit,
  };
}

export async function recordCustomerPayment(
  businessId: string,
  actorId: string,
  data: {
    invoiceId: string;
    amountMinor: number;
    method: "CASH" | "UPI" | "CARD" | "BANK_TRANSFER" | "RAZORPAY";
    reference?: string;
    notes?: string;
    paidAt?: string;
  }
) {
  await connectDB();
  if (!Types.ObjectId.isValid(data.invoiceId)) {
    throw new AppError("INVALID_ID", "Invalid invoice ID.", 400);
  }
  const bId = new Types.ObjectId(businessId);
  const invoice = await Invoice.findOne({
    _id: new Types.ObjectId(data.invoiceId),
    businessId: bId,
  });

  if (!invoice) throw new AppError("NOT_FOUND", "Invoice not found.", 404);
  if (invoice.status === "CANCELLED") {
    throw new AppError("INVALID_STATE", "Cannot record payment for a cancelled invoice.", 400);
  }
  if (invoice.balanceDueMinor <= 0) {
    throw new AppError("ALREADY_PAID", "This invoice is already paid in full.", 400);
  }
  if (data.amountMinor > invoice.balanceDueMinor) {
    throw new AppError(
      "OVERPAYMENT",
      "Payment amount exceeds remaining invoice balance.",
      400
    );
  }

  const payment = await Payment.create({
    businessId: bId,
    invoiceId: invoice._id,
    flow: "BUSINESS_CUSTOMER",
    amountMinor: data.amountMinor,
    currency: invoice.currency,
    method: data.method,
    status: "CAPTURED",
    paidAt: data.paidAt ? new Date(data.paidAt) : new Date(),
    reference: data.reference?.trim(),
    notes: data.notes?.trim(),
    recordedBy: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
  });

  invoice.amountPaidMinor += data.amountMinor;
  invoice.balanceDueMinor = Math.max(0, invoice.totalMinor - invoice.amountPaidMinor);
  invoice.status = invoice.balanceDueMinor === 0 ? "PAID" : "PARTIALLY_PAID";
  await invoice.save();

  await Customer.updateOne(
    { _id: invoice.customerId, businessId: bId },
    { $inc: { totalSpentMinor: data.amountMinor } }
  );

  if (invoice.customerSnapshot?.email) {
    const html = await renderEmailTemplate(
      PurchaseInvoiceEmail({
        customerName: invoice.customerSnapshot.name,
        businessName: invoice.businessSnapshot.name,
        invoiceNumber: invoice.invoiceNumber,
        statusLabel: invoice.status === "PAID" ? "Paid in Full" : "Payment Received",
        items: invoice.items.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          totalFormatted: formatMoney(item.totalMinor, invoice.currency),
        })),
        subtotalFormatted: formatMoney(invoice.subtotalMinor, invoice.currency),
        taxFormatted: formatMoney(invoice.taxTotalMinor, invoice.currency),
        totalFormatted: formatMoney(invoice.totalMinor, invoice.currency),
        paidFormatted: formatMoney(invoice.amountPaidMinor, invoice.currency),
        balanceFormatted: formatMoney(invoice.balanceDueMinor, invoice.currency),
        supportEmail: invoice.businessSnapshot.email || process.env.GMAIL_USER || "support@startify.in",
      })
    );
    await sendTransactionalEmail({
      businessId,
      to: invoice.customerSnapshot.email,
      type: "PAYMENT_RECEIPT",
      subject: `Payment Receipt for ${invoice.invoiceNumber}`,
      html,
      idempotencyKey: `payment-receipt-${payment._id.toString()}`,
    });
  }

  return {
    payment: { ...payment.toObject(), id: payment._id.toString() },
    invoice: { ...invoice.toObject(), id: invoice._id.toString() },
  };
}
