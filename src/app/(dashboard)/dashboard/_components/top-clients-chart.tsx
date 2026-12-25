"use client"

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import type { ClientPoint } from "@/lib/stats"

// Five indigo shades darkest → lightest
const BAR_COLORS = ["#4338ca", "#4f46e5", "#6366f1", "#818cf8", "#a5b4fc"]

interface Props {
  data:     ClientPoint[]
  currency: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, currency }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-background px-3 py-2 shadow-lg text-xs">
      <p className="mb-1 font-medium text-foreground">{payload[0].payload.name}</p>
      <p style={{ color: payload[0].fill }}>
        {Number(payload[0].value).toLocaleString("fr-MA", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}{" "}
        {currency}
      </p>
    </div>
  )
}

// Truncate long client names for the Y-axis tick
function truncate(s: string, n = 14) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s
}

export function TopClientsChart({ data, currency }: Props) {
  const hasData = data.length > 0

  // recharts YAxis with layout="vertical" needs explicit width to fit labels
  const maxLabelLen = hasData
    ? Math.max(...data.map((d) => truncate(d.name).length)) * 6.5 + 8
    : 80

  function fmt(n: number) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
    if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}k`
    return String(n)
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2">
        <div>
          <CardTitle className="text-sm font-semibold">Top Clients</CardTitle>
          <CardDescription className="text-xs">By revenue from paid invoices</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex-1 pt-0">
        {!hasData ? (
          <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
            No client revenue data yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220} minWidth={0}>
            <BarChart
              layout="vertical"
              data={data}
              margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
              barCategoryGap="28%"
            >
              <CartesianGrid horizontal={false} stroke="#f1f5f9" strokeDasharray="0" />
              <XAxis
                type="number"
                tickFormatter={fmt}
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={maxLabelLen}
                tickFormatter={truncate}
                tick={{ fontSize: 10, fill: "#64748b" }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                content={<CustomTooltip currency={currency} />}
                cursor={{ fill: "rgba(99,102,241,0.05)", radius: 4 }}
              />
              <Bar dataKey="revenue" name="Revenue" radius={[0, 4, 4, 0]} maxBarSize={24}>
                {data.map((_, i) => (
                  <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}
