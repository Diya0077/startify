"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  Ban,
  CheckCircle2,
  Download,
  FileText,
  Landmark,
  Loader2,
  Printer,
  RefreshCw,
  TrendingUp,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { PLAN_IDS, type BillingInterval, type PlanId } from "@/lib/constants/plans";
import { formatMoney } from "@/lib/money";
import {
  downloadInvoicePdf,
  generateInvoicePdfBlobUrl,
  type PdfInvoiceInput,
} from "@/lib/pdf/invoice-pdf";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AdminFinancePayload {
  capabilities: {
    gatewayConfigured: boolean;
    testMode: boolean;
    routeEnabled: boolean;
    routeApprovedLive: boolean;
    livePayoutsEnabled: boolean;
    statusMessage: string;
  };
  saas: {
    activeSubscriptionsCount: number;
    freeWorkspacesCount: number;
    paidWorkspacesCount: number;
    mrrMinor: number;
    arrMinor: number;
    totalCapturedRevenueMinor: number;
    upgradesCount: number;
    cancellationsCount: number;
    failedPaymentsCount: number;
    planDistribution: Array<{ planId: string; count: number }>;
    recentTransactions: Array<{
      id: string;
      businessName: string;
      planId: string;
      billingInterval: string;
      type: string;
      status: string;
      amountMinor: number;
      invoiceNumber: string;
      createdAt: string;
    }>;
  };
  marketplace: {
    totalCourseGmvMinor: number;
    courseTransactionsCount: number;
    totalCreatorEarningsMinor: number;
    totalStartifyCommissionMinor: number;
    pendingCreatorPayoutsMinor: number;
    settledCreatorPayoutsMinor: number;
    refundsCount: number;
    refundsMinor: number;
    disputesCount: number;
    disputesMinor: number;
    failedTransactionsCount: number;
  };
  revenueOverTime: Array<{
    month: string;
    saasRevenueMinor: number;
    marketplaceGmvMinor: number;
    platformCommissionMinor: number;
  }>;
  creators: Array<{
    businessId: string;
    businessName: string;
    ownerName: string;
    ownerEmail: string;
    totalCourses: number;
    publishedCourses: number;
    courseSalesCount: number;
    grossSalesMinor: number;
    creatorEarningsMinor: number;
    settledPayoutsMinor: number;
    failedPayoutsCount: number;
    openDisputesCount: number;
    marketplaceSellingEnabled: boolean;
    marketplaceSuspendedReason?: string;
    payoutAccount: {
      status: string;
      linkedAccountId?: string;
      maskedAccountNumber?: string;
      bankName?: string;
      ifscPrefix?: string;
      isTestMode: boolean;
    };
  }>;
  subscriptions: Array<{
    businessId: string;
    businessName: string;
    ownerEmail: string;
    planId: PlanId;
    billingInterval: BillingInterval;
    status: string;
    currentPeriodEnd?: string;
    gracePeriodEndsAt?: string;
    failedPaymentCount: number;
    cancelAtPeriodEnd: boolean;
  }>;
  payouts: Array<{
    id: string;
    businessId: string;
    businessName: string;
    amountMinor: number;
    status: string;
    providerMode: string;
    reconciliationStatus: string;
    initiatedAt: string;
  }>;
  transfers: Array<{
    id: string;
    businessName: string;
    providerTransferId?: string;
    amountMinor: number;
    status: string;
    createdAt: string;
  }>;
  refunds: Array<{
    id: string;
    category: string;
    businessName: string;
    sourcePaymentId: string;
    amountMinor: number;
    creatorRecoveryMode: string;
    status: string;
    reason: string;
    createdAt: string;
  }>;
  disputes: Array<{
    id: string;
    category: string;
    businessName: string;
    providerDisputeId: string;
    sourcePaymentId: string;
    amountMinor: number;
    status: string;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: string;
    actorEmail: string;
    category: string;
    action: string;
    reason: string;
    createdAt: string;
  }>;
}

