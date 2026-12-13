"use client";

import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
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
  const dynamicConfig: ChartConfig = {
    revenue: { label: `Revenue (${currency})`, color: "#2563eb" },
    bookings: { label: bookingLabel, color: "#06b6d4" },
  };

  return (
    <Card className="border-border/70">
      <CardHeader className="flex flex-col gap-2 pb-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">14-Day Revenue & {bookingLabel} Activity</CardTitle>
          <CardDescription>
            Live payment collections and scheduled volume across the past two weeks
          </CardDescription>
        </div>
        <div className="inline-flex items-center rounded-lg border border-border p-0.5 self-start sm:self-auto">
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
      </CardHeader>
      <CardContent className="pt-2">
        <ChartContainer config={dynamicConfig} className="h-[260px] w-full">
          {chartMode === "area" ? (
            <AreaChart data={data} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="startifyRevenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="startifyBookingsFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-bookings)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="var(--color-bookings)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.25} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
                fontSize={11}
              />
              <YAxis yAxisId="rev" tickLine={false} axisLine={false} width={48} fontSize={11} />
              <YAxis yAxisId="cnt" orientation="right" hide />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent indicator="dot" />}
              />
              <Area
                yAxisId="rev"
                type="monotone"
                dataKey="revenue"
                stroke="var(--color-revenue)"
                strokeWidth={2.2}
                fill="url(#startifyRevenueFill)"
              />
              <Area
                yAxisId="cnt"
                type="monotone"
                dataKey="bookings"
                stroke="var(--color-bookings)"
                strokeWidth={2}
                fill="url(#startifyBookingsFill)"
              />
              <ChartLegend content={<ChartLegendContent />} />
            </AreaChart>
          ) : (
            <BarChart data={data} margin={{ left: 0, right: 12, top: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.25} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
                fontSize={11}
              />
              <YAxis yAxisId="rev" tickLine={false} axisLine={false} width={48} fontSize={11} />
              <YAxis yAxisId="cnt" orientation="right" hide />
              <ChartTooltip content={<ChartTooltipContent indicator="dashed" />} />
              <Bar yAxisId="rev" dataKey="revenue" fill="var(--color-revenue)" radius={[6, 6, 0, 0]} />
              <Bar yAxisId="cnt" dataKey="bookings" fill="var(--color-bookings)" radius={[6, 6, 0, 0]} />
              <ChartLegend content={<ChartLegendContent />} />
            </BarChart>
          )}
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
