"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  Calendar,
  Download,
  FileText,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import {
  downloadInvoicePdf,
  generateInvoicePdfBlobUrl,
  type PdfInvoiceInput,
} from "@/lib/pdf/invoice-pdf";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAlertDialog } from "@/components/ui/confirm-alert-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

interface CustomerInvoiceRecord extends PdfInvoiceInput {
  id: string;
}

interface CustomerItem {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  address?: string;
  gstin?: string;
  tags?: string[];
  notes?: string;
  source?: string;
  totalBookings: number;
  totalSpentMinor: number;
  invoices?: CustomerInvoiceRecord[];
  createdAt: string;
}

interface CustomerDetail {
  customer: CustomerItem;
  bookings: Array<{
    id: string;
    startTime: string;
    status: string;
    priceMinor: number;
    serviceId?: { name?: string };
  }>;
  invoices: CustomerInvoiceRecord[];
  activities: Array<{
    id: string;
    type: string;
    title: string;
    description?: string;
    createdAt: string;
  }>;
}

export default function CustomersPage() {
  const [items, setItems] = useState<CustomerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CustomerItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    address: "",
    gstin: "",
    notes: "",
  });

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [previewInvoice, setPreviewInvoice] = useState<CustomerInvoiceRecord | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [ownerBrandTheme, setOwnerBrandTheme] = useState<{
    primaryColor: string;
    logoUrl?: string;
  }>({ primaryColor: "#2563eb" });

  async function openInvoiceModal(inv: CustomerInvoiceRecord) {
    setPreviewInvoice(inv);
    setPdfBlobUrl(null);
    setPdfGenerating(true);
    try {
      const url = await generateInvoicePdfBlobUrl(inv, {
        primaryColor: ownerBrandTheme.primaryColor,
        businessLogoUrl: ownerBrandTheme.logoUrl,
      });
      setPdfBlobUrl(url);
    } catch {
      toast.error("Could not render PDF preview");
    } finally {
      setPdfGenerating(false);
    }
  }

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(page),
        limit: "15",
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      const data = await apiFetch<{
        items: CustomerItem[];
        totalPages: number;
        ownerBrandTheme?: { primaryColor: string; logoUrl?: string };
      }>(`/api/customers?${qs.toString()}`);
      setItems(data.items);
      setTotalPages(data.totalPages);
      if (data.ownerBrandTheme) setOwnerBrandTheme(data.ownerBrandTheme);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load customers");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCustomers();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadCustomers]);

  function openCreate() {
    setEditingId(null);
    setForm({ name: "", email: "", phone: "", company: "", address: "", gstin: "", notes: "" });
    setModalOpen(true);
  }

  function openEdit(c: CustomerItem) {
    setEditingId(c.id);
    setForm({
      name: c.name,
      email: c.email ?? "",
      phone: c.phone ?? "",
      company: c.company ?? "",
      address: c.address ?? "",
      gstin: c.gstin ?? "",
      notes: c.notes ?? "",
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await apiFetch(`/api/customers/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(form),
        });
        toast.success("Customer updated");
      } else {
        await apiFetch("/api/customers", {
          method: "POST",
          body: JSON.stringify(form),
        });
        toast.success("Customer created");
      }
      setModalOpen(false);
      await loadCustomers();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save customer");
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(c: CustomerItem) {
    setDeleteTarget(c);
  }

  async function confirmDeleteCustomer() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/customers/${deleteTarget.id}`, { method: "DELETE" });
      toast.success("Customer deleted");
      setDeleteTarget(null);
      await loadCustomers();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to delete customer");
    } finally {
      setDeleting(false);
    }
  }

  async function openDetail(customerId: string) {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const data = await apiFetch<CustomerDetail>(`/api/customers/${customerId}`);
      setDetail(data);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not load customer profile");
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !noteTitle.trim()) return;
    try {
      await apiFetch(`/api/customers/${detail.customer.id}/activity`, {
        method: "POST",
        body: JSON.stringify({ type: "NOTE", title: noteTitle.trim(), description: noteBody.trim() }),
      });
      setNoteTitle("");
      setNoteBody("");
      toast.success("Activity logged");
      await openDetail(detail.customer.id);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to log note");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
          <p className="text-sm text-muted-foreground">
            Manage client profiles, Startify Learn course students, contact history, bookings, and invoices.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" /> Add Customer
        </Button>
      </div>

      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">Directory</CardTitle>
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
                placeholder="Search name, email, phone..."
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <UserCheck className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">No customers found</p>
              <p className="text-xs text-muted-foreground">
                Add your first customer, convert a qualified lead, or enroll students via Startify Learn.
              </p>
              <Button size="sm" variant="outline" onClick={openCreate} className="mt-2">
                Add Customer
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Customer</th>
                    <th className="py-2.5 pr-4 font-medium">Contact</th>
                    <th className="py-2.5 pr-4 font-medium">Bookings</th>
                    <th className="py-2.5 pr-4 font-medium">Course / Invoices</th>
                    <th className="py-2.5 pr-4 font-medium">Total Spent</th>
                    <th className="py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {items.map((c) => (
                    <tr key={c.id} className="hover:bg-muted/30">
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void openDetail(c.id)}
                            className="text-left font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {c.name}
                          </button>
                          {(c.source === "STARTIFY_LEARN" || c.tags?.includes("Course Student")) && (
                            <Badge variant="secondary" className="text-[10px]">
                              Course Student
                            </Badge>
                          )}
                        </div>
                        {c.company && <p className="text-xs text-muted-foreground">{c.company}</p>}
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">
                        {c.email && (
                          <div className="flex items-center gap-1">
                            <Mail className="h-3 w-3" /> {c.email}
                          </div>
                        )}
                        {c.phone && (
                          <div className="flex items-center gap-1">
                            <Phone className="h-3 w-3" /> {c.phone}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs">{c.totalBookings}</td>
                      <td className="py-3 pr-4 text-xs">
                        {c.invoices && c.invoices.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {c.invoices.slice(0, 2).map((inv) => (
                              <Button
                                key={inv.id}
                                type="button"
                                size="xs"
                                variant="outline"
                                onClick={() => void openInvoiceModal(inv)}
                                className="h-7 gap-1 rounded-lg px-2 text-[11px] font-mono"
                              >
                                <FileText className="h-3 w-3 text-primary" />
                                {inv.invoiceNumber}
                              </Button>
                            ))}
                            {c.invoices.length > 2 && (
                              <button
                                type="button"
                                onClick={() => void openDetail(c.id)}
                                className="text-[11px] font-medium text-primary hover:underline"
                              >
                                +{c.invoices.length - 2} more
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-medium">{formatMoney(c.totalSpentMinor)}</td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button variant="ghost" size="icon-xs" onClick={() => openEdit(c)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon-xs" onClick={() => void handleDelete(c)}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-end gap-2">
              <Button
                size="xs"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                size="xs"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Customer" : "New Customer"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label>Full Name *</Label>
                <Input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Company</Label>
                <Input
                  value={form.company}
                  onChange={(e) => setForm({ ...form, company: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>GSTIN (Optional)</Label>
                <Input
                  value={form.gstin}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Address</Label>
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Notes</Label>
                <Textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Customer
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Customer 360 Profile Sheet */}
      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>{detail?.customer.name ?? "Customer Profile"}</SheetTitle>
          </SheetHeader>

          {detailLoading || !detail ? (
            <div className="mt-6 space-y-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : (
            <div className="mt-6 space-y-6 text-sm">
              <div className="rounded-xl border border-border/70 bg-muted/30 p-4 space-y-1.5">
                <p className="font-semibold">{detail.customer.name}</p>
                {detail.customer.email && <p className="text-xs text-muted-foreground">{detail.customer.email}</p>}
                {detail.customer.phone && <p className="text-xs text-muted-foreground">{detail.customer.phone}</p>}
                {detail.customer.address && <p className="text-xs text-muted-foreground">{detail.customer.address}</p>}
                {detail.customer.notes && (
                  <p className="pt-2 text-xs text-foreground">{detail.customer.notes}</p>
                )}
              </div>

              <form onSubmit={handleAddNote} className="space-y-2 rounded-xl border border-border/70 p-3">
                <Label className="text-xs font-semibold">Log Note / Activity</Label>
                <Input
                  placeholder="Note summary (e.g., Called regarding bridal trial)"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  required
                />
                <Textarea
                  rows={2}
                  placeholder="Additional details..."
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                />
                <Button size="xs" type="submit">
                  Add Note
                </Button>
              </form>

              <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" /> Booking History ({detail.bookings.length})
                </h3>
                {detail.bookings.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No bookings yet.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.bookings.map((b) => (
                      <div key={b.id} className="flex items-center justify-between rounded-lg border border-border/60 p-2.5 text-xs">
                        <div>
                          <p className="font-medium">{b.serviceId?.name ?? "Service"}</p>
                          <p className="text-muted-foreground">{new Date(b.startTime).toLocaleString()}</p>
                        </div>
                        <Badge variant="outline">{b.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <FileText className="h-3.5 w-3.5" /> Invoice History ({detail.invoices.length})
                </h3>
                {detail.invoices.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No invoices yet.</p>
                ) : (
                  <div className="space-y-2">
                    {detail.invoices.map((inv) => (
                      <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 p-2.5 text-xs">
                        <div>
                          <p className="font-mono font-medium">{inv.invoiceNumber}</p>
                          <p className="text-muted-foreground">
                            {formatMoney(inv.totalMinor, inv.currency)} · {new Date(inv.issueDate).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={inv.status === "PAID" ? "default" : "outline"}>{inv.status}</Badge>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => void openInvoiceModal(inv)}
                            className="h-7 px-2 text-[11px]"
                          >
                            <FileText className="mr-1 h-3 w-3" /> View
                          </Button>
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              void downloadInvoicePdf(inv, {
                                primaryColor: ownerBrandTheme.primaryColor,
                                businessLogoUrl: ownerBrandTheme.logoUrl,
                              })
                            }
                            className="h-7 px-2 text-[11px]"
                          >
                            <Download className="mr-1 h-3 w-3" /> PDF
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Activity Timeline
                </h3>
                <div className="space-y-2">
                  {detail.activities.map((a) => (
                    <div key={a.id} className="border-l-2 border-primary/40 pl-3 text-xs">
                      <p className="font-medium">{a.title}</p>
                      {a.description && <p className="text-muted-foreground">{a.description}</p>}
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(a.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <ConfirmAlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Customer?"
        description={
          deleteTarget
            ? `Delete customer "${deleteTarget.name}"? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDeleteCustomer}
      />

      {/* Customer / Course Student Branded PDF Invoice Viewer Modal */}
      <Dialog
        open={Boolean(previewInvoice)}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewInvoice(null);
            setPdfBlobUrl(null);
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-h-[94vh] overflow-hidden border-border/80 bg-muted/40 p-0 sm:max-w-4xl"
        >
          {previewInvoice && (
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-background/95 px-5 py-3 backdrop-blur">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold">{previewInvoice.invoiceNumber}.pdf</span>
                  <Badge variant={previewInvoice.status === "PAID" ? "default" : "outline"}>
                    {previewInvoice.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      void downloadInvoicePdf(previewInvoice, {
                        primaryColor: ownerBrandTheme.primaryColor,
                        businessLogoUrl: ownerBrandTheme.logoUrl,
                      })
                    }
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" /> Download PDF
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      if (pdfBlobUrl) {
                        window.open(pdfBlobUrl, "_blank", "noopener,noreferrer");
                      } else {
                        window.print();
                      }
                    }}
                  >
                    <Printer className="mr-1.5 h-3.5 w-3.5" /> Print
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => {
                      setPreviewInvoice(null);
                      setPdfBlobUrl(null);
                    }}
                    aria-label="Close invoice preview"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="h-[78vh] w-full bg-slate-900 p-3 sm:p-4">
                {pdfGenerating || !pdfBlobUrl ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-300">
                    <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
                    <span className="text-xs">Rendering invoice PDF...</span>
                  </div>
                ) : (
                  <iframe
                    title={`Invoice ${previewInvoice.invoiceNumber} PDF`}
                    src={pdfBlobUrl}
                    className="h-full w-full rounded-xl border border-slate-700 bg-white shadow-2xl"
                  />
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
