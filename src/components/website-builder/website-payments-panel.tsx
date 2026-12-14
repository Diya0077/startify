"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, CreditCard, Loader2, QrCode, Save, Smartphone, XCircle } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { UpiQrCode } from "@/components/website-builder/upi-qr-code";

interface PaymentConfigState {
  upi: { enabled: boolean; upiId: string; payeeName: string; instructions: string };
  upiQr: { enabled: boolean; qrImageUrl: string; dynamicQrEnabled: boolean };
  razorpay: { enabled: boolean; keyId: string; linkedAccountId: string; hasSecret: boolean };
}

interface TransactionItem {
  id: string;
  method: "UPI_LINK" | "UPI_QR" | "RAZORPAY";
  amountMinor: number;
  referenceId: string;
  upiTransactionRef?: string;
  customerName?: string;
  status: string;
  createdAt: string;
}

export function WebsitePaymentsPanel() {
  const [config, setConfig] = useState<PaymentConfigState>({
    upi: { enabled: false, upiId: "", payeeName: "", instructions: "" },
    upiQr: { enabled: false, qrImageUrl: "", dynamicQrEnabled: true },
    razorpay: { enabled: false, keyId: "", linkedAccountId: "", hasSecret: false },
  });
  const [keySecret, setKeySecret] = useState("");
  const [webhookSecret, setWebhookSecret] = useState("");
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadPayments = useCallback(async () => {
    try {
      const res = await apiFetch<{ config: PaymentConfigState; transactions: TransactionItem[] }>(
        "/api/website/payments"
      );
      setConfig(res.config);
      setTransactions(res.transactions ?? []);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load payment settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadPayments();
    }, 0);
    return () => clearTimeout(t);
  }, [loadPayments]);

  async function saveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ config: PaymentConfigState }>("/api/website/payments", {
        method: "PATCH",
        body: JSON.stringify({
          upi: config.upi,
          upiQr: config.upiQr,
          razorpay: {
            enabled: config.razorpay.enabled,
            keyId: config.razorpay.keyId,
            linkedAccountId: config.razorpay.linkedAccountId,
            ...(keySecret.trim() ? { keySecret: keySecret.trim() } : {}),
            ...(webhookSecret.trim() ? { webhookSecret: webhookSecret.trim() } : {}),
          },
        }),
      });
      setConfig(res.config);
      setKeySecret("");
      setWebhookSecret("");
      window.dispatchEvent(new CustomEvent("startify:payments-updated"));
      toast.success("Website payment settings saved!");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  async function verifyTransaction(transactionId: string, status: "PAID" | "FAILED") {
    try {
      await apiFetch("/api/website/payments", {
        method: "PATCH",
        body: JSON.stringify({ transactionId, status }),
      });
      toast.success(`Transaction marked as ${status}`);
      await loadPayments();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not update transaction");
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-6 text-xs text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading website payment methods...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form onSubmit={(e) => void saveConfig(e)} className="space-y-4">
        {/* A. UPI ID */}
        <Card className="border-border/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-primary" />
              <div>
                <p className="text-sm font-bold">UPI ID & Direct Pay Now Link</p>
                <p className="text-xs text-muted-foreground">Generates valid upi://pay links for customers</p>
              </div>
            </div>
            <Switch
              checked={config.upi.enabled}
              onCheckedChange={(v) => setConfig((c) => ({ ...c, upi: { ...c.upi, enabled: v } }))}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-xs">UPI ID</Label>
              <Input
                value={config.upi.upiId}
                onChange={(e) => setConfig((c) => ({ ...c, upi: { ...c.upi, upiId: e.target.value } }))}
                placeholder="yourbusiness@okaxis"
              />
            </div>
            <div>
              <Label className="text-xs">Payee Name</Label>
              <Input
                value={config.upi.payeeName}
                onChange={(e) => setConfig((c) => ({ ...c, upi: { ...c.upi, payeeName: e.target.value } }))}
                placeholder="Akash Coding Hub"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Payment Instructions</Label>
            <Input
              value={config.upi.instructions}
              onChange={(e) => setConfig((c) => ({ ...c, upi: { ...c.upi, instructions: e.target.value } }))}
              placeholder="Share UTR reference after completing payment."
            />
          </div>
        </Card>

        {/* B. UPI QR Code */}
        <Card className="border-border/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-primary" />
              <div>
                <p className="text-sm font-bold">UPI QR Code</p>
                <p className="text-xs text-muted-foreground">Display QR code with UTR pending-payment verification</p>
              </div>
            </div>
            <Switch
              checked={config.upiQr.enabled}
              onCheckedChange={(v) => setConfig((c) => ({ ...c, upiQr: { ...c.upiQr, enabled: v } }))}
            />
          </div>
          <div>
            <Label className="text-xs">QR Code Image URL (optional — auto-generated from your UPI ID if blank)</Label>
            <Input
              value={config.upiQr.qrImageUrl}
              onChange={(e) => setConfig((c) => ({ ...c, upiQr: { ...c.upiQr, qrImageUrl: e.target.value } }))}
              placeholder="Leave blank to auto-generate dynamic UPI QR"
            />
          </div>
          {config.upiQr.enabled && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-border/60 bg-muted/20 p-3 sm:flex-row">
              <UpiQrCode
                uri={
                  config.upi.upiId?.trim()
                    ? `upi://pay?pa=${encodeURIComponent(config.upi.upiId.trim())}&pn=${encodeURIComponent(
                        config.upi.payeeName?.trim() || "Startify Business"
                      )}&cu=INR`
                    : ""
                }
                fallbackImageUrl={config.upiQr.qrImageUrl}
                size={128}
                label="Live UPI QR Preview"
                showDownload
              />
              <div className="space-y-1 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">Live UPI QR Preview</p>
                <p>
                  Customers can scan this QR code directly on your Payment section, or upload a custom QR image URL above.
                </p>
              </div>
            </div>
          )}
        </Card>

        {/* C. Razorpay */}
        <Card className="border-border/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-primary" />
              <div>
                <p className="text-sm font-bold">Razorpay Checkout</p>
                <p className="text-xs text-muted-foreground">Automated online collection with server signature verification</p>
              </div>
            </div>
            <Switch
              checked={config.razorpay.enabled}
              onCheckedChange={(v) => setConfig((c) => ({ ...c, razorpay: { ...c.razorpay, enabled: v } }))}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-xs">Razorpay Key ID</Label>
              <Input
                value={config.razorpay.keyId}
                onChange={(e) => setConfig((c) => ({ ...c, razorpay: { ...c.razorpay, keyId: e.target.value } }))}
                placeholder="rzp_live_..."
              />
            </div>
            <div>
              <Label className="text-xs">
                Razorpay Key Secret {config.razorpay.hasSecret && "(saved — leave blank to keep)"}
              </Label>
              <Input
                type="password"
                value={keySecret}
                onChange={(e) => setKeySecret(e.target.value)}
                placeholder="••••••••••••"
              />
            </div>
            <div>
              <Label className="text-xs">Webhook Secret (optional)</Label>
              <Input
                type="password"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="••••••••••••"
              />
            </div>
            <div>
              <Label className="text-xs">Linked Account ID (Razorpay Route, optional)</Label>
              <Input
                value={config.razorpay.linkedAccountId}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, razorpay: { ...c.razorpay, linkedAccountId: e.target.value } }))
                }
                placeholder="acc_..."
              />
            </div>
          </div>
        </Card>

        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
          Save Payment Methods
        </Button>
      </form>

      <Card className="border-border/70 p-4 space-y-3">
        <h3 className="text-sm font-bold">Customer Website Payment Verifications ({transactions.length})</h3>
        {transactions.length === 0 ? (
          <p className="text-xs text-muted-foreground">No customer website payments recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-background p-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">₹{(tx.amountMinor / 100).toLocaleString("en-IN")}</span>
                    <Badge variant="outline" className="text-[10px]">{tx.method}</Badge>
                    <Badge
                      variant={
                        tx.status === "PAID"
                          ? "default"
                          : tx.status === "FAILED"
                            ? "destructive"
                            : "secondary"
                      }
                      className="text-[10px]"
                    >
                      {tx.status}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-muted-foreground">
                    Ref: {tx.referenceId}
                    {tx.upiTransactionRef ? ` • UTR: ${tx.upiTransactionRef}` : ""}
                    {tx.customerName ? ` • ${tx.customerName}` : ""}
                  </p>
                </div>
                {tx.status === "PENDING_VERIFICATION" && (
                  <div className="flex items-center gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => void verifyTransaction(tx.id, "PAID")}>
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-600" /> Verify Paid
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void verifyTransaction(tx.id, "FAILED")}>
                      <XCircle className="mr-1 h-3.5 w-3.5 text-destructive" /> Reject
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
