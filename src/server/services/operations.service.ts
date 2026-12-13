import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import {
  Booking,
  Business,
  Customer,
  LeadActivity,
  Service,
  Staff,
  type BookingStatus,
} from "@/server/models";
import { AppError } from "@/server/security/http";
import { assertPlanLimit } from "./entitlement.service";
import { sendTransactionalEmail } from "./notification.service";

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function getLocalDateParts(date: Date, timezone: string): {
  dateStr: string;
  dayOfWeek: number;
  minutesOfDay: number;
} {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      weekday: "short",
    });
    const parts = formatter.formatToParts(date);
    const map = new Map(parts.map((p) => [p.type, p.value]));
    const year = map.get("year") ?? "1970";
    const month = map.get("month") ?? "01";
    const day = map.get("day") ?? "01";
    const hour = Number(map.get("hour") ?? "0") % 24;
    const minute = Number(map.get("minute") ?? "0");
    const weekdayStr = map.get("weekday") ?? "Mon";
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    return {
      dateStr: `${year}-${month}-${day}`,
      dayOfWeek: weekdayMap[weekdayStr] ?? date.getUTCDay(),
      minutesOfDay: hour * 60 + minute,
    };
  } catch {
    const iso = date.toISOString();
    return {
      dateStr: iso.slice(0, 10),
      dayOfWeek: date.getUTCDay(),
      minutesOfDay: date.getUTCHours() * 60 + date.getUTCMinutes(),
    };
  }
}

export async function listServices(businessId: string) {
  await connectDB();
  const services = await Service.find({ businessId: new Types.ObjectId(businessId) })
    .populate("assignedStaffIds", "name roleTitle")
    .sort({ category: 1, name: 1 })
    .lean();

  return services.map((s) => ({ ...s, id: s._id.toString() }));
}

export async function createService(
  businessId: string,
  data: {
    name: string;
    description?: string;
    priceMinor: number;
    pricingType?: "ONE_TIME" | "SUBSCRIPTION" | "FREE";
    billingInterval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
    durationMinutes: number;
    category: string;
    image?: string;
    level?: string;
    instructorName?: string;
    highlights?: string[];
    curriculum?: Array<{ title: string; duration?: string; description?: string }>;
    pricingTiers?: Array<{
      name: string;
      priceMinor: number;
      billingType: "ONE_TIME" | "SUBSCRIPTION";
      interval?: "MONTHLY" | "QUARTERLY" | "YEARLY";
      badge?: string;
      features: string[];
    }>;
    isAvailable?: boolean;
    assignedStaffIds?: string[];
    taxRateBps?: number;
  }
) {
  await connectDB();
  const service = await Service.create({
    businessId: new Types.ObjectId(businessId),
    name: data.name.trim(),
    description: data.description?.trim(),
    priceMinor: data.priceMinor,
    pricingType: data.pricingType ?? "ONE_TIME",
    billingInterval: data.billingInterval,
    durationMinutes: data.durationMinutes,
    category: data.category.trim(),
    image: data.image?.trim(),
    level: data.level?.trim(),
    instructorName: data.instructorName?.trim(),
    highlights: data.highlights ?? [],
    curriculum: data.curriculum ?? [],
    pricingTiers: data.pricingTiers ?? [],
    isAvailable: data.isAvailable ?? true,
    assignedStaffIds: (data.assignedStaffIds ?? [])
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id)),
    taxRateBps: data.taxRateBps ?? 1800,
  });
  return { ...service.toObject(), id: service._id.toString() };
}

export async function updateService(
  businessId: string,
  serviceId: string,
  updates: Record<string, unknown>
) {
  await connectDB();
  if (!Types.ObjectId.isValid(serviceId)) {
    throw new AppError("INVALID_ID", "Invalid service ID.", 400);
  }
  const cleanUpdates = { ...updates };
  if (Array.isArray(cleanUpdates.assignedStaffIds)) {
    cleanUpdates.assignedStaffIds = (cleanUpdates.assignedStaffIds as string[])
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));
  }

  const service = await Service.findOneAndUpdate(
    { _id: new Types.ObjectId(serviceId), businessId: new Types.ObjectId(businessId) },
    { $set: cleanUpdates },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!service) {
    throw new AppError("NOT_FOUND", "Service not found.", 404);
  }
  return { ...service, id: service._id.toString() };
}

