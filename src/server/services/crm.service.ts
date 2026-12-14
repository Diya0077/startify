import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import {
  Booking,
  CourseEnrollment,
  CoursePurchase,
  Customer,
  Invoice,
  Lead,
  LeadActivity,
  LearnerProfile,
  User,
  Website,
  type LeadStatus,
} from "@/server/models";
import { AppError } from "@/server/security/http";
import { assertPlanLimit } from "./entitlement.service";
import { recordAuditLog } from "./audit.service";

/**
 * Ensures an enrolled Startify Learn student is represented as a Customer
 * in the creator business's CRM & Invoice directory without plan-limit gating.
 */
export async function syncLearnerToCustomer(params: {
  businessId: string;
  learnerUserId: string;
  addedSpentMinor?: number;
  courseTitle?: string;
}) {
  await connectDB();
  if (!Types.ObjectId.isValid(params.businessId) || !Types.ObjectId.isValid(params.learnerUserId)) {
    return null;
  }

  const bId = new Types.ObjectId(params.businessId);
  const uId = new Types.ObjectId(params.learnerUserId);

  const [user, profile] = await Promise.all([
    User.findById(uId).select("name email").lean(),
    LearnerProfile.findOne({ userId: uId }).select("phone").lean(),
  ]);

  if (!user?.email) return null;
  const cleanEmail = user.email.trim().toLowerCase();
  const addedSpent =
    typeof params.addedSpentMinor === "number" && params.addedSpentMinor > 0
      ? Math.round(params.addedSpentMinor)
      : 0;

  const setOnInsert: Record<string, unknown> = {
    businessId: bId,
    name: user.name?.trim() || cleanEmail,
    email: cleanEmail,
    ...(profile?.phone ? { phone: profile.phone } : {}),
    source: "STARTIFY_LEARN",
    notes: params.courseTitle
      ? `Enrolled in course: ${params.courseTitle}`
      : "Enrolled via Startify Learn",
    totalBookings: 0,
    ...(addedSpent === 0 ? { totalSpentMinor: 0 } : {}),
  };

  const updateDoc: Record<string, unknown> = {
    $setOnInsert: setOnInsert,
    $addToSet: {
      tags: { $each: ["Startify Learn", "Course Student"] },
    },
    $set: {
      lastVisitAt: new Date(),
    },
  };

  if (addedSpent > 0) {
    updateDoc.$inc = { totalSpentMinor: addedSpent };
  }

  const customer = await Customer.findOneAndUpdate(
    { businessId: bId, email: cleanEmail },
    updateDoc,
    { upsert: true, returnDocument: "after" }
  ).lean();

  return customer ? { ...customer, id: customer._id.toString() } : null;
}

/**
 * Idempotently backfills existing active/completed Startify Learn course students
 * into the business's Customer directory so they appear in Students and Invoices.
 */
