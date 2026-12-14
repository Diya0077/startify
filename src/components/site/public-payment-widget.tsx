"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, CreditCard, ExternalLink, Loader2, Smartphone } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { UpiQrCode } from "@/components/website-builder/upi-qr-code";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface PublicPaymentMethods {
  upi: { upiId: string; payeeName: string; instructions?: string } | null;
  upiQr: { qrImageUrl: string; dynamicQrEnabled: boolean; upiId?: string; payeeName?: string } | null;
  razorpay: { keyId: string } | null;
}

interface StudioPaymentConfigResponse {
  config: {
    upi: { enabled: boolean; upiId: string; payeeName: string; instructions: string };
    upiQr: { enabled: boolean; qrImageUrl: string; dynamicQrEnabled: boolean };
    razorpay: { enabled: boolean; keyId: string };
  };
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function PublicPaymentWidget({
  slug,
  accent,
  defaultAmountInr = 499,
  heading = "Quick Payment",
  description = "Pay securely using any enabled payment option below.",
  isPreview = false,
}: {
  slug: string;
  accent: string;
  defaultAmountInr?: number;
  heading?: string;
  description?: string;
  isPreview?: boolean;
}) {
  const [methods, setMethods] = useState<PublicPaymentMethods | null>(null);
  const [amountInr, setAmountInr] = useState(defaultAmountInr > 0 ? String(defaultAmountInr) : "499");
  const [customerName, setCustomerName] = useState("");
  const [utrRef, setUtrRef] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    setAmountInr(defaultAmountInr > 0 ? String(defaultAmountInr) : "499");
  }, [defaultAmountInr]);

  useEffect(() => {
    if (!slug) return;
    let active = true;

    const loadMethods = () => {
      if (isPreview) {
        apiFetch<StudioPaymentConfigResponse>("/api/website/payments")
          .then((res) => {
            if (!active) return;
            const c = res.config;
            setMethods({
              upi:
                c.upi?.enabled && c.upi.upiId
                  ? {
                      upiId: c.upi.upiId,
                      payeeName: c.upi.payeeName || slug,
                      instructions: c.upi.instructions || "",
                    }
                  : null,
              upiQr:
                c.upiQr?.enabled && (c.upiQr.qrImageUrl || c.upi?.upiId)
                  ? {
                      qrImageUrl: c.upiQr.qrImageUrl || "",
                      dynamicQrEnabled: c.upiQr.dynamicQrEnabled ?? true,
                      upiId: c.upi?.upiId || "",
                      payeeName: c.upi?.payeeName || slug,
                    }
                  : null,
              razorpay:
                c.razorpay?.enabled && c.razorpay.keyId ? { keyId: c.razorpay.keyId } : null,
            });
          })
          .catch(() => {
            if (active) setMethods({ upi: null, upiQr: null, razorpay: null });
          });
      } else {
        apiFetch<{ methods: PublicPaymentMethods }>(`/api/public/site/${slug}/payments`)
          .then((res) => {
            if (active) setMethods(res.methods);
          })
          .catch(() => {
            if (active) setMethods({ upi: null, upiQr: null, razorpay: null });
          });
      }
    };

    loadMethods();
    window.addEventListener("startify:payments-updated", loadMethods);

    return () => {
      active = false;
      window.removeEventListener("startify:payments-updated", loadMethods);
    };
  }, [slug, isPreview]);

  const parsedAmount = Math.max(1, Number(amountInr) || 0);
  const amountMinor = Math.round(parsedAmount * 100);

  const effectiveUpiId = methods?.upi?.upiId || methods?.upiQr?.upiId || "";
  const effectivePayee = methods?.upi?.payeeName || methods?.upiQr?.payeeName || slug;

  const upiUri = effectiveUpiId
    ? `upi://pay?pa=${encodeURIComponent(effectiveUpiId)}&pn=${encodeURIComponent(
        effectivePayee
      )}&am=${parsedAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(heading)}`
    : "";

  async function submitUpiVerification(method: "UPI_LINK" | "UPI_QR") {
    if (isPreview) {
      toast.success("Preview mode: customer UPI reference will be logged for verification.");
      return;
    }
    if (utrRef.trim().length < 4) {
      toast.error("Please enter the UPI transaction / UTR reference number.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ transaction: { referenceId: string } }>(
        `/api/public/site/${slug}/payments`,
        {
          method: "POST",
          body: JSON.stringify({
            action: "upi_pending",
            method,
            amountMinor,
            upiTransactionRef: utrRef.trim(),
            customerName: customerName.trim() || undefined,
            note: heading,
          }),
        }
      );
      setSubmittedRef(res.transaction.referenceId);
      setUtrRef("");
      toast.success("Payment reference submitted for business verification.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to submit payment reference");
    } finally {
      setSubmitting(false);
    }
  }

  async function startRazorpayCheckout() {
    if (isPreview) {
      toast.success("Preview mode: Razorpay Checkout opens here on the live website.");
      return;
    }
    setSubmitting(true);
    try {
      if (!window.Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = "https://checkout.razorpay.com/v1/checkout.js";
          script.onload = () => resolve();
          script.onerror = () => reject(new Error("Failed to load Razorpay Checkout"));
          document.body.appendChild(script);
        });
      }

      const { order } = await apiFetch<{
        order: { keyId: string; orderId: string; amountMinor: number; currency: string; referenceId: string };
      }>(`/api/public/site/${slug}/payments`, {
        method: "POST",
        body: JSON.stringify({
          action: "razorpay_order",
          amountMinor,
          customerName: customerName.trim() || undefined,
          note: heading,
        }),
      });

      const rzp = new window.Razorpay!({
        key: order.keyId,
        amount: order.amountMinor,
        currency: order.currency,
        name: effectivePayee,
        description: heading,
        image: "https://startify.akashhalder.in/logo.png",
        theme: { color: "#2563EB" },
        order_id: order.orderId,
        prefill: { name: customerName || undefined },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          await apiFetch(`/api/public/site/${slug}/payments`, {
            method: "PATCH",
            body: JSON.stringify({
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            }),
          });
          setSubmittedRef(order.referenceId);
          toast.success("Payment verified and confirmed!");
        },
      });
      rzp.open();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not initiate Razorpay checkout");
    } finally {
      setSubmitting(false);
    }
  }

  const hasAnyMethod = Boolean(methods?.upi || methods?.upiQr || methods?.razorpay);

  return (
    <section className="rounded-2xl border border-border/70 bg-card p-6 shadow-sm">
      <h2 className="text-xl font-bold">{heading}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>

      {!methods ? (
        <p className="mt-3 text-xs text-muted-foreground">Loading payment options...</p>
      ) : !hasAnyMethod ? (
        <p className="mt-3 rounded-xl border border-dashed border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground">
          {isPreview
            ? "No payment methods enabled yet — click “UPI & Payments” in the top toolbar to enable UPI ID, UPI QR Code, or Razorpay."
            : "Online payment methods have not been enabled by this business yet."}
        </p>
      ) : (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              type="number"
              min={1}
              value={amountInr}
              onChange={(e) => setAmountInr(e.target.value)}
              placeholder="Amount (INR)"
            />
            <Input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Your name (optional)"
            />
          </div>

          {submittedRef && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Reference logged: {submittedRef}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            {methods.upi && (
              <a
                href={upiUri}
                onClick={(e) => {
                  if (isPreview) {
                    e.preventDefault();
                    toast.success("UPI App deep link ready for live mobile/desktop visitors.");
                  }
                }}
                className="inline-flex items-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
                style={{ backgroundColor: accent }}
              >
                <Smartphone className="mr-1.5 h-4 w-4" />
                Pay ₹{parsedAmount} via UPI App
                <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
              </a>
            )}
            {methods.razorpay && (
              <Button
                type="button"
                disabled={submitting}
                onClick={() => void startRazorpayCheckout()}
                style={{ backgroundColor: accent }}
                className="text-white"
              >
                {submitting ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <CreditCard className="mr-1.5 h-4 w-4" />
                )}
                Pay ₹{parsedAmount} with Razorpay
              </Button>
            )}
          </div>

          {(methods.upi || methods.upiQr) && (
            <div className="space-y-3 rounded-xl border border-border/60 bg-muted/30 p-4">
              {methods.upiQr && (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <UpiQrCode
                    uri={upiUri}
                    fallbackImageUrl={methods.upiQr.qrImageUrl}
                    size={136}
                    label="Scan & Pay UPI QR"
                    showDownload
                  />
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold">Scan & Pay ₹{parsedAmount} via any UPI app</p>
                    {effectiveUpiId && <p className="text-muted-foreground">UPI ID: {effectiveUpiId}</p>}
                    {methods.upi?.instructions && (
                      <p className="text-muted-foreground">{methods.upi.instructions}</p>
                    )}
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                      After paying, submit your 12-digit UTR below so the business can verify receipt.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={utrRef}
                  onChange={(e) => setUtrRef(e.target.value)}
                  placeholder="Enter 12-digit UPI UTR / Transaction Reference after paying"
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => void submitUpiVerification(methods.upiQr ? "UPI_QR" : "UPI_LINK")}
                >
                  Submit UTR for Verification
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