export async function deleteService(businessId: string, serviceId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(serviceId)) {
    throw new AppError("INVALID_ID", "Invalid service ID.", 400);
  }
  const deleted = await Service.findOneAndDelete({
    _id: new Types.ObjectId(serviceId),
    businessId: new Types.ObjectId(businessId),
  }).lean();
  if (!deleted) {
    throw new AppError("NOT_FOUND", "Service not found.", 404);
  }
  return { deleted: true };
}

export async function listStaff(businessId: string) {
  await connectDB();
  const staff = await Staff.find({ businessId: new Types.ObjectId(businessId) })
    .sort({ isActive: -1, name: 1 })
    .lean();
  return staff.map((s) => ({ ...s, id: s._id.toString() }));
}

export async function createStaff(
  businessId: string,
  data: {
    name: string;
    email?: string;
    phone?: string;
    roleTitle?: string;
    avatar?: string;
    bio?: string;
    specialties?: string[];
    isActive?: boolean;
    availability?: Array<{
      dayOfWeek: number;
      isAvailable: boolean;
      startTime: string;
      endTime: string;
      breakStart?: string;
      breakEnd?: string;
    }>;
  }
) {
  await connectDB();
  const staff = await Staff.create({
    businessId: new Types.ObjectId(businessId),
    name: data.name.trim(),
    email: data.email?.trim().toLowerCase() || undefined,
    phone: data.phone?.trim(),
    roleTitle: data.roleTitle?.trim() || "Specialist",
    avatar: data.avatar?.trim(),
    bio: data.bio?.trim(),
    specialties: data.specialties ?? [],
    isActive: data.isActive ?? true,
    ...(data.availability ? { availability: data.availability } : {}),
  });
  return { ...staff.toObject(), id: staff._id.toString() };
}

export async function updateStaff(
  businessId: string,
  staffId: string,
  updates: Record<string, unknown>
) {
  await connectDB();
  if (!Types.ObjectId.isValid(staffId)) {
    throw new AppError("INVALID_ID", "Invalid staff ID.", 400);
  }
  const staff = await Staff.findOneAndUpdate(
    { _id: new Types.ObjectId(staffId), businessId: new Types.ObjectId(businessId) },
    { $set: updates },
    { returnDocument: "after", runValidators: true }
  ).lean();

  if (!staff) {
    throw new AppError("NOT_FOUND", "Staff member not found.", 404);
  }
  return { ...staff, id: staff._id.toString() };
}

export async function deleteStaff(businessId: string, staffId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(staffId)) {
    throw new AppError("INVALID_ID", "Invalid staff ID.", 400);
  }
  const deleted = await Staff.findOneAndDelete({
    _id: new Types.ObjectId(staffId),
    businessId: new Types.ObjectId(businessId),
  }).lean();
  if (!deleted) {
    throw new AppError("NOT_FOUND", "Staff member not found.", 404);
  }
  return { deleted: true };
}