export async function syncBusinessLearnersToCustomers(businessId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(businessId)) return;
  const bId = new Types.ObjectId(businessId);

  const enrollments = await CourseEnrollment.find({
    businessId: bId,
    status: { $in: ["ACTIVE", "COMPLETED"] },
  })
    .select("learnerUserId enrolledAt createdAt")
    .lean();

  if (enrollments.length === 0) return;

  const learnerIds = Array.from(
    new Set(enrollments.map((e) => e.learnerUserId.toString()))
  ).map((id) => new Types.ObjectId(id));

  const [users, profiles, paidPurchases, existingCustomers] = await Promise.all([
    User.find({ _id: { $in: learnerIds } }).select("_id name email").lean(),
    LearnerProfile.find({ userId: { $in: learnerIds } }).select("userId phone").lean(),
    CoursePurchase.find({
      businessId: bId,
      learnerUserId: { $in: learnerIds },
      status: "PAID",
    })
      .select("learnerUserId amountMinor")
      .lean(),
    Customer.find({ businessId: bId, email: { $exists: true, $ne: null } })
      .select("email")
      .lean(),
  ]);

  const existingEmails = new Set(
    existingCustomers
      .map((c) => c.email?.trim().toLowerCase())
      .filter((email): email is string => Boolean(email))
  );

  const profilePhoneMap = new Map(
    profiles.map((p) => [p.userId.toString(), p.phone])
  );
  const spentByLearner = new Map<string, number>();
  for (const purchase of paidPurchases) {
    const key = purchase.learnerUserId.toString();
    spentByLearner.set(key, (spentByLearner.get(key) ?? 0) + (purchase.amountMinor ?? 0));
  }
  const latestEnrolledMap = new Map<string, Date>();
  for (const enr of enrollments) {
    const key = enr.learnerUserId.toString();
    const dt = enr.enrolledAt ?? enr.createdAt ?? new Date();
    const prev = latestEnrolledMap.get(key);
    if (!prev || dt > prev) latestEnrolledMap.set(key, dt);
  }

  for (const user of users) {
    const cleanEmail = user.email?.trim().toLowerCase();
    if (!cleanEmail || existingEmails.has(cleanEmail)) continue;
    existingEmails.add(cleanEmail);

    const key = user._id.toString();
    const spentMinor = spentByLearner.get(key) ?? 0;
    await Customer.findOneAndUpdate(
      { businessId: bId, email: cleanEmail },
      {
        $setOnInsert: {
          businessId: bId,
          name: user.name?.trim() || cleanEmail,
          email: cleanEmail,
          ...(profilePhoneMap.get(key) ? { phone: profilePhoneMap.get(key) } : {}),
          source: "STARTIFY_LEARN",
          tags: ["Startify Learn", "Course Student"],
          notes: "Enrolled via Startify Learn",
          totalBookings: 0,
          totalSpentMinor: spentMinor,
          lastVisitAt: latestEnrolledMap.get(key) ?? new Date(),
        },
      },
      { upsert: true }
    );
  }
}

export async function listCustomers(params: {
  businessId: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  await connectDB();
  const bId = new Types.ObjectId(params.businessId);
  const { backfillCourseInvoices } = await import("./billing.service");
  await Promise.all([
    syncBusinessLearnersToCustomers(params.businessId),
    backfillCourseInvoices({ businessId: params.businessId }),
  ]);
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {
    businessId: bId,
  };

  if (params.search && params.search.trim().length > 0) {
    const q = params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(q, "i");
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }, { company: regex }];
  }

  const [items, total, website] = await Promise.all([
    Customer.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Customer.countDocuments(filter),
    Website.findOne({ businessId: bId }).select("theme.primaryColor branding.logoUrl").lean(),
  ]);

  const invoices =
    items.length > 0
      ? await Invoice.find({
          businessId: bId,
          customerId: { $in: items.map((c) => c._id) },
        })
          .sort({ issueDate: -1, createdAt: -1 })
          .lean()
      : [];

  const invoicesByCustomer = new Map<string, typeof invoices>();
  for (const inv of invoices) {
    const cKey = inv.customerId.toString();
    const list = invoicesByCustomer.get(cKey) ?? [];
    list.push(inv);
    invoicesByCustomer.set(cKey, list);
  }

  return {
    items: items.map((c) => ({
      ...c,
      id: c._id.toString(),
      invoices: (invoicesByCustomer.get(c._id.toString()) ?? []).map((inv) => ({
        ...inv,
        id: inv._id.toString(),
        issueDate: inv.issueDate.toISOString(),
        dueDate: inv.dueDate.toISOString(),
      })),
    })),
    ownerBrandTheme: {
      primaryColor: website?.theme?.primaryColor || "#2563eb",
      logoUrl: website?.branding?.logoUrl,
    },
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getCustomerDetail(businessId: string, customerId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError("INVALID_ID", "Invalid customer ID.", 400);
  }
  const { backfillCourseInvoices } = await import("./billing.service");
  await backfillCourseInvoices({ businessId });
  const bId = new Types.ObjectId(businessId);
  const cId = new Types.ObjectId(customerId);

  const customer = await Customer.findOne({ _id: cId, businessId: bId }).lean();
  if (!customer) {
    throw new AppError("NOT_FOUND", "Customer not found.", 404);
  }

  const [bookings, invoices, activities] = await Promise.all([
    Booking.find({ businessId: bId, customerId: cId })
      .populate("serviceId", "name durationMinutes priceMinor")
      .populate("staffId", "name")
      .sort({ startTime: -1 })
      .limit(20)
      .lean(),
    Invoice.find({ businessId: bId, customerId: cId })
      .sort({ issueDate: -1, createdAt: -1 })
      .limit(20)
      .lean(),
    LeadActivity.find({ businessId: bId, customerId: cId })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
  ]);

  return {
    customer: { ...customer, id: customer._id.toString() },
    bookings: bookings.map((b) => ({ ...b, id: b._id.toString() })),
    invoices: invoices.map((i) => ({
      ...i,
      id: i._id.toString(),
      issueDate: i.issueDate.toISOString(),
      dueDate: i.dueDate.toISOString(),
    })),
    activities: activities.map((a) => ({ ...a, id: a._id.toString() })),
  };
}

