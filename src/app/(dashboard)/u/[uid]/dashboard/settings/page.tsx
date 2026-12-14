"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import {
  Check,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  FileText,
  Loader2,
  Printer,
  Save,
  ShieldCheck,
  Sparkles,
  UserCircle2,
  X,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { PLAN_IDS, PLANS, type BillingInterval, type PlanId } from "@/lib/constants/plans";
import { formatMoney } from "@/lib/money";
import {
  downloadInvoicePdf,
  generateInvoicePdfBlobUrl,
  type PdfInvoiceInput,
} from "@/lib/pdf/invoice-pdf";
import { PaymentsPayoutsPanel } from "@/components/finance/payments-payouts-panel";
import { MediaUploader } from "@/components/media/media-uploader";
import { CustomDomainsPanel } from "@/components/website-builder/custom-domains-panel";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAlertDialog } from "@/components/ui/confirm-alert-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

interface BusinessSettingsDoc {
  name: string;
  logo?: string;
  description?: string;
  email?: string;
  phone?: string;
  address?: string;
  timezone: string;
  currency: string;
  taxInformation?: {
    gstin?: string;
    legalName?: string;
    defaultTaxRateBps?: number;
  };
  settings?: {
    bookingBufferMinutes?: number;
    whatsappNumber?: string;
    invoicePrefix?: string;
  };
}

interface UserProfileDoc {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

interface SubscriptionData {
  configured: boolean;
  testMode: boolean;
  subscription: {
    planId: PlanId;
    billingInterval: BillingInterval;
    status: string;
    currentPeriodEnd?: string;
    nextBillingAt?: string;
    gracePeriodEndsAt?: string;
    failedPaymentCount?: number;
    lastFailureReason?: string;
    cancelAtPeriodEnd?: boolean;
  };
  transactions?: Array<{
    id: string;
    planId: PlanId;
    billingInterval: BillingInterval;
    type: string;
    status: string;
    amountMinor: number;
    currency: string;
    invoiceNumber: string;
    paidAt?: string;
    createdAt: string;
  }>;
  usage: {
    customers: number;
    bookings: number;
    invoices: number;
    teamMembers: number;
    websites: number;
    aiRequestsThisMonth: number;
  };
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const initialTab =
    tabParam === "billing"
      ? "billing"
      : tabParam === "payouts"
        ? "payouts"
        : tabParam === "domains"
          ? "domains"
          : tabParam === "security" || tabParam === "account"
            ? "security"
            : "business";

  const [business, setBusiness] = useState<BusinessSettingsDoc | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [subData, setSubData] = useState<SubscriptionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [interval, setInterval] = useState<BillingInterval>("MONTHLY");
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [showPwd, setShowPwd] = useState(false);

  const loadSettings = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const [bizRes, subRes, meRes] = await Promise.all([
        apiFetch<{ business: BusinessSettingsDoc }>("/api/business"),
        apiFetch<SubscriptionData>("/api/subscriptions"),
        apiFetch<{ user: UserProfileDoc }>("/api/auth/me"),
      ]);
      setBusiness(bizRes.business);
      setSubData(subRes);
      setProfile(meRes.user);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, []);