export async function getAvailableSlots(params: {
  businessId: string;
  date: string; // YYYY-MM-DD
  serviceId: string;
  staffId?: string;
}) {
  await connectDB();
  const bId = new Types.ObjectId(params.businessId);
  const [business, service] = await Promise.all([
    Business.findById(bId).select("timezone workingHours holidays settings").lean(),
    Service.findOne({ _id: new Types.ObjectId(params.serviceId), businessId: bId }).lean(),
  ]);

  if (!business || !service) {
    throw new AppError("NOT_FOUND", "Business or service not found.", 404);
  }

  const holiday = (business.holidays ?? []).find((h) => h.date === params.date);
  if (holiday) {
    return { slots: [], closedReason: `Closed for ${holiday.name}` };
  }

  const dayDate = new Date(`${params.date}T00:00:00.000Z`);
  const dayOfWeek = dayDate.getUTCDay();
  const wh = (business.workingHours ?? []).find((w) => w.dayOfWeek === dayOfWeek);
  if (wh && !wh.isOpen) {
    return { slots: [], closedReason: "Business is closed on this day" };
  }

  const openMinutes = parseTimeToMinutes(wh?.openTime ?? "09:00");
  const closeMinutes = parseTimeToMinutes(wh?.closeTime ?? "20:00");
  const duration = service.durationMinutes;
  const buffer = business.settings?.bookingBufferMinutes ?? 10;

  let staffScheduleStart = openMinutes;
  let staffScheduleEnd = closeMinutes;
  let breakStartMin: number | null = null;
  let breakEndMin: number | null = null;

  if (params.staffId && Types.ObjectId.isValid(params.staffId)) {
    const staff = await Staff.findOne({
      _id: new Types.ObjectId(params.staffId),
      businessId: bId,
      isActive: true,
    }).lean();

    if (!staff) {
      throw new AppError("NOT_FOUND", "Staff member not found or inactive.", 404);
    }

    const sDay = (staff.availability ?? []).find((a) => a.dayOfWeek === dayOfWeek);
    if (sDay) {
      if (!sDay.isAvailable) {
        return { slots: [], closedReason: `${staff.name} is not available on this day` };
      }
      staffScheduleStart = Math.max(openMinutes, parseTimeToMinutes(sDay.startTime));
      staffScheduleEnd = Math.min(closeMinutes, parseTimeToMinutes(sDay.endTime));
      if (sDay.breakStart && sDay.breakEnd) {
        breakStartMin = parseTimeToMinutes(sDay.breakStart);
        breakEndMin = parseTimeToMinutes(sDay.breakEnd);
      }
    }
  }

  const dayStartUtc = new Date(`${params.date}T00:00:00.000Z`);
  const dayEndUtc = new Date(dayStartUtc.getTime() + 48 * 60 * 60 * 1000);
  const queryStartUtc = new Date(dayStartUtc.getTime() - 24 * 60 * 60 * 1000);

  const existingBookings = await Booking.find({
    businessId: bId,
    ...(params.staffId && Types.ObjectId.isValid(params.staffId)
      ? { staffId: new Types.ObjectId(params.staffId) }
      : {}),
    status: { $in: ["PENDING", "CONFIRMED"] },
    startTime: { $lt: dayEndUtc },
    bufferEndTime: { $gt: queryStartUtc },
  })
    .select("startTime bufferEndTime")
    .lean();

  const slots: Array<{ time: string; startIso: string; endIso: string }> = [];
  const step = 30;

  for (let m = staffScheduleStart; m + duration <= staffScheduleEnd; m += step) {
    const slotEnd = m + duration;
    const slotBufferEnd = slotEnd + buffer;

    if (
      breakStartMin !== null &&
      breakEndMin !== null &&
      m < breakEndMin &&
      slotEnd > breakStartMin
    ) {
      continue;
    }

    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const mm = String(m % 60).padStart(2, "0");
    // Construct UTC timestamp representing local time in business timezone (offset-aware for Asia/Kolkata or ISO)
    const offsetMinutes = business.timezone === "Asia/Kolkata" ? 330 : 0;
    const utcMs =
      Date.UTC(
        Number(params.date.slice(0, 4)),
        Number(params.date.slice(5, 7)) - 1,
        Number(params.date.slice(8, 10)),
        Math.floor(m / 60),
        m % 60
      ) -
      offsetMinutes * 60 * 1000;
    const slotStartDate = new Date(utcMs);
    const slotEndDate = new Date(utcMs + duration * 60 * 1000);
    const slotBufferEndDate = new Date(utcMs + (slotBufferEnd - m) * 60 * 1000);

    const hasConflict = existingBookings.some(
      (b) => slotStartDate < b.bufferEndTime && slotBufferEndDate > b.startTime
    );

    if (!hasConflict) {
      slots.push({
        time: `${hh}:${mm}`,
        startIso: slotStartDate.toISOString(),
        endIso: slotEndDate.toISOString(),
      });
    }
  }

  return { slots, closedReason: null };
}