export async function createCustomer(
  businessId: string,
  actorId: string,
  data: {
    name: string;
    email?: string;
    phone?: string;
    company?: string;
    address?: string;
    gstin?: string;
    tags?: string[];
    notes?: string;
    source?: string;
  }
) {
  await connectDB();
  await assertPlanLimit(businessId, "customers");
  const bId = new Types.ObjectId(businessId);

  const cleanEmail = data.email?.trim().toLowerCase() || undefined;
  const cleanPhone = data.phone?.trim() || undefined;

  if (cleanEmail) {
    const dup = await Customer.findOne({ businessId: bId, email: cleanEmail }).select("_id").lean();
    if (dup) {
      throw new AppError("DUPLICATE_CUSTOMER", "A customer with this email already exists.", 409);
    }
  }

  const customer = await Customer.create({
    businessId: bId,
    name: data.name.trim(),
    email: cleanEmail,
    phone: cleanPhone,
    company: data.company?.trim(),
    address: data.address?.trim(),
    gstin: data.gstin?.trim().toUpperCase(),
    tags: data.tags ?? [],
    notes: data.notes?.trim(),
    source: data.source || "MANUAL",
    createdBy: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
  });

  await LeadActivity.create({
    businessId: bId,
    customerId: customer._id,
    type: "NOTE",
    title: "Customer created",
    actorId: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
  });

  return { ...customer.toObject(), id: customer._id.toString() };
}

export async function updateCustomer(
  businessId: string,
  customerId: string,
  actorId: string,
  updates: Record<string, unknown>
) {
  await connectDB();
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError("INVALID_ID", "Invalid customer ID.", 400);
  }

  const customer = await Customer.findOneAndUpdate(
    { _id: new Types.ObjectId(customerId), businessId: new Types.ObjectId(businessId) },
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!customer) {
    throw new AppError("NOT_FOUND", "Customer not found.", 404);
  }

  await recordAuditLog({
    businessId,
    actorId,
    action: "CUSTOMER_UPDATED",
    resourceType: "Customer",
    resourceId: customerId,
  });

  return { ...customer, id: customer._id.toString() };
}

export async function deleteCustomer(businessId: string, customerId: string, actorId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(customerId)) {
    throw new AppError("INVALID_ID", "Invalid customer ID.", 400);
  }

  const deleted = await Customer.findOneAndDelete({
    _id: new Types.ObjectId(customerId),
    businessId: new Types.ObjectId(businessId),
  }).lean();

  if (!deleted) {
    throw new AppError("NOT_FOUND", "Customer not found.", 404);
  }

  await recordAuditLog({
    businessId,
    actorId,
    action: "CUSTOMER_DELETED",
    resourceType: "Customer",
    resourceId: customerId,
  });

  return { deleted: true };
}

