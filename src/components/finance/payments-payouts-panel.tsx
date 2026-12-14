"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  Banknote,
  Info,
  Landmark,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

interface FinanceDashboardPayload {
  capabilities: {
    gatewayConfigured: boolean;
    testMode: boolean;
    routeEnabled: boolean;
    routeApprovedLive: boolean;
    livePayoutsEnabled: boolean;
    statusMessage: string;
  };
  creatorProfile: {
    marketplaceSellingEnabled: boolean;
    marketplaceSuspendedReason?: string;
  };
  agreement: {
    creatorShareBps: number;
    platformCommissionBps: number;
  };
  payoutAccount: {
    id?: string;
    provider: string;
    linkedAccountId?: string;
    status:
      | "NOT_CONNECTED"
      | "ONBOARDING_STARTED"
      | "KYC_PENDING"
      | "UNDER_REVIEW"
      | "ACTIVE"
      | "REJECTED"
      | "RESTRICTED";
    maskedAccountNumber?: string;
    ifscPrefix?: string;
    bankName?: string;
    beneficiaryNameMasked?: string;
    isTestMode: boolean;
    lastVerifiedAt?: string;
    failureReason?: string;
  };
  metrics: {
    totalCourseSalesCount: number;
    grossCourseRevenueMinor: number;
    creatorEarningsMinor: number;
    startifyCommissionMinor: number;
    pendingEarningsMinor: number;
    eligibleForPayoutMinor: number;
    negativeAdjustmentMinor: number;
    processingPayoutsMinor: number;
    settledPayoutsMinor: number;
    failedPayoutsMinor: number;
    refundedMinor: number;
    refundedCount: number;
    disputedMinor: number;
    disputedCount: number;
  };
  payouts: Array<{
    id: string;
    amountMinor: number;
    currency: string;
    status: string;
    providerMode: string;
    reconciliationStatus: string;
    initiatedAt: string;
    settledAt?: string;
    failureReason?: string;
  }>;
  transfers: Array<{
    id: string;
    providerTransferId?: string;
    linkedAccountId: string;
    amountMinor: number;
    status: string;
    settlementId?: string;
    failureReason?: string;
    createdAt: string;
  }>;
  refunds: Array<{
    id: string;
    category: string;
    sourcePaymentId: string;
    amountMinor: number;
    creatorReversalMinor: number;
    creatorRecoveryMode: string;
    status: string;
    reason: string;
    createdAt: string;
  }>;
  disputes: Array<{
    id: string;
    providerDisputeId: string;
    sourcePaymentId: string;
    amountMinor: number;
    status: string;
    reasonDescription?: string;
    createdAt: string;
  }>;
}

const STATUS_BADGE_MAP: Record<
  FinanceDashboardPayload["payoutAccount"]["status"],
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  NOT_CONNECTED: { label: "Not connected", variant: "secondary" },
  ONBOARDING_STARTED: { label: "Onboarding started", variant: "outline" },
  KYC_PENDING: { label: "KYC pending", variant: "outline" },
  UNDER_REVIEW: { label: "Under review", variant: "outline" },
  ACTIVE: { label: "Active", variant: "default" },
  REJECTED: { label: "Rejected", variant: "destructive" },
  RESTRICTED: { label: "Restricted", variant: "destructive" },
};

