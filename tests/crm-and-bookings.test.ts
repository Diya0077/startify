import { describe, expect, it } from "vitest";
import { registerUser } from "@/server/services/auth.service";
import { createBusinessWorkspace } from "@/server/services/workspace.service";
import {
  convertLeadToCustomer,
  createLead,
  updateLead,
} from "@/server/services/crm.service";
import {
  createBooking,
  getAvailableSlots,
  listServices,
  listStaff,
  updateBooking,
} from "@/server/services/operations.service";
import { Customer } from "@/server/models";

describe("CRM Pipeline & Booking Engine", () => {
  it("creates leads, updates Kanban stages, and deduplicates customer conversion", async () => {
    const owner = await registerUser({
      name: "Salon Owner",
      email: "crm@salon.in",
      password: "Password123",
    });
    const ws = await createBusinessWorkspace({
      userId: owner.user.id,
      name: "Velvet Salon",
      industry: "SALON",
    });

    const lead1 = await createLead(ws.businessId, owner.user.id, {
      name: "Riya Kapoor",
      email: "riya@example.com",
      phone: "+919999888877",
      source: "WEBSITE",
    });

    const updated = await updateLead(ws.businessId, lead1.id, owner.user.id, {
      status: "QUALIFIED",
    });
    expect(updated.status).toBe("QUALIFIED");

    const conv1 = await convertLeadToCustomer(ws.businessId, lead1.id, owner.user.id);
    expect(conv1.deduplicated).toBe(false);
    expect(conv1.lead.status).toBe("CONVERTED");

    // Second lead with same email must link to the existing customer without duplicating
    const lead2 = await createLead(ws.businessId, owner.user.id, {
      name: "Riya K.",
      email: "riya@example.com",
      source: "WHATSAPP",
    });
    const conv2 = await convertLeadToCustomer(ws.businessId, lead2.id, owner.user.id);
    expect(conv2.deduplicated).toBe(true);
    expect(conv2.customer.id).toBe(conv1.customer.id);

    const customerCount = await Customer.countDocuments({ businessId: ws.businessId });
    expect(customerCount).toBe(1);
  });

  it("checks availability, prevents concurrent double-booking, and handles cancellation", async () => {
    const owner = await registerUser({
      name: "Book Owner",
      email: "book@salon.in",
      password: "Password123",
    });
    const ws = await createBusinessWorkspace({
      userId: owner.user.id,
      name: "Luxe Studio",
      industry: "SALON",
      timezone: "UTC",
    });

    const [services, staffList] = await Promise.all([
      listServices(ws.businessId),
      listStaff(ws.businessId),
    ]);
    const service = services[0];
    const stylist = staffList[0];

    const lead = await createLead(ws.businessId, owner.user.id, {
      name: "Meera Nair",
      email: "meera@client.in",
    });
    const { customer } = await convertLeadToCustomer(ws.businessId, lead.id, owner.user.id);

    // Pick next Monday so business & staff are open
    const targetDate = "2026-12-14"; // Monday
    const availBefore = await getAvailableSlots({
      businessId: ws.businessId,
      date: targetDate,
      serviceId: service.id,
      staffId: stylist.id,
    });
    expect(availBefore.slots.length).toBeGreaterThan(0);

    const slotIso = availBefore.slots[0].startIso;

    // Fire two concurrent booking requests for the exact same stylist & slot
    const results = await Promise.allSettled([
      createBooking(ws.businessId, owner.user.id, {
        customerId: customer.id,
        serviceId: service.id,
        staffId: stylist.id,
        startTime: slotIso,
      }),
      createBooking(ws.businessId, owner.user.id, {
        customerId: customer.id,
        serviceId: service.id,
        staffId: stylist.id,
        startTime: slotIso,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    // Taken slot should no longer appear in availability
    const availAfter = await getAvailableSlots({
      businessId: ws.businessId,
      date: targetDate,
      serviceId: service.id,
      staffId: stylist.id,
    });
    expect(availAfter.slots.some((s) => s.startIso === slotIso)).toBe(false);

    // Cancel booking and verify slot re-opens
    const bookingId =
      fulfilled[0].status === "fulfilled" ? fulfilled[0].value.id : "";
    const cancelled = await updateBooking(ws.businessId, bookingId, owner.user.id, {
      status: "CANCELLED",
      cancelledReason: "Client rescheduled",
    });
    expect(cancelled.status).toBe("CANCELLED");

    const availReopened = await getAvailableSlots({
      businessId: ws.businessId,
      date: targetDate,
      serviceId: service.id,
      staffId: stylist.id,
    });
    expect(availReopened.slots.some((s) => s.startIso === slotIso)).toBe(true);
  });
});