export async function addCustomerActivity(params: {
  businessId: string;
  customerId: string;
  actorId: string;
  type: "NOTE" | "CALL" | "EMAIL" | "STATUS_CHANGE";
  title: string;
  description?: string;
}) {
  await connectDB();
  const bId = new Types.ObjectId(params.businessId);
  const cId = new Types.ObjectId(params.customerId);
  const exists = await Customer.exists({ _id: cId, businessId: bId });
  if (!exists) {
    throw new AppError("NOT_FOUND", "Customer not found.", 404);
  }

  const activity = await LeadActivity.create({
    businessId: bId,
    customerId: cId,
    type: params.type,
    title: params.title,
    description: params.description,
    actorId: Types.ObjectId.isValid(params.actorId) ? new Types.ObjectId(params.actorId) : undefined,
  });

  return { ...activity.toObject(), id: activity._id.toString() };
}

export async function listLeads(params: {
  businessId: string;
  search?: string;
  status?: LeadStatus;
  source?: string;
  page?: number;
  limit?: number;
}) {
  await connectDB();
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 50));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {
    businessId: new Types.ObjectId(params.businessId),
  };

  if (params.status) filter.status = params.status;
  if (params.source) filter.source = params.source;
  if (params.search && params.search.trim().length > 0) {
    const q = params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(q, "i");
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }, { notes: regex }];
  }

  const [items, total] = await Promise.all([
    Lead.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Lead.countDocuments(filter),
  ]);

  return {
    items: items.map((l) => ({ ...l, id: l._id.toString() })),
    total,
    page,
    limit,
  };
}

export async function createLead(
  businessId: string,
  actorId: string | undefined,
  data: {
    name: string;
    email?: string;
    phone?: string;
    source?: "WEBSITE" | "MANUAL" | "WHATSAPP" | "REFERRAL" | "IMPORT";
    status?: LeadStatus;
    assignedTo?: string;
    followUpDate?: string;
    estimatedValueMinor?: number;
    notes?: string;
  }
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);

  const lead = await Lead.create({
    businessId: bId,
    name: data.name.trim(),
    email: data.email?.trim().toLowerCase() || undefined,
    phone: data.phone?.trim() || undefined,
    source: data.source ?? "MANUAL",
    status: data.status ?? "NEW",
    assignedTo:
      data.assignedTo && Types.ObjectId.isValid(data.assignedTo)
        ? new Types.ObjectId(data.assignedTo)
        : undefined,
    followUpDate: data.followUpDate ? new Date(data.followUpDate) : undefined,
    estimatedValueMinor: data.estimatedValueMinor ?? 0,
    notes: data.notes?.trim(),
  });

  await LeadActivity.create({
    businessId: bId,
    leadId: lead._id,
    type: "NOTE",
    title: `Lead captured from ${lead.source}`,
    actorId: actorId && Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
  });

  return { ...lead.toObject(), id: lead._id.toString() };
}

