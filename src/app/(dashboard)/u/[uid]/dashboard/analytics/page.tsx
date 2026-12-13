"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Skeleton } from "@/components/ui/skeleton";

type RangeKey = "today" | "7d" | "30d" | "90d" | "custom";

interface AnalyticsPayload {
  summary: {
    totalRevenueMinor: number;
    totalPaymentsCount: number;
    totalBookingsCount: number;
    newCustomersCount: number;
    totalLeads: number;
    convertedLeads: number;
    leadConversionRate: number;
  };
  revenueSeries: Array<{ date: string; revenue: number; payments: number }>;
  bookingSeries: Array<{ date: string; total: number; completed: number; cancelled: number }>;
  leadFunnel: Array<{ status: string; count: number }>;
  topServices: Array<{ name: string; category: string; bookings: number; revenue: number }>;
}

export default function AnalyticsPage() {
  const [range, setRange] = useState<RangeKey>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ range });
    if (range === "custom" && customFrom) qs.set("from", customFrom);
    if (range === "custom" && customTo) qs.set("to", customTo);

    Promise.resolve()
      .then(() => {
        if (active) setLoading(true);
        return apiFetch<AnalyticsPayload>(`/api/analytics?${qs.toString()}`);
      })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof ApiClientError ? err.message : "Failed to load analytics");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [range, customFrom, customTo]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Business Analytics</h1>
          <p className="text-sm text-muted-foreground">
            Server-aggregated MongoDB metrics across revenue, bookings, leads, and top services.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(["today", "7d", "30d", "90d", "custom"] as RangeKey[]).map((r) => (
            <Button
              key={r}
              size="xs"
              variant={range === r ? "default" : "outline"}
              onClick={() => setRange(r)}
            >
              {r === "today" ? "Today" : r === "custom" ? "Custom" : `Last ${r}`}
            </Button>
          ))}
        </div>
      </div>

      {range === "custom" && (
        <div className="flex flex-wrap items-center gap-3">
          <DatePicker
            value={customFrom}
            onChange={setCustomFrom}
            placeholder="Start date"
            clearable
            className="w-48"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <DatePicker
            value={customTo}
            onChange={setCustomTo}
            placeholder="End date"
            clearable
            className="w-48"
          />
        </div>
      )}

      {loading || !data ? (
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-border/70">
              <CardHeader className="pb-2">
                <CardDescription>Revenue Collected</CardDescription>
                <CardTitle className="text-2xl">{formatMoney(data.summary.totalRevenueMinor)}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {data.summary.totalPaymentsCount} captured payments
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardHeader className="pb-2">
                <CardDescription>Bookings</CardDescription>
                <CardTitle className="text-2xl">{data.summary.totalBookingsCount}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">In selected window</CardContent>
            </Card>
            <Card className="border-border/70">
              <CardHeader className="pb-2">
                <CardDescription>New Customers</CardDescription>
                <CardTitle className="text-2xl">{data.summary.newCustomersCount}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">Customer growth</CardContent>
            </Card>
            <Card className="border-border/70">
              <CardHeader className="pb-2">
                <CardDescription>Lead Conversion</CardDescription>
                <CardTitle className="text-2xl">{data.summary.leadConversionRate}%</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {data.summary.convertedLeads} of {data.summary.totalLeads} leads
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Revenue Trend</CardTitle>
                <CardDescription>Daily collected customer payments</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                {data.revenueSeries.length === 0 ? (
                  <p className="pt-20 text-center text-xs text-muted-foreground">No revenue data in range.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.revenueSeries}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="date" fontSize={11} />
                      <YAxis fontSize={11} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#3b82f6"
                        fill="#3b82f6"
                        fillOpacity={0.2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/70">
              <CardHeader>
                <CardTitle className="text-base">Booking Trends</CardTitle>
                <CardDescription>Total vs completed appointments</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                {data.bookingSeries.length === 0 ? (
                  <p className="pt-20 text-center text-xs text-muted-foreground">No bookings in range.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.bookingSeries}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="date" fontSize={11} />
                      <YAxis fontSize={11} />
                      <Tooltip />
                      <Bar dataKey="total" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="completed" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