export function AdminFinancePanel() {
  const [data, setData] = useState<AdminFinancePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Manual subscription adjustment modal state
  const [adjBizId, setAdjBizId] = useState("");
  const [adjPlan, setAdjPlan] = useState<PlanId>("GROWTH");
  const [adjInterval, setAdjInterval] = useState<BillingInterval>("MONTHLY");
  const [adjStatus, setAdjStatus] = useState<"ACTIVE" | "PAST_DUE" | "CANCELLED">("ACTIVE");
  const [adjDays, setAdjDays] = useState("30");
  const [adjReason, setAdjReason] = useState("");
  const [previewInvoice, setPreviewInvoice] = useState<PdfInvoiceInput | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);

  async function handleViewAdminSubInvoice(txId: string) {
    setPdfBlobUrl(null);
    setPdfGenerating(true);
    try {
      const res = await apiFetch<{ invoice: PdfInvoiceInput }>(
        `/api/admin/finance/subscription-invoice/${txId}`
      );
      setPreviewInvoice(res.invoice);
      const url = await generateInvoicePdfBlobUrl(res.invoice, {
        primaryColor: "#2563EB",
        businessLogoUrl: "/logo.png",
      });
      setPdfBlobUrl(url);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load invoice");
      setPreviewInvoice(null);
    } finally {
      setPdfGenerating(false);
    }
  }

  async function handleDownloadAdminSubInvoice(txId: string) {
    try {
      const res = await apiFetch<{ invoice: PdfInvoiceInput }>(
        `/api/admin/finance/subscription-invoice/${txId}`
      );
      await downloadInvoicePdf(res.invoice, {
        primaryColor: "#2563EB",
        businessLogoUrl: "/logo.png",
      });
      toast.success("Startify invoice downloaded");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to download invoice");
    }
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<AdminFinancePayload>("/api/admin/finance");
      setData(res);
      if (res.subscriptions[0] && !adjBizId) {
        setAdjBizId(res.subscriptions[0].businessId);
      }
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load admin finance");
    } finally {
      setLoading(false);
    }
  }, [adjBizId]);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function runAction(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    try {
      await apiFetch("/api/admin/finance", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast.success(successMsg);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  if (loading || !data) {
    return <Skeleton className="h-96 w-full" />;
  }

  const revenueChartConfig: ChartConfig = {
    SaaS: { label: "SaaS Revenue (₹)", color: "var(--chart-1)" },
    Commission: { label: "Startify 20% Commission (₹)", color: "var(--chart-3)" },
    MarketplaceGMV: { label: "Course GMV (₹)", color: "var(--chart-2)" },
  };

  const chartData = data.revenueOverTime.map((pt) => ({
    month: pt.month,
    SaaS: Math.round(pt.saasRevenueMinor / 100),
    Commission: Math.round(pt.platformCommissionMinor / 100),
    MarketplaceGMV: Math.round(pt.marketplaceGmvMinor / 100),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card p-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold">Startify Financial Control Center</h2>
            <Badge variant={data.capabilities.livePayoutsEnabled ? "default" : "secondary"}>
              {data.capabilities.livePayoutsEnabled
                ? "Live Route Active"
                : data.capabilities.testMode
                  ? "Test Mode"
                  : "Gateway Live (Route Unapproved)"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">{data.capabilities.statusMessage}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              runAction(
                { action: "reconcile_transfers", reason: "Manual admin reconciliation run" },
                "Transfers reconciled"
              )
            }
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Reconcile Transfers
          </Button>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Refresh
          </Button>
        </div>
      </div>

      <Tabs defaultValue="saas" className="space-y-4">
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="saas">SaaS Revenue</TabsTrigger>
          <TabsTrigger value="marketplace">Course Marketplace</TabsTrigger>
          <TabsTrigger value="creators">Creators ({data.creators.length})</TabsTrigger>
          <TabsTrigger value="subscriptions">Subscriptions ({data.subscriptions.length})</TabsTrigger>
          <TabsTrigger value="risk">Refunds, Disputes &amp; Audit</TabsTrigger>
        </TabsList>

        {/* 1. SaaS Revenue */}
        <TabsContent value="saas" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">MRR / ARR</p>
                <p className="mt-1 text-xl font-bold">{formatMoney(data.saas.mrrMinor, "INR")}</p>
                <p className="text-[11px] text-muted-foreground">
                  ARR: {formatMoney(data.saas.arrMinor, "INR")}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Active Paid / Free</p>
                <p className="mt-1 text-xl font-bold">
                  {data.saas.paidWorkspacesCount} / {data.saas.freeWorkspacesCount}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {data.saas.activeSubscriptionsCount} active paid subscriptions
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Captured SaaS Revenue</p>
                <p className="mt-1 text-xl font-bold text-emerald-600">
                  {formatMoney(data.saas.totalCapturedRevenueMinor, "INR")}
                </p>
                <p className="text-[11px] text-muted-foreground">Upgrades: {data.saas.upgradesCount}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Cancellations &amp; Failures</p>
                <p className="mt-1 text-xl font-bold">
                  {data.saas.cancellationsCount} / {data.saas.failedPaymentsCount}
                </p>
                <p className="text-[11px] text-muted-foreground">Cancel scheduled / failed payments</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Plan Distribution</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {data.saas.planDistribution.map((p) => (
                    <Badge key={p.planId} variant="outline" className="text-[10px]">
                      {p.planId}: {p.count}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-sm">
                <TrendingUp className="h-4 w-4 text-primary" />
                Platform Revenue Over Time (Separated: SaaS vs Startify 20% Commission vs Course GMV)
              </CardTitle>
              <CardDescription className="text-xs">
                Monthly comparison of Startify SaaS revenue, 20% marketplace commission, and gross course GMV
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <ChartContainer config={revenueChartConfig} className="h-[260px] w-full">
                <BarChart data={chartData} margin={{ left: 4, right: 12, top: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.25} />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    fontSize={11}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={54}
                    fontSize={11}
                    tickFormatter={(val) => `₹${Number(val).toLocaleString("en-IN")}`}
                  />
                  <ChartTooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                    content={<ChartTooltipContent indicator="dashed" />}
                  />
                  <Bar
                    dataKey="SaaS"
                    fill="var(--color-SaaS)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="Commission"
                    fill="var(--color-Commission)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                  <Bar
                    dataKey="MarketplaceGMV"
                    fill="var(--color-MarketplaceGMV)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Subscription Renewal &amp; Payment History</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Invoice</th>
                    <th className="py-2 pr-4">Workspace</th>
                    <th className="py-2 pr-4">Plan</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4 text-right">Amount</th>
                    <th className="py-2 text-right">Invoice PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data.saas.recentTransactions.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 pr-4 font-mono">{t.invoiceNumber}</td>
                      <td className="py-2 pr-4">{t.businessName}</td>
                      <td className="py-2 pr-4">
                        {t.planId} ({t.billingInterval})
                      </td>
                      <td className="py-2 pr-4">{t.type}</td>
                      <td className="py-2 pr-4">
                        <Badge variant={t.status === "CAPTURED" ? "default" : "destructive"}>
                          {t.status}
                        </Badge>
                      </td>
                      <td className="py-2 pr-4 text-right font-semibold">
                        {formatMoney(t.amountMinor, "INR")}
                      </td>
                      <td className="py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => void handleViewAdminSubInvoice(t.id)}
                          >
                            <FileText className="mr-1 h-3 w-3" /> View
                          </Button>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => void handleDownloadAdminSubInvoice(t.id)}
                          >
                            <Download className="mr-1 h-3 w-3" /> PDF
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. Course Marketplace Revenue */}
        <TabsContent value="marketplace" className="space-y-4">
          <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3 text-xs text-muted-foreground">
            <strong>Accounting Separation:</strong> Only the <strong>20% Startify Commission</strong> is recognized as platform revenue. The <strong>80% Creator Earnings</strong> remain creator liability/payable and are never counted as Startify revenue.
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Course GMV ({data.marketplace.courseTransactionsCount} tx)</p>
                <p className="mt-1 text-xl font-bold">
                  {formatMoney(data.marketplace.totalCourseGmvMinor, "INR")}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Failed: {data.marketplace.failedTransactionsCount}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Startify Commission Revenue (20%)</p>
                <p className="mt-1 text-xl font-bold text-emerald-600">
                  {formatMoney(data.marketplace.totalStartifyCommissionMinor, "INR")}
                </p>
                <p className="text-[11px] text-muted-foreground">Platform revenue only</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Creator Earnings (80%)</p>
                <p className="mt-1 text-xl font-bold">
                  {formatMoney(data.marketplace.totalCreatorEarningsMinor, "INR")}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Pending: {formatMoney(data.marketplace.pendingCreatorPayoutsMinor, "INR")} · Settled:{" "}
                  {formatMoney(data.marketplace.settledCreatorPayoutsMinor, "INR")}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">Refunds &amp; Chargebacks</p>
                <p className="mt-1 text-xl font-bold text-rose-600">
                  {formatMoney(data.marketplace.refundsMinor + data.marketplace.disputesMinor, "INR")}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {data.marketplace.refundsCount} refunds · {data.marketplace.disputesCount} disputes
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Transfers &amp; Payout Settlement Queue</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Transfer Ref</th>
                    <th className="py-2 pr-4">Creator</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 text-right">Test-Mode Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data.transfers.map((tr) => (
                    <tr key={tr.id}>
                      <td className="py-2 pr-4 font-mono">{tr.providerTransferId || tr.id}</td>
                      <td className="py-2 pr-4">{tr.businessName}</td>
                      <td className="py-2 pr-4">
                        <Badge variant={tr.status === "SETTLED" ? "default" : "secondary"}>
                          {tr.status}
                        </Badge>
                      </td>
                      <td className="py-2 pr-4 font-semibold">
                        {formatMoney(tr.amountMinor, "INR")}
                      </td>
                      <td className="py-2 text-right">
                        {data.capabilities.testMode &&
                          tr.providerTransferId &&
                          tr.status !== "SETTLED" &&
                          tr.status !== "FAILED" && (
                            <div className="inline-flex gap-1">
                              <Button
                                size="xs"
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    {
                                      action: "transition_transfer_test",
                                      providerTransferId: tr.providerTransferId,
                                      targetStatus: "SETTLED",
                                      reason: "Test-mode settlement webhook simulation by finance admin",
                                    },
                                    "Transfer marked settled (test mode)"
                                  )
                                }
                              >
                                Mark Settled
                              </Button>
                              <Button
                                size="xs"
                                variant="destructive"
                                disabled={busy}
                                onClick={() =>
                                  runAction(
                                    {
                                      action: "transition_transfer_test",
                                      providerTransferId: tr.providerTransferId,
                                      targetStatus: "FAILED",
                                      reason: "Test-mode failed transfer",
                                    },
                                    "Transfer marked failed"
                                  )
                                }
                              >
                                Fail
                              </Button>
                            </div>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. Creator Management */}
        <TabsContent value="creators" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Creators &amp; Payout Verification</CardTitle>
              <CardDescription>
                Masked payout account details and selling controls restricted to authorized finance administrators.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.creators.map((c) => (
                <div
                  key={c.businessId}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/70 p-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{c.businessName}</span>
                      <Badge variant={c.marketplaceSellingEnabled ? "default" : "destructive"}>
                        {c.marketplaceSellingEnabled ? "Selling Active" : "Selling Suspended"}
                      </Badge>
                      <Badge variant="outline">KYC: {c.payoutAccount.status}</Badge>
                    </div>
                    <p className="text-muted-foreground">
                      Owner: {c.ownerName} ({c.ownerEmail}) · Courses: {c.publishedCourses}/{c.totalCourses} · Sales: {c.courseSalesCount}
                    </p>
                    <p className="text-muted-foreground">
                      Gross: {formatMoney(c.grossSalesMinor, "INR")} · Earnings: {formatMoney(c.creatorEarningsMinor, "INR")} · Settled: {formatMoney(c.settledPayoutsMinor, "INR")} · Account:{" "}
                      {c.payoutAccount.bankName || "N/A"} {c.payoutAccount.maskedAccountNumber || ""} ({c.payoutAccount.linkedAccountId || "unlinked"})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {c.payoutAccount.linkedAccountId &&
                      c.payoutAccount.status !== "ACTIVE" &&
                      data.capabilities.testMode && (
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              {
                                action: "update_payout_account_status",
                                businessId: c.businessId,
                                status: "ACTIVE",
                                reason: "Admin approved test-mode KYC verification",
                              },
                              "Creator payout account activated (test mode)"
                            )
                          }
                        >
                          <CheckCircle2 className="mr-1 h-3 w-3 text-emerald-600" />
                          Approve KYC (Test)
                        </Button>
                      )}
                    <Button
                      size="xs"
                      variant={c.marketplaceSellingEnabled ? "destructive" : "outline"}
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          {
                            action: "toggle_creator_selling",
                            businessId: c.businessId,
                            enabled: !c.marketplaceSellingEnabled,
                            reason: c.marketplaceSellingEnabled
                              ? "Suspended by finance admin for compliance review"
                              : "Compliance review cleared by finance admin",
                          },
                          c.marketplaceSellingEnabled ? "Creator selling suspended" : "Creator selling restored"
                        )
                      }
                    >
                      <Ban className="mr-1 h-3 w-3" />
                      {c.marketplaceSellingEnabled ? "Suspend Selling" : "Restore Selling"}
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. Subscription Management */}
        <TabsContent value="subscriptions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Authorized Manual Subscription Adjustment</CardTitle>
              <CardDescription>All manual plan/status changes require a reason and write to AdminAuditLog.</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runAction(
                    {
                      action: "adjust_subscription",
                      businessId: adjBizId,
                      planId: adjPlan,
                      billingInterval: adjInterval,
                      status: adjStatus,
                      extendDays: Number(adjDays || 0),
                      reason: adjReason,
                    },
                    "Subscription adjusted & audit-logged"
                  );
                  setAdjReason("");
                }}
                className="grid gap-3 sm:grid-cols-6"
              >
                <div className="sm:col-span-2">
                  <Label className="text-xs">Business</Label>
                  <Select value={adjBizId} onValueChange={(v) => v && setAdjBizId(v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select business" />
                    </SelectTrigger>
                    <SelectContent>
                      {data.subscriptions.map((s) => (
                        <SelectItem key={s.businessId} value={s.businessId}>
                          {s.businessName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Plan</Label>
                  <Select value={adjPlan} onValueChange={(v) => v && setAdjPlan(v as PlanId)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PLAN_IDS.map((pid) => (
                        <SelectItem key={pid} value={pid}>
                          {pid}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Status</Label>
                  <Select value={adjStatus} onValueChange={(v) => v && setAdjStatus(v as typeof adjStatus)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                      <SelectItem value="PAST_DUE">PAST_DUE</SelectItem>
                      <SelectItem value="CANCELLED">CANCELLED</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Extend (Days)</Label>
                  <Input type="number" min={0} value={adjDays} onChange={(e) => setAdjDays(e.target.value)} />
                </div>
                <div>
                  <Label className="text-xs">Interval</Label>
                  <Select value={adjInterval} onValueChange={(v) => v && setAdjInterval(v as BillingInterval)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MONTHLY">MONTHLY</SelectItem>
                      <SelectItem value="YEARLY">YEARLY</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="sm:col-span-5">
                  <Input
                    required
                    placeholder="Audit reason for manual adjustment (e.g. Enterprise SLA extension)"
                    value={adjReason}
                    onChange={(e) => setAdjReason(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={busy || !adjBizId}>
                  Apply Adjustment
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">All Business Subscriptions</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Workspace</th>
                    <th className="py-2 pr-4">Plan</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Renewal / Grace</th>
                    <th className="py-2 text-right">Failures</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data.subscriptions.map((s) => (
                    <tr key={s.businessId}>
                      <td className="py-2 pr-4">
                        <div className="font-semibold">{s.businessName}</div>
                        <div className="text-[11px] text-muted-foreground">{s.ownerEmail}</div>
                      </td>
                      <td className="py-2 pr-4">
                        {s.planId} ({s.billingInterval})
                      </td>
                      <td className="py-2 pr-4">
                        <Badge variant={s.status === "ACTIVE" ? "default" : "destructive"}>
                          {s.status}
                        </Badge>
                      </td>
                      <td className="py-2 pr-4">
                        {s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toLocaleDateString() : "-"}
                        {s.gracePeriodEndsAt
                          ? ` (Grace: ${new Date(s.gracePeriodEndsAt).toLocaleDateString()})`
                          : ""}
                      </td>
                      <td className="py-2 text-right">{s.failedPaymentCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 5. Refunds, Disputes & Audit */}
        <TabsContent value="risk" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Refunds ({data.refunds.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {data.refunds.length === 0 ? (
                  <p className="text-muted-foreground">No refunds recorded.</p>
                ) : (
                  data.refunds.map((r) => (
                    <div key={r.id} className="rounded-lg border border-border/60 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{r.businessName}</span>
                        <Badge variant="outline">{r.category}</Badge>
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        {formatMoney(r.amountMinor, "INR")} · Recovery: {r.creatorRecoveryMode} · {r.reason}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Disputes &amp; Chargebacks ({data.disputes.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {data.disputes.length === 0 ? (
                  <p className="text-muted-foreground">No disputes recorded.</p>
                ) : (
                  data.disputes.map((d) => (
                    <div key={d.id} className="rounded-lg border border-border/60 p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">
                          {d.businessName} ({d.providerDisputeId})
                        </span>
                        <Badge variant={d.status === "LOST" ? "destructive" : "secondary"}>
                          {d.status}
                        </Badge>
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        {formatMoney(d.amountMinor, "INR")} · {d.category}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Admin Financial Audit Trail</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {data.auditLogs.length === 0 ? (
                <p className="text-muted-foreground">No admin audit events recorded yet.</p>
              ) : (
                data.auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 p-2.5"
                  >
                    <div>
                      <span className="font-semibold">{log.action}</span> ·{" "}
                      <span className="text-muted-foreground">{log.actorEmail}</span>
                      <p className="text-muted-foreground">{log.reason}</p>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Admin Startify-Branded Subscription Invoice PDF Modal */}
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
                  <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    {previewInvoice.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={() =>
                      void downloadInvoicePdf(previewInvoice, {
                        primaryColor: "#2563EB",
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
                    <span className="text-xs">Rendering Startify subscription invoice PDF...</span>
                  </div>
                ) : (
                  <iframe
                    title={`Startify Invoice ${previewInvoice.invoiceNumber} PDF`}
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