export async function listBookings(params: {
  businessId: string;
  from?: Date;
  to?: Date;
  status?: BookingStatus;
  staffId?: string;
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
  if (params.staffId && Types.ObjectId.isValid(params.staffId)) {
    filter.staffId = new Types.ObjectId(params.staffId);
  }
  if (params.from || params.to) {
    const range: Record<string, Date> = {};
    if (params.from) range.$gte = params.from;
    if (params.to) range.$lte = params.to;
    filter.startTime = range;
  }

  const [items, total] = await Promise.all([
    Booking.find(filter)
      .populate("customerId", "name email phone")
      .populate("serviceId", "name durationMinutes priceMinor category")
      .populate("staffId", "name roleTitle")
      .sort({ startTime: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  return {
    items: items.map((b) => ({ ...b, id: b._id.toString() })),
    total,
    page,
    limit,
  };
}

function validateScheduleConstraints(params: {
  startTime: Date;
  durationMinutes: number;
  timezone: string;
  workingHours: Array<{ dayOfWeek: number; isOpen: boolean; openTime: string; closeTime: string }>;
  holidays: Array<{ date: string; name: string }>;
  staff?: {
    name: string;
    isActive: boolean;
    availability: Array<{
      dayOfWeek: number;
      isAvailable: boolean;
      startTime: string;
      endTime: string;
      breakStart?: string;
      breakEnd?: string;
    }>;
  } | null;
}) {
  const { dateStr, dayOfWeek, minutesOfDay } = getLocalDateParts(
    params.startTime,
    params.timezone
  );

  const holiday = params.holidays.find((h) => h.date === dateStr);
  if (holiday) {
    throw new AppError("HOLIDAY_CLOSED", `Business is closed on ${dateStr} (${holiday.name}).`, 400);
  }

  const endMinutes = minutesOfDay + params.durationMinutes;
  const wh = params.workingHours.find((w) => w.dayOfWeek === dayOfWeek);
  if (wh) {
    if (!wh.isOpen) {
      throw new AppError("BUSINESS_CLOSED", "Business is closed on the selected day.", 400);
    }
    const openMin = parseTimeToMinutes(wh.openTime);
    const closeMin = parseTimeToMinutes(wh.closeTime);
    if (minutesOfDay < openMin || endMinutes > closeMin) {
      throw new AppError(
        "OUTSIDE_WORKING_HOURS",
        `Appointment must fall within business hours (${wh.openTime}–${wh.closeTime}).`,
        400
      );
    }
  }

  if (params.staff) {
    if (!params.staff.isActive) {
      throw new AppError("STAFF_INACTIVE", "Selected staff member is inactive.", 400);
    }
    const sDay = params.staff.availability.find((a) => a.dayOfWeek === dayOfWeek);
    if (sDay) {
      if (!sDay.isAvailable) {
        throw new AppError(
          "STAFF_UNAVAILABLE",
          `${params.staff.name} is not scheduled to work on this day.`,
          400
        );
      }
      const sOpen = parseTimeToMinutes(sDay.startTime);
      const sClose = parseTimeToMinutes(sDay.endTime);
      if (minutesOfDay < sOpen || endMinutes > sClose) {
        throw new AppError(
          "STAFF_OUTSIDE_HOURS",
          `${params.staff.name} works ${sDay.startTime}–${sDay.endTime} on this day.`,
          400
        );
      }
      if (sDay.breakStart && sDay.breakEnd) {
        const bStart = parseTimeToMinutes(sDay.breakStart);
        const bEnd = parseTimeToMinutes(sDay.breakEnd);
        if (minutesOfDay < bEnd && endMinutes > bStart) {
          throw new AppError(
            "STAFF_ON_BREAK",
            `${params.staff.name} has a scheduled break (${sDay.breakStart}–${sDay.breakEnd}).`,
            400
          );
        }
      }
    }
  }
}

export async function createBooking(
  businessId: string,
  actorId: string,
  data: {
    customerId: string;
    serviceId: string;
    staffId?: string;
    startTime: string;
    status?: BookingStatus;
    notes?: string;
    source?: "DASHBOARD" | "WEBSITE" | "WHATSAPP";
  }
) {
  await connectDB();
  await assertPlanLimit(businessId, "bookings");

  const bId = new Types.ObjectId(businessId);
  if (!Types.ObjectId.isValid(data.customerId) || !Types.ObjectId.isValid(data.serviceId)) {
    throw new AppError("INVALID_ID", "Invalid customer or service identifier.", 400);
  }

  const [business, customer, service, staff] = await Promise.all([
    Business.findById(bId).select("name timezone workingHours holidays settings").lean(),
    Customer.findOne({ _id: new Types.ObjectId(data.customerId), businessId: bId }).lean(),
    Service.findOne({ _id: new Types.ObjectId(data.serviceId), businessId: bId }).lean(),
    data.staffId && Types.ObjectId.isValid(data.staffId)
      ? Staff.findOne({ _id: new Types.ObjectId(data.staffId), businessId: bId }).lean()
      : Promise.resolve(null),
  ]);

  if (!business) throw new AppError("NOT_FOUND", "Business not found.", 404);
  if (!customer) throw new AppError("NOT_FOUND", "Customer not found in this workspace.", 404);
  if (!service || !service.isAvailable) {
    throw new AppError("NOT_FOUND", "Service not found or unavailable.", 404);
  }
  if (data.staffId && !staff) {
    throw new AppError("NOT_FOUND", "Assigned staff member not found in this workspace.", 404);
  }

  const startTime = new Date(data.startTime);
  if (Number.isNaN(startTime.getTime())) {
    throw new AppError("INVALID_DATE", "Invalid booking start time.", 400);
  }

  const bufferMinutes = business.settings?.bookingBufferMinutes ?? 10;
  const endTime = new Date(startTime.getTime() + service.durationMinutes * 60 * 1000);
  const bufferEndTime = new Date(endTime.getTime() + bufferMinutes * 60 * 1000);

  validateScheduleConstraints({
    startTime,
    durationMinutes: service.durationMinutes,
    timezone: business.timezone,
    workingHours: business.workingHours ?? [],
    holidays: business.holidays ?? [],
    staff,
  });

  // 1. Pre-check existing overlap
  if (staff) {
    const conflict = await Booking.findOne({
      businessId: bId,
      staffId: staff._id,
      status: { $in: ["PENDING", "CONFIRMED"] },
      startTime: { $lt: bufferEndTime },
      bufferEndTime: { $gt: startTime },
    })
      .select("_id")
      .lean();

    if (conflict) {
      throw new AppError(
        "BOOKING_CONFLICT",
        `${staff.name} already has an overlapping booking during this slot.`,
        409
      );
    }
  }

  // 2. Insert and perform deterministic tie-breaker conflict check for concurrent requests
  const booking = await Booking.create({
    businessId: bId,
    customerId: customer._id,
    serviceId: service._id,
    staffId: staff?._id,
    startTime,
    endTime,
    bufferEndTime,
    timezone: business.timezone,
    status: data.status ?? "CONFIRMED",
    priceMinor: service.priceMinor,
    notes: data.notes?.trim(),
    source: data.source ?? "DASHBOARD",
    createdBy: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
  });

  if (staff) {
    const overlapping = await Booking.find({
      businessId: bId,
      staffId: staff._id,
      status: { $in: ["PENDING", "CONFIRMED"] },
      startTime: { $lt: bufferEndTime },
      bufferEndTime: { $gt: startTime },
    })
      .select("_id")
      .sort({ _id: 1 })
      .lean();

    if (overlapping.length > 1 && overlapping[0]._id.toString() !== booking._id.toString()) {
      await Booking.deleteOne({ _id: booking._id });
      throw new AppError(
        "BOOKING_CONFLICT",
        `${staff.name} was just booked for this time slot by another request.`,
        409
      );
    }
  }

  await LeadActivity.create({
    businessId: bId,
    customerId: customer._id,
    type: "BOOKING",
    title: `Booked ${service.name}`,
    description: `Scheduled for ${startTime.toISOString()}`,
    actorId: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
  });

  if (customer.email) {
    await sendTransactionalEmail({
      businessId,
      to: customer.email,
      type: "BOOKING_CONFIRMATION",
      subject: `Booking Confirmed: ${service.name} at ${business.name}`,
      html: `<p>Hi ${customer.name},</p><p>Your booking for <strong>${service.name}</strong> is scheduled for ${startTime.toUTCString()}.</p>`,
      idempotencyKey: `booking-confirm-${booking._id.toString()}`,
    });
  }

  return { ...booking.toObject(), id: booking._id.toString() };
}

export async function updateBooking(
  businessId: string,
  bookingId: string,
  actorId: string,
  updates: {
    serviceId?: string;
    staffId?: string;
    startTime?: string;
    status?: BookingStatus;
    notes?: string;
    cancelledReason?: string;
  }
) {
  await connectDB();
  if (!Types.ObjectId.isValid(bookingId)) {
    throw new AppError("INVALID_ID", "Invalid booking ID.", 400);
  }
  const bId = new Types.ObjectId(businessId);
  const booking = await Booking.findOne({ _id: new Types.ObjectId(bookingId), businessId: bId });
  if (!booking) {
    throw new AppError("NOT_FOUND", "Booking not found.", 404);
  }

  const prevStatus = booking.status;

  if (updates.serviceId || updates.staffId !== undefined || updates.startTime) {
    const business = await Business.findById(bId)
      .select("timezone workingHours holidays settings")
      .lean();
    const targetServiceId = updates.serviceId
      ? new Types.ObjectId(updates.serviceId)
      : booking.serviceId;
    const service = await Service.findOne({ _id: targetServiceId, businessId: bId }).lean();
    if (!service || !business) {
      throw new AppError("NOT_FOUND", "Service or business not found.", 404);
    }

    const targetStaffId =
      updates.staffId === ""
        ? undefined
        : updates.staffId
          ? new Types.ObjectId(updates.staffId)
          : booking.staffId;
    const staff = targetStaffId
      ? await Staff.findOne({ _id: targetStaffId, businessId: bId }).lean()
      : null;

    const newStart = updates.startTime ? new Date(updates.startTime) : booking.startTime;
    const bufferMinutes = business.settings?.bookingBufferMinutes ?? 10;
    const newEnd = new Date(newStart.getTime() + service.durationMinutes * 60 * 1000);
    const newBufferEnd = new Date(newEnd.getTime() + bufferMinutes * 60 * 1000);

    validateScheduleConstraints({
      startTime: newStart,
      durationMinutes: service.durationMinutes,
      timezone: business.timezone,
      workingHours: business.workingHours ?? [],
      holidays: business.holidays ?? [],
      staff,
    });

    if (staff) {
      const conflict = await Booking.findOne({
        _id: { $ne: booking._id },
        businessId: bId,
        staffId: staff._id,
        status: { $in: ["PENDING", "CONFIRMED"] },
        startTime: { $lt: newBufferEnd },
        bufferEndTime: { $gt: newStart },
      })
        .select("_id")
        .lean();
      if (conflict) {
        throw new AppError("BOOKING_CONFLICT", `${staff.name} has a conflicting booking.`, 409);
      }
    }

    booking.serviceId = service._id;
    booking.staffId = staff?._id;
    booking.startTime = newStart;
    booking.endTime = newEnd;
    booking.bufferEndTime = newBufferEnd;
    booking.priceMinor = service.priceMinor;
  }

  if (updates.status) booking.status = updates.status;
  if (updates.notes !== undefined) booking.notes = updates.notes;
  if (updates.cancelledReason !== undefined) booking.cancelledReason = updates.cancelledReason;

  await booking.save();

  if (updates.status === "COMPLETED" && prevStatus !== "COMPLETED") {
    await Customer.updateOne(
      { _id: booking.customerId, businessId: bId },
      { $inc: { totalBookings: 1 }, $set: { lastVisitAt: booking.startTime } }
    );
  }

  if (updates.status === "CANCELLED" && prevStatus !== "CANCELLED") {
    const customer = await Customer.findOne({ _id: booking.customerId, businessId: bId })
      .select("name email")
      .lean();
    if (customer?.email) {
      await sendTransactionalEmail({
        businessId,
        to: customer.email,
        type: "BOOKING_CANCELLATION",
        subject: "Booking Cancelled",
        html: `<p>Hi ${customer.name},</p><p>Your appointment scheduled for ${booking.startTime.toUTCString()} has been cancelled.</p>`,
        idempotencyKey: `booking-cancel-${booking._id.toString()}`,
      });
    }
  }

  await LeadActivity.create({
    businessId: bId,
    customerId: booking.customerId,
    type: "BOOKING",
    title: `Booking updated (${booking.status})`,
    actorId: Types.ObjectId.isValid(actorId) ? new Types.ObjectId(actorId) : undefined,
  });

  return { ...booking.toObject(), id: booking._id.toString() };
}
