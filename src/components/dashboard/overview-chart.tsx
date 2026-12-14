"use client";

import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { TrendingUp } from "lucide-react";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export interface OverviewTrendPoint {
  date: string;
  label: string;
  revenue: number;
  bookings: number;
  enrollments?: number;
  leads?: number;
}

export function OverviewChart({
  data,
  currency = "INR",
  bookingLabel = "Bookings",
}: {
  data: OverviewTrendPoint[];
  currency?: string;
  bookingLabel?: string;
}) {
  const [chartMode, setChartMode] = useState<"area" | "bar">("area");
  const [metricView, setMetricView] = useState<"all" | "revenue" | "engagement">("all");

  const dynamicConfig: ChartConfig = {
    revenue: { label: `Revenue (${currency})`, color: "var(--chart-1)" },
    bookings: { label: bookingLabel, color: "var(--chart-2)" },
    enrollments: { label: "Course Enrollments", color: "var(--chart-3)" },
    leads: { label: "New Leads", color: "var(--chart-5)" },
  };

  const totalRevenue14d = data.reduce((sum, pt) => sum + (pt.revenue ?? 0), 0);
  const totalBookings14d = data.reduce((sum, pt) => sum + (pt.bookings ?? 0), 0);
  const totalEnrollments14d = data.reduce((sum, pt) => sum + (pt.enrollments ?? 0), 0);
  const totalLeads14d = data.reduce((sum, pt) => sum + (pt.leads ?? 0), 0);
  const hasAnyActivity =
    totalRevenue14d > 0 || totalBookings14d > 0 || totalEnrollments14d > 0 || totalLeads14d > 0;

  const showRevenue = metricView === "all" || metricView === "revenue";
  const showEngagement = metricView === "all" || metricView === "engagement";

  return (
    <Card className="border-border/70 bg-card/95 shadow-2xs">
      <CardHeader className="flex flex-col gap-3 pb-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <TrendingUp className="h-4 w-4" />
              </span>
              14-Day Revenue &amp; Growth Velocity
            </CardTitle>
            <CardDescription className="mt-0.5 text-xs">
              Real-time payments, {bookingLabel.toLowerCase()}, course enrollments, and lead activity
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
            <div className="inline-flex items-center rounded-lg border border-border bg-muted/30 p-0.5">
              <Button
                type="button"
                size="xs"
                variant={metricView === "all" ? "default" : "ghost"}
                onClick={() => setMetricView("all")}
              >
                All
              </Button>
              <Button
                type="button"
                size="xs"
                variant={metricView === "revenue" ? "default" : "ghost"}
                onClick={() => setMetricView("revenue")}
              >
                Revenue
              </Button>
              <Button
                type="button"
                size="xs"
                variant={metricView === "engagement" ? "default" : "ghost"}
                onClick={() => setMetricView("engagement")}
              >
                Activity
              </Button>
            </div>

            <div className="inline-flex items-center rounded-lg border border-border bg-muted/30 p-0.5">
              <Button
                type="button"
                size="xs"
                variant={chartMode === "area" ? "default" : "ghost"}
                onClick={() => setChartMode("area")}
              >
                Area
              </Button>
              <Button
                type="button"
                size="xs"
                variant={chartMode === "bar" ? "default" : "ghost"}
                onClick={() => setChartMode("bar")}
              >
                Bar
              </Button>
            </div>
          </div>
        </div>

        {/* Live 14-day Real Summary Pills */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-border/60 bg-muted/25 px-3 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">14d Revenue</p>
            <p className="mt-0.5 text-sm font-bold text-foreground">
              ₹{totalRevenue14d.toLocaleString("en-IN")}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-muted/25 px-3 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{bookingLabel}</p>
            <p className="mt-0.5 text-sm font-bold text-foreground">{totalBookings14d}</p>
          </div>
          <div className="rounded-xl border border-border/60 bg-muted/25 px-3 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Enrollments</p>
            <p className="mt-0.5 text-sm font-bold text-foreground">{totalEnrollments14d}</p>
          </div>
          <div className="rounded-xl border border-border/60 bg-muted/25 px-3 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">New Leads</p>
            <p className="mt-0.5 text-sm font-bold text-foreground">{totalLeads14d}</p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="relative pt-1">
        {!hasAnyActivity ? (
          <div className="flex h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/15 px-6 text-center">
            <TrendingUp className="mb-2 h-7 w-7 text-muted-foreground/70" />
            <p className="text-sm font-semibold text-foreground">No 14-day transactions or bookings recorded yet</p>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Real revenue, {bookingLabel.toLowerCase()}, course enrollments, and captured leads will automatically populate this chart as customers interact with your business.
            </p>
          </div>
        ) : (
          <ChartContainer config={dynamicConfig} className="h-[250px] w-full">
            {chartMode === "area" ? (
              <AreaChart data={data} margin={{ left: 0, right: 12, top: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="startifyRevenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.42} />
                    <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="startifyBookingsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-bookings)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--color-bookings)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="startifyEnrollmentsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-enrollments)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--color-enrollments)" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="startifyLeadsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--color-leads)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--color-leads)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.22} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={18}
                  fontSize={11}
                />
                {showRevenue && (
                  <YAxis
                    yAxisId="rev"
                    tickLine={false}
                    axisLine={false}
                    width={54}
                    fontSize={11}
                    tickFormatter={(val) => `₹${Number(val).toLocaleString("en-IN")}`}
                  />
                )}
                {showEngagement && (
                  <YAxis
                    yAxisId="cnt"
                    orientation={showRevenue ? "right" : "left"}
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    width={32}
                    fontSize={11}
                    hide={showRevenue}
                  />
                )}
                <ChartTooltip
                  cursor={{ stroke: "var(--primary)", strokeOpacity: 0.28, strokeWidth: 1.5 }}
                  content={<ChartTooltipContent indicator="dot" />}
                />
                {showRevenue && (
                  <Area
                    yAxisId="rev"
                    type="monotone"
                    dataKey="revenue"
                    stroke="var(--color-revenue)"
                    strokeWidth={2.4}
                    fill="url(#startifyRevenueFill)"
                    activeDot={{ r: 5 }}
                  />
                )}
                {showEngagement && (
                  <>
                    <Area
                      yAxisId="cnt"
                      type="monotone"
                      dataKey="bookings"
                      stroke="var(--color-bookings)"
                      strokeWidth={2}
                      fill="url(#startifyBookingsFill)"
                    />
                    <Area
                      yAxisId="cnt"
                      type="monotone"
                      dataKey="enrollments"
                      stroke="var(--color-enrollments)"
                      strokeWidth={2}
                      fill="url(#startifyEnrollmentsFill)"
                    />
                    <Area
                      yAxisId="cnt"
                      type="monotone"
                      dataKey="leads"
                      stroke="var(--color-leads)"
                      strokeWidth={1.8}
                      fill="url(#startifyLeadsFill)"
                    />
                  </>
                )}
                <ChartLegend content={<ChartLegendContent />} />
              </AreaChart>
            ) : (
              <BarChart data={data} margin={{ left: 0, right: 12, top: 10, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.22} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={18}
                  fontSize={11}
                />
                {showRevenue && (
                  <YAxis
                    yAxisId="rev"
                    tickLine={false}
                    axisLine={false}
                    width={54}
                    fontSize={11}
                    tickFormatter={(val) => `₹${Number(val).toLocaleString("en-IN")}`}
                  />
                )}
                {showEngagement && (
                  <YAxis
                    yAxisId="cnt"
                    orientation={showRevenue ? "right" : "left"}
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    width={32}
                    fontSize={11}
                    hide={showRevenue}
                  />
                )}
                <ChartTooltip
                  cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                  content={<ChartTooltipContent indicator="dashed" />}
                />
                {showRevenue && (
                  <Bar
                    yAxisId="rev"
                    dataKey="revenue"
                    fill="var(--color-revenue)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                  />
                )}
                {showEngagement && (
                  <>
                    <Bar
                      yAxisId="cnt"
                      dataKey="bookings"
                      fill="var(--color-bookings)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={24}
                    />
                    <Bar
                      yAxisId="cnt"
                      dataKey="enrollments"
                      fill="var(--color-enrollments)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={24}
                    />
                    <Bar
                      yAxisId="cnt"
                      dataKey="leads"
                      fill="var(--color-leads)"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={24}
                    />
                  </>
                )}
                <ChartLegend content={<ChartLegendContent />} />
              </BarChart>
            )}
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
