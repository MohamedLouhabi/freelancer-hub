"use client"

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import type { RevenuePoint } from "@/lib/stats"

interface Props {
  data:     RevenuePoint[]
  currency: string
}

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}k`
  return String(n)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, label, currency }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-background px-3 py-2 shadow-lg text-xs">
      <p className="mb-1 font-medium text-foreground">{label}</p>
      <p className="text-[#6366f1]">
        {Number(payload[0].value).toLocaleString("fr-MA", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}{" "}
        {currency}
      </p>
    </div>
  )
}

export function RevenueChart({ data, currency }: Props) {
  const hasData = data.some((d) => d.amount > 0)
  const total   = data.reduce((s, d) => s + d.amount, 0)

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-semibold">Revenue</CardTitle>
            <CardDescription className="text-xs">Last 12 months</CardDescription>
          </div>
          {hasData && (
            <span className="text-sm font-semibold tabular-nums text-[#6366f1]">
              {total.toLocaleString("fr-MA", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}{" "}
              <span className="text-xs font-normal text-muted-foreground">{currency}</span>
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 pt-0">
        {!hasData ? (
          <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
            No paid invoices in the last 12 months
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220} minWidth={0}>
            <BarChart data={data} margin={{ top: 4, right: 4, left: -8, bottom: 0 }} barCategoryGap="35%">
              <CartesianGrid vertical={false} stroke="#f1f5f9" strokeDasharray="0" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={fmt}
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                tickLine={false}
                axisLine={false}
                width={36}
              />
              <Tooltip
                content={<CustomTooltip currency={currency} />}
                cursor={{ fill: "rgba(99,102,241,0.06)", radius: 4 }}
              />
              <Bar
                dataKey="amount"
                name={`Revenue (${currency})`}
                fill="#6366f1"
                radius={[4, 4, 0, 0]}
                maxBarSize={40}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}
