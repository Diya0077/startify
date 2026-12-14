"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CreditCard } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WebsitePaymentsPanel } from "@/components/website-builder/website-payments-panel";
import { PaymentsPayoutsPanel } from "@/components/finance/payments-payouts-panel";

interface PaymentRow {
  id: string;
  flow: "BUSINESS_CUSTOMER" | "SAAS_SUBSCRIPTION";
  amountMinor: number;
  currency: string;
  method: string;
  status: string;
  reference?: string;
  razorpayPaymentId?: string;
  paidAt?: string;
  invoiceId?: { invoiceNumber?: string; customerSnapshot?: { name?: string } };
}

export default function PaymentsPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [flowFilter, setFlowFilter] = useState<"" | "BUSINESS_CUSTOMER" | "SAAS_SUBSCRIPTION">("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const qs = flowFilter ? `?flow=${flowFilter}` : "";
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return apiFetch<{ items: PaymentRow[] }>(`/api/payments${qs}`);
      })
      .then((res) => {
        if (active) setPayments(res.items);
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof ApiClientError ? err.message : "Failed to load payments");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [flowFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payments & Checkout</h1>
          <p className="text-sm text-muted-foreground">
            Manage website payment methods (UPI ID, QR Code, Razorpay) and view your transactions ledger.
          </p>
        </div>
      </div>

      <Tabs defaultValue="website-payments" className="w-full">
        <TabsList>
          <TabsTrigger value="website-payments">Website Payment Methods (UPI / QR / Razorpay)</TabsTrigger>
          <TabsTrigger value="marketplace-payouts">LMS Payouts &amp; Earnings</TabsTrigger>
          <TabsTrigger value="ledger">Transactions Ledger</TabsTrigger>
        </TabsList>

        <TabsContent value="website-payments" className="mt-4">
          <WebsitePaymentsPanel />
        </TabsContent>

        <TabsContent value="marketplace-payouts" className="mt-4">
          <PaymentsPayoutsPanel />
        </TabsContent>

        <TabsContent value="ledger" className="mt-4 space-y-4">
          <div className="flex justify-end">
            <Select
              value={flowFilter || "ALL"}
              onValueChange={(v) =>
                setFlowFilter(!v || v === "ALL" ? "" : (v as "BUSINESS_CUSTOMER" | "SAAS_SUBSCRIPTION"))
              }
            >
              <SelectTrigger className="w-60">
                <SelectValue placeholder="All Payment Flows" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Payment Flows</SelectItem>
                <SelectItem value="BUSINESS_CUSTOMER">Customer Invoice Payments</SelectItem>
                <SelectItem value="SAAS_SUBSCRIPTION">Startify SaaS Billing</SelectItem>
              </SelectContent>
            </Select>
          </div>

      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="text-base">Transactions</CardTitle>
          <CardDescription>Verified payment records</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : payments.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <CreditCard className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">No payments recorded yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Flow</th>
                    <th className="py-2 pr-4">Details</th>
                    <th className="py-2 pr-4">Method</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">
                        {p.paidAt ? new Date(p.paidAt).toLocaleString() : "-"}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant="outline">
                          {p.flow === "SAAS_SUBSCRIPTION" ? "SaaS Plan" : "Customer"}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {p.invoiceId?.invoiceNumber
                          ? `${p.invoiceId.invoiceNumber} · ${p.invoiceId.customerSnapshot?.name ?? ""}`
                          : p.razorpayPaymentId || p.reference || "Subscription"}
                      </td>
                      <td className="py-3 pr-4 text-xs">{p.method}</td>
                      <td className="py-3 pr-4">
                        <Badge variant={p.status === "CAPTURED" ? "default" : "secondary"}>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-right font-semibold">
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
        </TabsContent>
      </Tabs>
    </div>
  );
}