  const [cancelSubOpen, setCancelSubOpen] = useState(false);
  const [previewSubInvoice, setPreviewSubInvoice] = useState<PdfInvoiceInput | null>(null);
  const [subPdfBlobUrl, setSubPdfBlobUrl] = useState<string | null>(null);
  const [subPdfGenerating, setSubPdfGenerating] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadSettings();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadSettings]);

  async function handleSaveBusiness(e: React.FormEvent) {
    e.preventDefault();
    if (!business) return;
    setSaving(true);
    try {
      await apiFetch("/api/business", {
        method: "PATCH",
        body: JSON.stringify({
          name: business.name,
          logo: business.logo || "",
          description: business.description,
          email: business.email || "",
          phone: business.phone,
          address: business.address,
          timezone: business.timezone,
          currency: business.currency,
          taxInformation: business.taxInformation,
          settings: business.settings,
        }),
      });
      toast.success("Business settings & logo saved");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ user: UserProfileDoc }>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          name: profile.name,
          avatar: profile.avatar || "",
        }),
      });
      setProfile(res.user);
      toast.success("Profile & avatar updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update profile");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify(passwords),
      });
      setPasswords({ currentPassword: "", newPassword: "" });
      toast.success("Password updated");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update password");
    } finally {
      setSaving(false);
    }
  }

  async function loadRazorpayScript(): Promise<boolean> {
    if (window.Razorpay) return true;
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async function handleUpgrade(planId: PlanId) {
    setSaving(true);
    try {
      const res = await apiFetch<{
        checkout: {
          mode: "order" | "subscription";
          keyId: string;
          orderId?: string;
          subscriptionId?: string;
          amountMinor: number;
          currency: string;
          planName: string;
        };
      }>("/api/subscriptions/checkout", {
        method: "POST",
        body: JSON.stringify({ planId, billingInterval: interval }),
      });

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast.error("Could not load Razorpay Checkout SDK.");
        return;
      }

      const rp = new window.Razorpay({
        key: res.checkout.keyId,
        amount: res.checkout.amountMinor,
        currency: res.checkout.currency,
        name: "Startify",
        description: res.checkout.planName,
        image: "https://startify.akashhalder.in/logo.png",
        theme: { color: "#2563EB" },
        ...(res.checkout.subscriptionId
          ? { subscription_id: res.checkout.subscriptionId }
          : { order_id: res.checkout.orderId }),
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id?: string;
          razorpay_subscription_id?: string;
          razorpay_signature: string;
        }) => {
          try {
            await apiFetch("/api/subscriptions/verify", {
              method: "POST",
              body: JSON.stringify({
                ...response,
                planId,
                billingInterval: interval,
              }),
            });
            toast.success("Subscription activated!");
            await loadSettings();
            router.refresh();
          } catch (err) {
            toast.error(err instanceof ApiClientError ? err.message : "Verification failed");
          }
        },
      });
      rp.open();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Checkout failed");
    } finally {
      setSaving(false);
    }
  }

  function handleCancelSubscription() {
    setCancelSubOpen(true);
  }

  async function confirmCancelSubscription() {
    setSaving(true);
    try {
      await apiFetch("/api/subscriptions/cancel", { method: "POST" });
      toast.success("Cancellation scheduled");
      setCancelSubOpen(false);
      await loadSettings();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to cancel");
    } finally {
      setSaving(false);
    }
  }

  async function handleDowngradeToFree() {
    setSaving(true);
    try {
      await apiFetch("/api/subscriptions/plan", {
        method: "POST",
        body: JSON.stringify({ targetPlanId: "FREE", billingInterval: interval }),
      });
      toast.success("Downgrade to Free scheduled at period end");
      await loadSettings();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Downgrade failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadSubscriptionInvoice(transactionId: string) {
    try {
      const res = await apiFetch<{ invoice: PdfInvoiceInput }>(
        `/api/subscriptions/invoices/${transactionId}`
      );
      await downloadInvoicePdf(res.invoice, {
        primaryColor: "#2563eb",
        businessLogoUrl: "/logo.png",
      });
      toast.success("Startify subscription invoice downloaded");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to download invoice");
    }
  }

  async function handlePreviewSubscriptionInvoice(transactionId: string) {
    setSubPdfBlobUrl(null);
    setSubPdfGenerating(true);
    try {
      const res = await apiFetch<{ invoice: PdfInvoiceInput }>(
        `/api/subscriptions/invoices/${transactionId}`
      );
      setPreviewSubInvoice(res.invoice);
      const url = await generateInvoicePdfBlobUrl(res.invoice, {
        primaryColor: "#2563eb",
        businessLogoUrl: "/logo.png",
      });
      setSubPdfBlobUrl(url);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load subscription invoice");
      setPreviewSubInvoice(null);
    } finally {
      setSubPdfGenerating(false);
    }
  }

  if (loading || !business || !subData || !profile) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Workspace Settings & Billing</h1>
        <p className="text-sm text-muted-foreground">
          Manage your user avatar, company logo (ImageKit), GST billing, security, and subscription.
        </p>
      </div>

      <Tabs defaultValue={initialTab}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
          <TabsTrigger value="business">Business Profile & Logo</TabsTrigger>
          <TabsTrigger value="domains">Custom Domains</TabsTrigger>
          <TabsTrigger value="billing">Subscription & Usage</TabsTrigger>
          <TabsTrigger value="payouts">Payments & Payouts</TabsTrigger>
          <TabsTrigger value="security">Profile, Avatar & Security</TabsTrigger>
        </TabsList>

        <TabsContent value="domains" className="mt-4">
          <CustomDomainsPanel />
        </TabsContent>

        <TabsContent value="payouts" className="mt-4">
          <PaymentsPayoutsPanel defaultEmail={business.email || profile.email} defaultName={business.name} />
        </TabsContent>

        <TabsContent value="business" className="mt-4">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">Business, Company Logo & GST Configuration</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveBusiness} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Company Logo (ImageKit)</Label>
                  <MediaUploader
                    category="logo"
                    label="Upload company logo"
                    value={business.logo}
                    onUploaded={(asset) => setBusiness({ ...business, logo: asset.url })}
                    onRemove={() => setBusiness({ ...business, logo: "" })}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Business Name</Label>
                    <Input
                      required
                      value={business.name}
                      onChange={(e) => setBusiness({ ...business, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={business.email ?? ""}
                      onChange={(e) => setBusiness({ ...business, email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Phone</Label>
                    <Input
                      value={business.phone ?? ""}
                      onChange={(e) => setBusiness({ ...business, phone: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>GSTIN</Label>
                    <Input
                      value={business.taxInformation?.gstin ?? ""}
                      onChange={(e) =>
                        setBusiness({
                          ...business,
                          taxInformation: { ...business.taxInformation, gstin: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Invoice Prefix</Label>
                    <Input
                      value={business.settings?.invoicePrefix ?? "INV"}
                      onChange={(e) =>
                        setBusiness({
                          ...business,
                          settings: { ...business.settings, invoicePrefix: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Booking Buffer (minutes)</Label>
                    <Input
                      type="number"
                      min={0}
                      max={120}
                      value={business.settings?.bookingBufferMinutes ?? 10}
                      onChange={(e) =>
                        setBusiness({
                          ...business,
                          settings: {
                            ...business.settings,
                            bookingBufferMinutes: Number(e.target.value),
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Address</Label>
                    <Input
                      value={business.address ?? ""}
                      onChange={(e) => setBusiness({ ...business, address: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Description</Label>
                    <Textarea
                      rows={3}
                      value={business.description ?? ""}
                      onChange={(e) => setBusiness({ ...business, description: e.target.value })}
                    />
                  </div>
                </div>
                <Button type="submit" disabled={saving}>
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Save Business Settings
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="billing" className="mt-4 space-y-6">
          <Card className="border-border/70">
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CreditCard className="h-4 w-4 text-primary" /> Current Plan:{" "}
                  {PLANS[subData.subscription.planId].name}
                </CardTitle>
                <CardDescription>
                  Status: {subData.subscription.status}
                  {subData.testMode ? " · Razorpay Test Mode" : ""}
                  {subData.subscription.currentPeriodEnd
                    ? ` · Renews ${new Date(subData.subscription.currentPeriodEnd).toDateString()}`
                    : ""}
                </CardDescription>
              </div>
              {subData.subscription.planId !== "FREE" && !subData.subscription.cancelAtPeriodEnd && (
                <Button variant="outline" size="sm" onClick={handleCancelSubscription} disabled={saving}>
                  Cancel at period end
                </Button>
              )}
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
              <div className="rounded-lg border border-border/60 p-3">
                <p className="text-muted-foreground">Customers</p>
                <p className="mt-1 text-lg font-bold">{subData.usage.customers}</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3">
                <p className="text-muted-foreground">Bookings</p>
                <p className="mt-1 text-lg font-bold">{subData.usage.bookings}</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3">
                <p className="text-muted-foreground">Invoices</p>
                <p className="mt-1 text-lg font-bold">{subData.usage.invoices}</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3">
                <p className="text-muted-foreground">Team</p>
                <p className="mt-1 text-lg font-bold">{subData.usage.teamMembers}</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3">
                <p className="text-muted-foreground">Websites</p>
                <p className="mt-1 text-lg font-bold">{subData.usage.websites}</p>
              </div>
              <div className="rounded-lg border border-border/60 p-3">
                <p className="text-muted-foreground">AI Used (Mo)</p>
                <p className="mt-1 text-lg font-bold">{subData.usage.aiRequestsThisMonth}</p>
              </div>
            </CardContent>
          </Card>

          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Available Plans</h2>
            <div className="inline-flex rounded-lg border border-border p-0.5">
              <Button
                size="xs"
                variant={interval === "MONTHLY" ? "default" : "ghost"}
                onClick={() => setInterval("MONTHLY")}
              >
                Monthly
              </Button>
              <Button
                size="xs"
                variant={interval === "YEARLY" ? "default" : "ghost"}
                onClick={() => setInterval("YEARLY")}
              >
                Yearly (2 mo free)
              </Button>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {PLAN_IDS.map((pid) => {
              const plan = PLANS[pid];
              const priceMinor =
                interval === "YEARLY" ? plan.yearlyPriceMinor : plan.monthlyPriceMinor;
              const isCurrent = subData.subscription.planId === pid;
              const isPopular = Boolean(plan.popular);
              return (
                <Card
                  key={pid}
                  className={
                    isPopular
                      ? "relative flex flex-col overflow-hidden rounded-3xl border-2 border-primary/60 bg-gradient-to-br from-blue-600 via-sky-500 to-cyan-500 p-2 text-white shadow-[0_24px_60px_-15px_rgba(59,130,246,0.5)]"
                      : "relative flex flex-col overflow-hidden rounded-3xl border border-border/70 bg-card/90 p-2 shadow-sm transition hover:border-primary/40"
                  }
                >
                  {isPopular && (
                    <div className="absolute right-5 top-5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-sm ring-1 ring-white/30">
                        <Sparkles className="h-3 w-3" /> Most Popular
                      </span>
                    </div>
                  )}
                  <CardHeader className="space-y-3 p-6">
                    <div>
                      <CardTitle className={`text-lg font-bold ${isPopular ? "text-white" : ""}`}>
                        {plan.name}
                      </CardTitle>
                      <CardDescription className={`mt-1 text-xs ${isPopular ? "text-blue-100" : ""}`}>
                        {plan.tagline}
                      </CardDescription>
                    </div>
                    <div className="flex items-end gap-1 pt-1">
                      <span className={`text-4xl font-black tracking-tight ${isPopular ? "text-white" : ""}`}>
                        {priceMinor === null
                          ? "Custom"
                          : priceMinor === 0
                            ? "Free"
                            : formatMoney(priceMinor, "INR")}
                      </span>
                      {priceMinor !== null && priceMinor > 0 && (
                        <span className={`mb-1 text-xs font-medium ${isPopular ? "text-blue-100" : "text-muted-foreground"}`}>
                          /{interval === "YEARLY" ? "yr" : "mo"}
                        </span>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="mt-auto flex flex-col gap-6 px-6 pb-6">
                    <ul className={`space-y-2.5 text-xs ${isPopular ? "text-blue-50" : "text-muted-foreground"}`}>
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-center gap-2.5">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                              isPopular ? "bg-white/20 text-white" : "bg-primary/10 text-primary"
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </span>
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>

                    {isCurrent ? (
                      <Button
                        className={`w-full rounded-full ${isPopular ? "bg-white/20 text-white hover:bg-white/30" : ""}`}
                        size="lg"
                        variant="outline"
                        disabled
                      >
                        Current Plan
                      </Button>
                    ) : pid === "FREE" ? (
                      subData.subscription.planId !== "FREE" && !subData.subscription.cancelAtPeriodEnd ? (
                        <Button
                          className="w-full rounded-full"
                          size="lg"
                          variant="outline"
                          disabled={saving}
                          onClick={() => void handleDowngradeToFree()}
                        >
                          Downgrade to Free
                        </Button>
                      ) : (
                        <Button className="w-full rounded-full" size="lg" variant="outline" disabled>
                          Base Tier
                        </Button>
                      )
                    ) : pid === "ENTERPRISE" ? (
                      <Button className="w-full rounded-full" size="lg" variant="outline" disabled>
                        Contact Sales
                      </Button>
                    ) : (
                      <Button
                        className={`w-full rounded-full cursor-pointer font-bold ${
                          isPopular
                            ? "bg-white text-blue-600 shadow-lg hover:bg-blue-50"
                            : "bg-linear-to-r from-blue-600 to-cyan-500 text-white"
                        }`}
                        size="lg"
                        disabled={saving}
                        onClick={() => void handleUpgrade(pid)}
                      >
                        Upgrade with Razorpay
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {subData.subscription.status === "PAST_DUE" && subData.subscription.gracePeriodEndsAt && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200">
              <strong>Payment Past Due — Grace Period Active:</strong>{" "}
              {subData.subscription.lastFailureReason || "Your last renewal payment failed."}{" "}
              Update or renew before{" "}
              <strong>{new Date(subData.subscription.gracePeriodEndsAt).toLocaleDateString()}</strong>{" "}
              to avoid falling back to the Free tier.
            </div>
          )}

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="text-base">SaaS Subscription Payment History &amp; Invoices</CardTitle>
              <CardDescription>
                Download GST-compliant PDF invoices for your Startify workspace subscription payments.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!subData.transactions || subData.transactions.length === 0 ? (
                <p className="py-4 text-xs text-muted-foreground">No subscription transactions yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Invoice</th>
                        <th className="py-2 pr-4">Plan</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 pr-4 text-right">Amount</th>
                        <th className="py-2 text-right">PDF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {subData.transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2.5 pr-4">
                            {new Date(tx.paidAt || tx.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-2.5 pr-4 font-mono">{tx.invoiceNumber}</td>
                          <td className="py-2.5 pr-4">
                            {tx.planId} ({tx.billingInterval})
                          </td>
                          <td className="py-2.5 pr-4">{tx.status}</td>
                          <td className="py-2.5 pr-4 text-right font-semibold">
                            {formatMoney(tx.amountMinor, tx.currency)}
                          </td>
                          <td className="py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => void handlePreviewSubscriptionInvoice(tx.id)}
                              >
                                <FileText className="mr-1 h-3 w-3" /> View
                              </Button>
                              <Button
                                size="xs"
                                variant="outline"
                                onClick={() => void handleDownloadSubscriptionInvoice(tx.id)}
                              >
                                <Download className="mr-1 h-3 w-3" /> PDF
                              </Button>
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
        </TabsContent>

        <TabsContent value="security" className="mt-4 grid gap-6 lg:grid-cols-2">
          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCircle2 className="h-4 w-4 text-primary" /> Profile & Avatar
              </CardTitle>
              <CardDescription>
                Google sign-ups use your Google photo by default, or upload a custom avatar via ImageKit.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Your Avatar (ImageKit)</Label>
                  <MediaUploader
                    category="staff"
                    label="Upload profile avatar"
                    value={profile.avatar}
                    onUploaded={(asset) => setProfile({ ...profile, avatar: asset.url })}
                    onRemove={() => setProfile({ ...profile, avatar: "" })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Full Name</Label>
                  <Input
                    required
                    minLength={2}
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  />
                </div>
                <Button type="submit" disabled={saving}>
                  Save Profile
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-border/70">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-primary" /> Change Password
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-3">
                <div className="space-y-1">
                  <Label>Current Password</Label>
                  <div className="relative">
                    <Input
                      type={showPwd ? "text" : "password"}
                      required
                      value={passwords.currentPassword}
                      onChange={(e) =>
                        setPasswords({ ...passwords, currentPassword: e.target.value })
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    >
                      {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>New Password</Label>
                  <Input
                    type={showPwd ? "text" : "password"}
                    required
                    minLength={8}
                    value={passwords.newPassword}
                    onChange={(e) =>
                      setPasswords({ ...passwords, newPassword: e.target.value })
                    }
                  />
                </div>
                <Button type="submit" disabled={saving}>
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="border-destructive/50 bg-destructive/5">
            <CardHeader>
              <CardTitle className="text-destructive">Danger Zone</CardTitle>
              <CardDescription>
                Permanently delete your organisation and all associated business data (customers,
                bookings, invoices, website, and media). This action cannot be undone.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button type="button" variant="destructive" disabled={saving}>
                      Delete All Business Data &amp; Organisation
                    </Button>
                  }
                />
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete Business Data &amp; Organisation?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will permanently delete your organisation and all associated data
                      (customers, bookings, invoices, website, and media). This action cannot be
                      undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      variant="destructive"
                      disabled={saving}
                      onClick={async () => {
                        setSaving(true);
                        try {
                          await apiFetch("/api/business", { method: "DELETE" });
                          toast.success("Business data and organisation deleted");
                          window.location.href = "/onboarding";
                        } catch (err) {
                          toast.error(err instanceof ApiClientError ? err.message : "Delete failed");
                        } finally {
                          setSaving(false);
                        }
                      }}
                    >
                      Yes, delete everything
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ConfirmAlertDialog
        open={cancelSubOpen}
        onOpenChange={setCancelSubOpen}
        title="Cancel Subscription?"
        description="Schedule subscription cancellation at the end of the current billing cycle?"
        confirmLabel="Confirm Cancellation"
        loading={saving}
        onConfirm={confirmCancelSubscription}
      />

      <Dialog
        open={Boolean(previewSubInvoice)}
        onOpenChange={(open) => {
          if (!open) {
            setPreviewSubInvoice(null);
            setSubPdfBlobUrl(null);
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="max-h-[94vh] overflow-hidden border-border/80 bg-muted/40 p-0 sm:max-w-4xl"
        >
          {previewSubInvoice && (
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-background/95 px-5 py-3 backdrop-blur">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  <span className="text-sm font-semibold">
                    {previewSubInvoice.invoiceNumber}.pdf
                  </span>
                  <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    {previewSubInvoice.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      void downloadInvoicePdf(previewSubInvoice, {
                        primaryColor: "#2563eb",
                        businessLogoUrl: "/logo.png",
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
                      if (subPdfBlobUrl) {
                        window.open(subPdfBlobUrl, "_blank", "noopener,noreferrer");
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
                      setPreviewSubInvoice(null);
                      setSubPdfBlobUrl(null);
                    }}
                    aria-label="Close invoice preview"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="h-[78vh] w-full bg-slate-900 p-3 sm:p-4">
                {subPdfGenerating || !subPdfBlobUrl ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-300">
                    <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
                    <span className="text-xs">Rendering Startify subscription invoice PDF...</span>
                  </div>
                ) : (
                  <iframe
                    title={`Startify Invoice ${previewSubInvoice.invoiceNumber} PDF`}
                    src={subPdfBlobUrl}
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

export default function SettingsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <SettingsContent />
    </Suspense>
  );
}
