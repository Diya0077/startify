"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { CalendarClock, CheckCircle2, Loader2, Plus, XCircle } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

type CalendarView = "daily" | "weekly" | "monthly";

interface BookingItem {
  id: string;
  startTime: string;
  endTime: string;
  status: "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  priceMinor: number;
  notes?: string;
  customerId?: { _id?: string; name?: string; phone?: string };
  serviceId?: { _id?: string; name?: string; durationMinutes?: number };
  staffId?: { _id?: string; name?: string };
}

interface SelectOption {
  id: string;
  name: string;
  durationMinutes?: number;
  priceMinor?: number;
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [customers, setCustomers] = useState<SelectOption[]>([]);
  const [services, setServices] = useState<SelectOption[]>([]);
  const [staff, setStaff] = useState<SelectOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<CalendarView>("weekly");
  const [anchorDate, setAnchorDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slots, setSlots] = useState<Array<{ time: string; startIso: string; endIso: string }>>([]);
  const [closedReason, setClosedReason] = useState<string | null>(null);

  const [form, setForm] = useState({
    customerId: "",
    serviceId: "",
    staffId: "",
    date: new Date().toISOString().slice(0, 10),
    startTimeIso: "",
    notes: "",
  });

  const dateRange = useMemo(() => {
    const base = new Date(`${anchorDate}T00:00:00.000Z`);
    if (view === "daily") {
      const end = new Date(base.getTime() + 24 * 60 * 60 * 1000);
      return { from: base.toISOString(), to: end.toISOString() };
    }
    if (view === "weekly") {
      const end = new Date(base.getTime() + 7 * 24 * 60 * 60 * 1000);
      return { from: base.toISOString(), to: end.toISOString() };
    }
    const monthStart = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), 1));
    const monthEnd = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 1));
    return { from: monthStart.toISOString(), to: monthEnd.toISOString() };
  }, [anchorDate, view]);

  const loadAll = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const qs = new URLSearchParams({ from: dateRange.from, to: dateRange.to, limit: "100" });
      const [bRes, cRes, sRes, stRes] = await Promise.all([
        apiFetch<{ items: BookingItem[] }>(`/api/bookings?${qs.toString()}`),
        apiFetch<{ items: SelectOption[] }>("/api/customers?limit=50"),
        apiFetch<{ items: SelectOption[] }>("/api/services"),
        apiFetch<{ items: SelectOption[] }>("/api/staff"),
      ]);
      setBookings(bRes.items);
      setCustomers(cRes.items);
      setServices(sRes.items);
      setStaff(stRes.items);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load bookings");
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAll]);

  useEffect(() => {
    if (!modalOpen || !form.date || !form.serviceId) {
      return;
    }
    let active = true;
    const qs = new URLSearchParams({
      date: form.date,
      serviceId: form.serviceId,
      ...(form.staffId ? { staffId: form.staffId } : {}),
    });
    Promise.resolve()
      .then(() => {
        if (active) setSlotsLoading(true);
        return apiFetch<{
          slots: Array<{ time: string; startIso: string; endIso: string }>;
          closedReason: string | null;
        }>(`/api/bookings/availability?${qs.toString()}`);
      })
      .then((res) => {
        if (!active) return;
        setSlots(res.slots);
        setClosedReason(res.closedReason);
        if (res.slots.length > 0 && !res.slots.some((s) => s.startIso === form.startTimeIso)) {
          setForm((prev) => ({ ...prev, startTimeIso: res.slots[0].startIso }));
        }
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [modalOpen, form.date, form.serviceId, form.staffId, form.startTimeIso]);

  async function handleCreateBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!form.startTimeIso) {
      toast.error("Please select an available time slot");
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          customerId: form.customerId,
          serviceId: form.serviceId,
          staffId: form.staffId || undefined,
          startTime: form.startTimeIso,
          notes: form.notes || undefined,
        }),
      });
      toast.success("Booking confirmed!");
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Booking failed");
    } finally {
      setSaving(false);
    }
  }

  async function updateBookingStatus(id: string, status: BookingItem["status"]) {
    try {
      await apiFetch(`/api/bookings/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast.success(`Booking marked ${status}`);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update booking");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bookings & Calendar</h1>
          <p className="text-sm text-muted-foreground">
            Conflict-protected scheduling across business hours, staff shifts, and break periods.
          </p>
        </div>

        <Button
          onClick={() => {
            setForm((prev) => ({
              ...prev,
              customerId: customers[0]?.id ?? "",
              serviceId: services[0]?.id ?? "",
              staffId: staff[0]?.id ?? "",
              date: anchorDate,
              startTimeIso: "",
            }));
            setModalOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" /> New Booking
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border p-0.5">
          {(["daily", "weekly", "monthly"] as CalendarView[]).map((v) => (
            <Button
              key={v}
              size="xs"
              variant={view === v ? "default" : "ghost"}
              onClick={() => setView(v)}
              className="capitalize"
            >
              {v}
            </Button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Label className="shrink-0 text-xs text-muted-foreground">Anchor Date</Label>
          <DatePicker
            value={anchorDate}
            onChange={(val) => setAnchorDate(val || new Date().toISOString().slice(0, 10))}
            className="w-48"
          />
        </div>
      </div>

      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="text-base capitalize">{view} Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <CalendarClock className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">No appointments in this {view} window</p>
              <p className="text-xs text-muted-foreground">
                Create a new booking using live staff availability checks.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border/70 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{b.serviceId?.name ?? "Service"}</span>
                      <Badge variant="outline">{b.status}</Badge>
                      <span className="text-xs font-medium text-primary">
                        {formatMoney(b.priceMinor)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Client: <strong className="text-foreground">{b.customerId?.name ?? "Customer"}</strong>
                      {b.staffId?.name ? ` · Staff: ${b.staffId.name}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(b.startTime).toLocaleString()} → {new Date(b.endTime).toLocaleTimeString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {b.status === "PENDING" && (
                      <Button size="xs" variant="outline" onClick={() => void updateBookingStatus(b.id, "CONFIRMED")}>
                        Confirm
                      </Button>
                    )}
                    {(b.status === "PENDING" || b.status === "CONFIRMED") && (
                      <>
                        <Button size="xs" variant="default" onClick={() => void updateBookingStatus(b.id, "COMPLETED")}>
                          <CheckCircle2 className="mr-1 h-3 w-3" /> Complete
                        </Button>
                        <Button size="xs" variant="outline" onClick={() => void updateBookingStatus(b.id, "NO_SHOW")}>
                          No-Show
                        </Button>
                        <Button size="xs" variant="destructive" onClick={() => void updateBookingStatus(b.id, "CANCELLED")}>
                          <XCircle className="mr-1 h-3 w-3" /> Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Appointment</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateBooking} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Customer *</Label>
                <Select
                  value={form.customerId || "NONE"}
                  onValueChange={(v) => setForm({ ...form, customerId: !v || v === "NONE" ? "" : v })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select customer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Select customer</SelectItem>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Service *</Label>
                <Select
                  value={form.serviceId || "NONE"}
                  onValueChange={(v) => setForm({ ...form, serviceId: !v || v === "NONE" ? "" : v })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select service" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Select service</SelectItem>
                    {services.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name} ({s.durationMinutes}m)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Staff</Label>
                <Select
                  value={form.staffId || "ANY"}
                  onValueChange={(v) => setForm({ ...form, staffId: !v || v === "ANY" ? "" : v })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Any available staff" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ANY">Any available staff</SelectItem>
                    {staff.map((st) => (
                      <SelectItem key={st.id} value={st.id}>
                        {st.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Date *</Label>
                <DatePicker
                  value={form.date}
                  onChange={(val) => setForm({ ...form, date: val || anchorDate })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Available Time Slots</Label>
              {slotsLoading ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking server availability...
                </div>
              ) : closedReason ? (
                <p className="text-xs text-amber-500">{closedReason}</p>
              ) : slots.length === 0 ? (
                <p className="text-xs text-muted-foreground">No open slots on this date.</p>
              ) : (
                <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border p-2">
                  {slots.map((slot) => (
                    <button
                      key={slot.startIso}
                      type="button"
                      onClick={() => setForm({ ...form, startTimeIso: slot.startIso })}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        form.startTimeIso === slot.startIso
                          ? "bg-primary text-primary-foreground"
                          : "border border-border hover:bg-muted"
                      }`}
                    >
                      {slot.time}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <Label>Booking Notes</Label>
              <Textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !form.startTimeIso}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm Booking
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