export function PaymentsPayoutsPanel({
  defaultEmail,
  defaultName,
}: {
  defaultEmail?: string;
  defaultName?: string;
}) {
  const [data, setData] = useState<FinanceDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const [legalBusinessName, setLegalBusinessName] = useState(defaultName || "");
  const [businessType, setBusinessType] = useState("individual");
  const [contactName, setContactName] = useState(defaultName || "");
  const [email, setEmail] = useState(defaultEmail || "");
  const [phone, setPhone] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountLast4, setAccountLast4] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [pan, setPan] = useState("");
  const [gst, setGst] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<FinanceDashboardPayload>("/api/finance/payout-account");
      setData(res);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load payout dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleStartOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch("/api/finance/payout-account", {
        method: "POST",
        body: JSON.stringify({
          legalBusinessName,
          businessType,
          contactName,
          email,
          phone,
          bankName: bankName || undefined,
          accountNumberLast4OrRaw: accountLast4 || undefined,
          ifscCode: ifscCode || undefined,
          pan: pan || undefined,
          gst: gst || undefined,
        }),
      });
      toast.success("Payout account onboarding initiated!");
      setShowOnboarding(false);
      setAccountLast4("");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Onboarding failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSyncStatus() {
    setSubmitting(true);
    try {
      await apiFetch("/api/finance/payout-account", { method: "PATCH" });
      toast.success("Synced verification status");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Status sync failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestPayout() {
    setSubmitting(true);
    try {
      await apiFetch("/api/finance/payouts", {
        method: "POST",
        body: JSON.stringify({ idempotencyKey: `ui-payout-${Date.now()}` }),
      });
      toast.success("Payout transfer submitted to provider! Settlement updates via webhook.");
      await load();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not initiate payout");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || !data) {
    return <Skeleton className="h-96 w-full" />;
  }

  const badgeInfo = STATUS_BADGE_MAP[data.payoutAccount.status];

  return (
    <div className="space-y-6">
      {/* Live vs Test / Route Approval Banner */}
      <div
        className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${
          data.capabilities.livePayoutsEnabled
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
            : "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200"
        }`}
      >
        {data.capabilities.livePayoutsEnabled ? (
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div className="space-y-1">
          <p className="font-bold">
            {data.capabilities.livePayoutsEnabled
              ? "Razorpay Route Live Payouts Enabled"
              : data.capabilities.testMode
                ? "Test Mode — Live Marketplace Bank Payouts Not Enabled"
                : "Razorpay Route Approval Required for Live Payouts"}
          </p>
          <p>{data.capabilities.statusMessage}</p>
        </div>
      </div>

      {!data.creatorProfile.marketplaceSellingEnabled && (
        <div className="flex items-start gap-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Marketplace Selling Suspended:</strong>{" "}
            {data.creatorProfile.marketplaceSuspendedReason ||
              "Contact Startify finance administration for review."}
          </div>
        </div>
      )}

      {/* Bank Payout Account Card */}
      <Card className="border-border/70">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="h-4 w-4 text-primary" />
              Creator Payout Account (Razorpay Route)
            </CardTitle>
            <CardDescription>
              Connect your verified payout bank account through Razorpay Route onboarding. Full bank numbers are never stored in Startify application tables.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={badgeInfo.variant}>{badgeInfo.label}</Badge>
            {data.payoutAccount.linkedAccountId && (
              <Button size="sm" variant="outline" onClick={handleSyncStatus} disabled={submitting}>
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                Sync Status
              </Button>
            )}
            <Button size="sm" onClick={() => setShowOnboarding((v) => !v)}>
              {data.payoutAccount.status === "NOT_CONNECTED"
                ? "Connect Payout Account"
                : "Update Onboarding Details"}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {data.payoutAccount.status !== "NOT_CONNECTED" && (
            <div className="grid gap-3 rounded-xl border border-border/60 bg-muted/30 p-4 text-xs sm:grid-cols-4">
              <div>
                <p className="text-muted-foreground">Linked Account ID</p>
                <p className="mt-1 font-mono font-semibold">
                  {data.payoutAccount.linkedAccountId || "-"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Bank &amp; Masked Account</p>
                <p className="mt-1 font-semibold">
                  {data.payoutAccount.bankName || "Bank"}{" "}
                  {data.payoutAccount.maskedAccountNumber || ""}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">IFSC Prefix</p>
                <p className="mt-1 font-mono font-semibold">
                  {data.payoutAccount.ifscPrefix ? `${data.payoutAccount.ifscPrefix}*******` : "-"}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Last Verified</p>
                <p className="mt-1 font-semibold">
                  {data.payoutAccount.lastVerifiedAt
                    ? new Date(data.payoutAccount.lastVerifiedAt).toLocaleDateString()
                    : "Pending verification"}
                </p>
              </div>
            </div>
          )}

          {showOnboarding && (
            <form
              onSubmit={handleStartOnboarding}
              className="grid gap-4 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:grid-cols-2"
            >
              <div className="space-y-1">
                <Label className="text-xs">Legal Business / Account Name *</Label>
                <Input
                  required
                  value={legalBusinessName}
                  onChange={(e) => setLegalBusinessName(e.target.value)}
                  placeholder="Akash Academy Pvt Ltd"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Business Type *</Label>
                <Select value={businessType} onValueChange={(v) => v && setBusinessType(v)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="individual">Individual / Freelancer</SelectItem>
                    <SelectItem value="proprietorship">Proprietorship</SelectItem>
                    <SelectItem value="partnership">Partnership</SelectItem>
                    <SelectItem value="llp">LLP</SelectItem>
                    <SelectItem value="private_limited">Private Limited</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Authorized Contact Name *</Label>
                <Input
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">KYC Email *</Label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Phone Number *</Label>
                <Input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 9876543210"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bank Name</Label>
                <Input
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="HDFC Bank"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Account Last 4 Digits (only masked reference stored)</Label>
                <Input
                  value={accountLast4}
                  onChange={(e) => setAccountLast4(e.target.value)}
                  placeholder="e.g. 4321"
                  maxLength={18}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">IFSC Code</Label>
                <Input
                  value={ifscCode}
                  onChange={(e) => setIfscCode(e.target.value)}
                  placeholder="HDFC0001234"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">PAN (for Razorpay KYC)</Label>
                <Input value={pan} onChange={(e) => setPan(e.target.value)} placeholder="ABCDE1234F" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">GSTIN (optional)</Label>
                <Input value={gst} onChange={(e) => setGst(e.target.value)} placeholder="29ABCDE1234F1Z5" />
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <Button type="submit" disabled={submitting}>
                  {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Initiate Provider Onboarding
                </Button>
                <Button type="button" variant="ghost" onClick={() => setShowOnboarding(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Financial States Clarification */}
      <div className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/30 p-3.5 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <span>
          <strong>Financial Lifecycle States:</strong> A <em>Captured Payment</em> records student checkout; a <em>Creator Earning (80%)</em> enters your ledger (20% Startify commission separated); a <em>Transfer</em> submits funds via Razorpay Route (marked <em>Processing</em>); and a <em>Settled Payout</em> is recorded only after authoritative provider settlement confirmation.
        </span>
      </div>

      {/* Earnings & Payout Metrics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Course Sales &amp; Gross Revenue</p>
            <p className="mt-1 text-xl font-bold">
              {formatMoney(data.metrics.grossCourseRevenueMinor, "INR")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {data.metrics.totalCourseSalesCount} paid order(s)
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Creator Earnings (80%) / Startify (20%)</p>
            <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
              {formatMoney(data.metrics.creatorEarningsMinor, "INR")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Startify Commission: {formatMoney(data.metrics.startifyCommissionMinor, "INR")}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Eligible for Payout / Pending</p>
            <p className="mt-1 text-xl font-bold text-primary">
              {formatMoney(data.metrics.eligibleForPayoutMinor, "INR")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Pending Hold: {formatMoney(data.metrics.pendingEarningsMinor, "INR")}
              {data.metrics.negativeAdjustmentMinor < 0
                ? ` · Adj: ${formatMoney(data.metrics.negativeAdjustmentMinor, "INR")}`
                : ""}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/70">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Settled / Processing / Failed</p>
            <p className="mt-1 text-xl font-bold">
              {formatMoney(data.metrics.settledPayoutsMinor, "INR")}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Processing: {formatMoney(data.metrics.processingPayoutsMinor, "INR")} · Failed:{" "}
              {formatMoney(data.metrics.failedPayoutsMinor, "INR")}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Refunds & Disputes Summary + Request Payout */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border/70 bg-card p-4">
        <div className="flex flex-wrap gap-6 text-xs">
          <div>
            <span className="text-muted-foreground">Refunded Transactions:</span>{" "}
            <strong className="text-foreground">
              {data.metrics.refundedCount} ({formatMoney(data.metrics.refundedMinor, "INR")})
            </strong>
          </div>
          <div>
            <span className="text-muted-foreground">Disputed / Chargebacks:</span>{" "}
            <strong className="text-foreground">
              {data.metrics.disputedCount} ({formatMoney(data.metrics.disputedMinor, "INR")})
            </strong>
          </div>
        </div>
        <Button
          onClick={handleRequestPayout}
          disabled={
            submitting ||
            data.payoutAccount.status !== "ACTIVE" ||
            data.metrics.eligibleForPayoutMinor < 100
          }
          className="rounded-xl"
        >
          <Banknote className="mr-2 h-4 w-4" />
          Request Payout ({formatMoney(data.metrics.eligibleForPayoutMinor, "INR")})
        </Button>
      </div>

      {/* Payout & Transfer History */}
      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="text-base">Payout &amp; Transfer History</CardTitle>
          <CardDescription>
            Tracks provider transfer references, reconciliation state, and authoritative bank settlement.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.payouts.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No payouts initiated yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Initiated</th>
                    <th className="py-2 pr-4">Mode</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Reconciliation</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {data.payouts.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4">{new Date(p.initiatedAt).toLocaleString()}</td>
                      <td className="py-2.5 pr-4">
                        <Badge variant="outline">{p.providerMode}</Badge>
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge
                          variant={
                            p.status === "SETTLED"
                              ? "default"
                              : p.status === "FAILED" || p.status === "REVERSED"
                                ? "destructive"
                                : "secondary"
                          }
                        >
                          {p.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4">{p.reconciliationStatus}</td>
                      <td className="py-2.5 text-right font-semibold">
                        {formatMoney(p.amountMinor, p.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
