"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { Layers, PieChart as PieChartIcon } from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface LeadFunnelPoint {
  status: string;
  label: string;
  count: number;
}

const STAGE_COLORS: Record<string, string> = {
  NEW: "var(--chart-1)",
  CONTACTED: "var(--chart-2)",
  QUALIFIED: "var(--chart-4)",
  CONVERTED: "var(--chart-3)",
  LOST: "var(--chart-5)",
};

export function OverviewBreakdownChart({
  leadFunnel,
  directRevenueMinor,
  courseCreatorRevenueMinor,
  pendingPaymentsMinor,
  publishedCoursesCount,
  activeServicesCount,
  totalEnrollments,
  currency = "INR",
}: {
  leadFunnel: LeadFunnelPoint[];
  directRevenueMinor: number;
  courseCreatorRevenueMinor: number;
  pendingPaymentsMinor: number;
  publishedCoursesCount: number;
  activeServicesCount: number;
  totalEnrollments: number;
  currency?: string;
}) {
  const [view, setView] = useState<"funnel" | "mix">("funnel");

  const activeLeadSlices = leadFunnel
    .filter((f) => f.count > 0)
    .map((f) => ({
      name: f.label,
      status: f.status,
      value: f.count,
      fill: STAGE_COLORS[f.status] ?? "var(--chart-1)",
    }));

  const totalLeads = leadFunnel.reduce((s, f) => s + f.count, 0);

  const revenueMixData = [
    {
      name: "Direct Pay",
      amount: Math.round(directRevenueMinor / 100),
      fill: "var(--chart-1)",
    },
    {
      name: "Course Net",
      amount: Math.round(courseCreatorRevenueMinor / 100),
      fill: "var(--chart-3)",
    },
    {
      name: "Open Inv",
      amount: Math.round(pendingPaymentsMinor / 100),
      fill: "var(--chart-4)",
    },
  ];
  const hasFinancialMix = revenueMixData.some((d) => d.amount > 0);

  const funnelConfig: ChartConfig = {
    value: { label: "Leads" },
    NEW: { label: "New", color: "var(--chart-1)" },
    CONTACTED: { label: "Contacted", color: "var(--chart-2)" },
    QUALIFIED: { label: "Qualified", color: "var(--chart-4)" },
    CONVERTED: { label: "Converted", color: "var(--chart-3)" },
    LOST: { label: "Lost", color: "var(--chart-5)" },
  };

  const mixConfig: ChartConfig = {
    amount: { label: `Amount (${currency})`, color: "var(--chart-1)" },
  };

  return (
    <Card className="flex flex-col border-border/70 bg-card/95 shadow-2xs">
      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-500">
              {view === "funnel" ? <PieChartIcon className="h-4 w-4" /> : <Layers className="h-4 w-4" />}
            </span>
            {view === "funnel" ? "Lead Conversion Mix" : "Revenue & Catalog Mix"}
          </CardTitle>
          <CardDescription className="mt-0.5 text-xs">
            {view === "funnel"
              ? "Live distribution across CRM pipeline stages"
              : "Direct payments, 80% course share & open invoices"}
          </CardDescription>
        </div>

        <div className="inline-flex items-center rounded-lg border border-border bg-muted/30 p-0.5">
          <Button
            type="button"
            size="xs"
            variant={view === "funnel" ? "default" : "ghost"}
            onClick={() => setView("funnel")}
          >
            Funnel
          </Button>
          <Button
            type="button"
            size="xs"
            variant={view === "mix" ? "default" : "ghost"}
            onClick={() => setView("mix")}
          >
            Revenue
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-3 pt-1">
        {view === "funnel" ? (
          <>
            {activeLeadSlices.length === 0 ? (
              <div className="flex h-[185px] flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/15 px-4 text-center">
                <PieChartIcon className="mb-1.5 h-6 w-6 text-muted-foreground/70" />
                <p className="text-xs font-semibold">No leads in pipeline yet</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Leads from your website &amp; inquiries will chart here by stage.
                </p>
              </div>
            ) : (
              <ChartContainer config={funnelConfig} className="mx-auto h-[185px] w-full max-w-[260px]">
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                  <Pie
                    data={activeLeadSlices}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={4}
                    strokeWidth={0}
                  >
                    {activeLeadSlices.map((entry) => (
                      <Cell key={entry.status} fill={entry.fill} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
            )}

            <div className="space-y-1.5 rounded-xl border border-border/60 bg-muted/20 p-3">
              <div className="mb-1 flex items-center justify-between text-[11px] font-semibold">
                <span className="text-muted-foreground">Pipeline Stages</span>
                <span>{totalLeads} total</span>
              </div>
              {leadFunnel.map((stage) => {
                const pct = totalLeads > 0 ? Math.round((stage.count / totalLeads) * 100) : 0;
                return (
                  <div key={stage.status} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 font-medium">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: STAGE_COLORS[stage.status] ?? "var(--chart-1)" }}
                        />
                        {stage.label}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {stage.count} ({pct}%)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {!hasFinancialMix ? (
              <div className="flex h-[185px] flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/15 px-4 text-center">
                <Layers className="mb-1.5 h-6 w-6 text-muted-foreground/70" />
                <p className="text-xs font-semibold">No financial volume recorded yet</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Paid courses, customer payments, and invoices appear here in real time.
                </p>
              </div>
            ) : (
              <ChartContainer config={mixConfig} className="h-[185px] w-full">
                <BarChart data={revenueMixData} layout="vertical" margin={{ left: 6, right: 16, top: 8, bottom: 8 }}>
                  <CartesianGrid horizontal={false} strokeDasharray="3 3" opacity={0.22} />
                  <XAxis
                    type="number"
                    tickLine={false}
                    axisLine={false}
                    fontSize={10}
                    tickFormatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tickLine={false}
                    axisLine={false}
                    width={68}
                    fontSize={11}
                  />
                  <ChartTooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                    content={<ChartTooltipContent indicator="dashed" />}
                  />
                  <Bar dataKey="amount" radius={[0, 6, 6, 0]} maxBarSize={24}>
                    {revenueMixData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ChartContainer>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-border/60 bg-muted/20 p-2.5 text-center">
                <p className="text-[10px] text-muted-foreground">Published Courses</p>
                <p className="mt-0.5 text-sm font-bold">{publishedCoursesCount}</p>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/20 p-2.5 text-center">
                <p className="text-[10px] text-muted-foreground">Enrollments</p>
                <p className="mt-0.5 text-sm font-bold">{totalEnrollments}</p>
              </div>
              <div className="rounded-xl border border-border/60 bg-muted/20 p-2.5 text-center">
                <p className="text-[10px] text-muted-foreground">Offline Services</p>
                <p className="mt-0.5 text-sm font-bold">{activeServicesCount}</p>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