export async function updateLead(
  businessId: string,
  leadId: string,
  actorId: string,
  updates: Record<string, unknown>
) {
  await connectDB();
  if (!Types.ObjectId.isValid(leadId)) {
    throw new AppError("INVALID_ID", "Invalid lead ID.", 400);
  }
  const bId = new Types.ObjectId(businessId);
  const existing = await Lead.findOne({ _id: new Types.ObjectId(leadId), businessId: bId });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Lead not found.", 404);
  }

  const prevStatus = existing.status;

  if (typeof updates.name === "string") existing.name = updates.name.trim();
  if (typeof updates.email === "string") existing.email = updates.email.trim().toLowerCase() || undefined;
  if (typeof updates.phone === "string") existing.phone = updates.phone.trim() || undefined;
  if (typeof updates.source === "string") existing.source = updates.source as typeof existing.source;
  if (typeof updates.status === "string") existing.status = updates.status as LeadStatus;
  if (typeof updates.notes === "string") existing.notes = updates.notes.trim();
  if (typeof updates.estimatedValueMinor === "number") {
    existing.estimatedValueMinor = updates.estimatedValueMinor;
  }
  if (typeof updates.followUpDate === "string") {
    existing.followUpDate = updates.followUpDate ? new Date(updates.followUpDate) : undefined;
  }
  if (typeof updates.assignedTo === "string") {
    existing.assignedTo = Types.ObjectId.isValid(updates.assignedTo)
      ? new Types.ObjectId(updates.assignedTo)
      : undefined;
  }

  await existing.save();

  if (updates.status && updates.status !== prevStatus) {
    await LeadActivity.create({
      businessId: bId,
      leadId: existing._id,
      type: "STATUS_CHANGE",
      title: `Stage changed from ${prevStatus} to ${existing.status}`,
      actorId: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
    });
  }

  return { ...existing.toObject(), id: existing._id.toString() };
}

export async function deleteLead(businessId: string, leadId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(leadId)) {
    throw new AppError("INVALID_ID", "Invalid lead ID.", 400);
  }

  const deleted = await Lead.findOneAndDelete({
    _id: new Types.ObjectId(leadId),
    businessId: new Types.ObjectId(businessId),
  }).lean();

  if (!deleted) {
    throw new AppError("NOT_FOUND", "Lead not found.", 404);
  }

  return { deleted: true };
}

/**
 * Converts a CRM lead into a Customer while preventing duplicate customer creation
 * by matching email or phone within the same businessId.
 */
export async function convertLeadToCustomer(
  businessId: string,
  leadId: string,
  actorId: string
) {
  await connectDB();
  if (!Types.ObjectId.isValid(leadId)) {
    throw new AppError("INVALID_ID", "Invalid lead ID.", 400);
  }

  const bId = new Types.ObjectId(businessId);
  const lead = await Lead.findOne({ _id: new Types.ObjectId(leadId), businessId: bId });
  if (!lead) {
    throw new AppError("NOT_FOUND", "Lead not found.", 404);
  }

  if (lead.convertedCustomerId) {
    const existingCustomer = await Customer.findOne({
      _id: lead.convertedCustomerId,
      businessId: bId,
    }).lean();
    if (existingCustomer) {
      return {
        customer: { ...existingCustomer, id: existingCustomer._id.toString() },
        lead: { ...lead.toObject(), id: lead._id.toString() },
        deduplicated: true,
      };
    }
  }

  const matchOr: Array<Record<string, unknown>> = [];
  if (lead.email) matchOr.push({ email: lead.email.toLowerCase() });
  if (lead.phone) matchOr.push({ phone: lead.phone });

  let customer =
    matchOr.length > 0
      ? await Customer.findOne({ businessId: bId, $or: matchOr })
      : null;

  let deduplicated = false;
  if (!customer) {
    await assertPlanLimit(businessId, "customers");
    customer = await Customer.create({
      businessId: bId,
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      notes: lead.notes,
      source: lead.source,
      createdBy: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
    });
  } else {
    deduplicated = true;
  }

  lead.status = "CONVERTED";
  lead.convertedCustomerId = customer._id;
  lead.convertedAt = new Date();
  await lead.save();

  await LeadActivity.create({
    businessId: bId,
    leadId: lead._id,
    customerId: customer._id,
    type: "CONVERSION",
    title: deduplicated
      ? "Lead linked to existing customer"
      : "Lead converted to new customer",
    actorId: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
  });

  return {
    customer: { ...customer.toObject(), id: customer._id.toString() },
    lead: { ...lead.toObject(), id: lead._id.toString() },
    deduplicated,
  };
}
