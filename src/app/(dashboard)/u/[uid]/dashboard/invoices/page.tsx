"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { CreditCard, Download, FileText, Loader2, Plus, Printer, Trash2, X } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import {
  calculateInvoiceTotals,
  formatMoney,
  majorToMinor,
  minorToMajor,
  type GstType,
} from "@/lib/money";
import { downloadInvoicePdf, generateInvoicePdfBlobUrl } from "@/lib/pdf/invoice-pdf";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAlertDialog } from "@/components/ui/confirm-alert-dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

interface InvoiceItemRow {
  name: string;
  quantity: number;
  unitPriceMajor: number;
  taxRatePct: number;
}

interface InvoiceDoc {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  gstType: GstType;
  issueDate: string;
  dueDate: string;
  businessSnapshot: { name: string; gstin?: string; address?: string; email?: string; phone?: string };
  customerSnapshot: { name: string; email?: string; phone?: string; gstin?: string; address?: string };
  items: Array<{
    name: string;
    quantity: number;
    unitPriceMinor: number;
    taxRateBps: number;
    taxAmountMinor: number;
    totalMinor: number;
  }>;
  subtotalMinor: number;
  discountMinor: number;
  taxTotalMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  totalMinor: number;
  amountPaidMinor: number;
  balanceDueMinor: number;
  notes?: string;
}

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<InvoiceDoc[]>([]);
  const [customers, setCustomers] = useState<
    Array<{ id: string; name: string; email?: string; source?: string }>
  >([]);
  const [services, setServices] = useState<
    Array<{ id: string; name: string; priceMinor: number; taxRateBps: number }>
  >([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [gstType, setGstType] = useState<GstType>("INTRA_STATE");
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [discountMajor, setDiscountMajor] = useState("0");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<InvoiceItemRow[]>([
    { name: "Consultation / Service", quantity: 1, unitPriceMajor: 999, taxRatePct: 18 },
  ]);

  const [previewInvoice, setPreviewInvoice] = useState<InvoiceDoc | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [deleteDraftId, setDeleteDraftId] = useState<string | null>(null);
  const [deletingDraft, setDeletingDraft] = useState(false);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [ownerBrandTheme, setOwnerBrandTheme] = useState<{
    primaryColor: string;
    logoUrl?: string;
  }>({ primaryColor: "#2563eb" });
  const [paymentModal, setPaymentModal] = useState<InvoiceDoc | null>(null);
  const [payAmountMajor, setPayAmountMajor] = useState("");
  const [payMethod, setPayMethod] = useState<"UPI" | "CASH" | "CARD" | "BANK_TRANSFER">("UPI");
  const [payRef, setPayRef] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, custRes, svcRes, webRes] = await Promise.all([
        apiFetch<{ items: InvoiceDoc[] }>("/api/invoices"),
        apiFetch<{
          items: Array<{ id: string; name: string; email?: string; source?: string }>;
        }>("/api/customers?limit=50"),
        apiFetch<{ items: Array<{ id: string; name: string; priceMinor: number; taxRateBps: number }> }>(
          "/api/services"
        ),
        apiFetch<{ website?: { theme?: { primaryColor?: string }; branding?: { logoUrl?: string } } }>(
          "/api/website"
        ).catch(() => ({ website: undefined })),
      ]);
      setInvoices(invRes.items);
      setCustomers(custRes.items);
      setServices(svcRes.items);
      if (webRes.website) {
        setOwnerBrandTheme({
          primaryColor: webRes.website.theme?.primaryColor || "#2563eb",
          logoUrl: webRes.website.branding?.logoUrl || undefined,
        });
      }
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load invoices");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!previewInvoice) {
      return;
    }
    let active = true;
    let createdUrl: string | null = null;
    Promise.resolve()
      .then(() => {
        if (active) setPdfGenerating(true);
        return generateInvoicePdfBlobUrl(previewInvoice, {
          primaryColor: ownerBrandTheme.primaryColor,
          businessLogoUrl: ownerBrandTheme.logoUrl,
        });
      })
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setPdfBlobUrl(url);
      })
      .catch(() => {
        if (active) toast.error("Could not render PDF preview");
      })
      .finally(() => {
        if (active) setPdfGenerating(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [previewInvoice, ownerBrandTheme]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const liveTotals = useMemo(
    () =>
      calculateInvoiceTotals(
        rows.map((r) => ({
          name: r.name,
          quantity: r.quantity,
          unitPriceMinor: majorToMinor(r.unitPriceMajor),
          taxRateBps: Math.round(r.taxRatePct * 100),
        })),
        majorToMinor(Number(discountMajor) || 0),
        gstType
      ),
    [rows, discountMajor, gstType]
  );

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/invoices", {
        method: "POST",
        body: JSON.stringify({
          customerId,
          status: "SENT",
          gstType,
          dueDate: new Date(`${dueDate}T23:59:59.000Z`).toISOString(),
          discountMinor: majorToMinor(Number(discountMajor) || 0),
          notes: notes || undefined,
          items: rows.map((r) => ({
            name: r.name,
            quantity: Number(r.quantity) || 1,
            unitPriceMinor: majorToMinor(Number(r.unitPriceMajor) || 0),
            taxRateBps: Math.round((Number(r.taxRatePct) || 0) * 100),
          })),
        }),
      });
      toast.success("GST Invoice issued!");
      setCreateOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to create invoice");
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!paymentModal) return;
    setSaving(true);
    try {
      await apiFetch("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          invoiceId: paymentModal.id,
          amountMinor: majorToMinor(Number(payAmountMajor) || 0),
          method: payMethod,
          reference: payRef || undefined,
        }),
      });
      toast.success("Payment recorded!");
      setPaymentModal(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Payment failed");
    } finally {
      setSaving(false);
    }
  }

  function handleDeleteDraft(id: string) {
    setDeleteDraftId(id);
  }

  async function confirmDeleteDraft() {
    if (!deleteDraftId) return;
    setDeletingDraft(true);
    try {
      await apiFetch(`/api/invoices/${deleteDraftId}`, { method: "DELETE" });
      toast.success("Draft deleted");
      setDeleteDraftId(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not delete");
    } finally {
      setDeletingDraft(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Invoices & GST Billing</h1>
          <p className="text-sm text-muted-foreground">
            Create snapshot-locked GST invoices, record payments, and export printable PDFs.
          </p>
        </div>
        <Button
          onClick={() => {
            setCustomerId(customers[0]?.id ?? "");
            setCreateOpen(true);
          }}
        >
          <Plus className="mr-2 h-4 w-4" /> Create Invoice
        </Button>
      </div>

      <Card className="border-border/70 print:hidden">
        <CardHeader>
          <CardTitle className="text-base">All Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 rounded-lg" />
              ))}
            </div>
          ) : invoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <FileText className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">No invoices issued yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Invoice #</th>
                    <th className="py-2 pr-4">Customer</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Total</th>
                    <th className="py-2 pr-4">Balance Due</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-muted/30">
                      <td className="py-3 pr-4 font-medium">{inv.invoiceNumber}</td>
                      <td className="py-3 pr-4">{inv.customerSnapshot?.name}</td>
                      <td className="py-3 pr-4">
                        <Badge variant={inv.status === "PAID" ? "default" : "outline"}>{inv.status}</Badge>
                      </td>
                      <td className="py-3 pr-4 font-medium">{formatMoney(inv.totalMinor, inv.currency)}</td>
                      <td className="py-3 pr-4">{formatMoney(inv.balanceDueMinor, inv.currency)}</td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button size="xs" variant="outline" onClick={() => setPreviewInvoice(inv)}>
                            <Printer className="mr-1 h-3 w-3" /> PDF
                          </Button>
                          {inv.balanceDueMinor > 0 && inv.status !== "CANCELLED" && (
                            <Button
                              size="xs"
                              onClick={() => {
                                setPaymentModal(inv);
                                setPayAmountMajor(String(minorToMajor(inv.balanceDueMinor)));
                              }}
                            >
                              <CreditCard className="mr-1 h-3 w-3" /> Pay
                            </Button>
                          )}
                          {inv.status === "DRAFT" && (
                            <Button size="icon-xs" variant="ghost" onClick={() => void handleDeleteDraft(inv.id)}>
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Invoice Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>New GST Invoice</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateInvoice} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Customer *</Label>
                <Select
                  value={customerId || "NONE"}
                  onValueChange={(v) => setCustomerId(!v || v === "NONE" ? "" : v)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select customer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Select customer</SelectItem>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                        {c.email ? ` (${c.email})` : ""}
                        {c.source === "STARTIFY_LEARN" ? " · Course Student" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Tax Mode</Label>
                <Select value={gstType} onValueChange={(v) => v && setGstType(v as GstType)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="INTRA_STATE">Intra-state (CGST + SGST)</SelectItem>
                    <SelectItem value="INTER_STATE">Inter-state (IGST)</SelectItem>
                    <SelectItem value="NONE">No Tax</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Due Date</Label>
                <DatePicker
                  value={dueDate}
                  onChange={(val) =>
                    setDueDate(val || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10))
                  }
                />
              </div>
            </div>

            {services.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Quick-add service:</span>
                {services.slice(0, 5).map((s) => (
                  <Button
                    key={s.id}
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      setRows((prev) => [
                        ...prev,
                        {
                          name: s.name,
                          quantity: 1,
                          unitPriceMajor: minorToMajor(s.priceMinor),
                          taxRatePct: s.taxRateBps / 100,
                        },
                      ])
                    }
                  >
                    + {s.name}
                  </Button>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <Label>Line Items</Label>
              {rows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <Input
                    className="col-span-5"
                    placeholder="Item description"
                    required
                    value={row.name}
                    onChange={(e) =>
                      setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r)))
                    }
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    min={1}
                    value={row.quantity}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, quantity: Number(e.target.value) } : r))
                      )
                    }
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    min={0}
                    step="0.01"
                    value={row.unitPriceMajor}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, unitPriceMajor: Number(e.target.value) } : r))
                      )
                    }
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    min={0}
                    max={100}
                    value={row.taxRatePct}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, taxRatePct: Number(e.target.value) } : r))
                      )
                    }
                  />
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    className="col-span-1"
                    disabled={rows.length <= 1}
                    onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() =>
                  setRows((prev) => [...prev, { name: "", quantity: 1, unitPriceMajor: 0, taxRatePct: 18 }])
                }
              >
                + Add Line
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Discount</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discountMajor}
                  onChange={(e) => setDiscountMajor(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Notes</Label>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Payment terms..." />
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/30 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatMoney(liveTotals.subtotalMinor)}</span>
              </div>
              <div className="flex justify-between">
                <span>Discount</span>
                <span>-{formatMoney(liveTotals.discountMinor)}</span>
              </div>
              {gstType === "INTRA_STATE" ? (
                <>
                  <div className="flex justify-between">
                    <span>CGST</span>
                    <span>{formatMoney(liveTotals.cgstMinor)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SGST</span>
                    <span>{formatMoney(liveTotals.sgstMinor)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between">
                  <span>IGST</span>
                  <span>{formatMoney(liveTotals.igstMinor)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-1 font-bold text-sm">
                <span>Grand Total</span>
                <span>{formatMoney(liveTotals.totalMinor)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Issue Invoice
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Record Payment Modal */}
      <Dialog open={Boolean(paymentModal)} onOpenChange={(o) => !o && setPaymentModal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Payment · {paymentModal?.invoiceNumber}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordPayment} className="space-y-3">
            <div className="space-y-1">
              <Label>Amount</Label>
              <Input
                type="number"
                step="0.01"
                required
                value={payAmountMajor}
                onChange={(e) => setPayAmountMajor(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Method</Label>
              <Select
                value={payMethod}
                onValueChange={(v) => v && setPayMethod(v as typeof payMethod)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="UPI">UPI</SelectItem>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="CARD">Card</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Transaction Reference</Label>
              <Input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="UTR / Receipt #" />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPaymentModal(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                Record Payment
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Client-Side Rendered Invoice PDF Modal */}
      <Dialog
        open={Boolean(previewInvoice)}
        onOpenChange={(o) => {
          if (!o) {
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
              {/* Top Modal Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-background/95 px-5 py-3 backdrop-blur">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold">{previewInvoice.invoiceNumber}.pdf</span>
                  <Badge
                    className={
                      previewInvoice.status === "PAID"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : previewInvoice.status === "OVERDUE"
                          ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                    }
                  >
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

              {/* Embedded Real PDF Viewer */}
              <div className="h-[78vh] w-full bg-slate-900 p-3 sm:p-4">
                {pdfGenerating || !pdfBlobUrl ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-300">
                    <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
                    <span className="text-xs">Rendering client-side PDF document...</span>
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

      <ConfirmAlertDialog
        open={Boolean(deleteDraftId)}
        onOpenChange={(open) => {
          if (!open) setDeleteDraftId(null);
        }}
        title="Delete Draft Invoice?"
        description="Delete this draft invoice permanently? This cannot be undone."
        confirmLabel="Delete"
        loading={deletingDraft}
        onConfirm={confirmDeleteDraft}
      />
    </div>
  );
}
