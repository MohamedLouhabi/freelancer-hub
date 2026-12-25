"use client"

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import type { HoursPoint } from "@/lib/stats"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-background px-3 py-2 shadow-lg text-xs">
      <p className="mb-1 font-medium text-foreground">Week of {label}</p>
      <p className="text-[#0ea5e9]">
        {Number(payload[0].value).toLocaleString("en", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })}{" "}
        hrs
      </p>
    </div>
  )
}

export function HoursChart({ data }: { data: HoursPoint[] }) {
  const hasData  = data.some((d) => d.hours > 0)
  const total    = data.reduce((s, d) => s + d.hours, 0)
  const avgPerWk = data.length > 0 ? total / data.length : 0

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-semibold">Hours Worked</CardTitle>
            <CardDescription className="text-xs">Last 8 weeks</CardDescription>
          </div>
          {hasData && (
            <span className="text-sm font-semibold tabular-nums text-[#0ea5e9]">
              {total.toLocaleString("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}{" "}
              <span className="text-xs font-normal text-muted-foreground">hrs total</span>
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 pt-0">
        {!hasData ? (
          <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
            No time entries in the last 8 weeks
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220} minWidth={0}>
            <LineChart data={data} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#f1f5f9" strokeDasharray="0" />
              <XAxis
                dataKey="week"
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "#94a3b8" }}
                tickLine={false}
                axisLine={false}
                width={28}
                tickFormatter={(v) => `${v}h`}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: "#e2e8f0", strokeWidth: 1 }} />
              {avgPerWk > 0 && (
                <ReferenceLine
                  y={avgPerWk}
                  stroke="#cbd5e1"
                  strokeDasharray="4 4"
                  label={{
                    value: `avg ${avgPerWk.toFixed(1)}h`,
                    position: "right",
                    fontSize: 9,
                    fill: "#94a3b8",
                  }}
                />
              )}
              <Line
                type="monotone"
                dataKey="hours"
                name="Hours"
                stroke="#0ea5e9"
                strokeWidth={2}
                dot={{ r: 3, fill: "#0ea5e9", strokeWidth: 0 }}
                activeDot={{ r: 5, fill: "#0ea5e9", strokeWidth: 0 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  )
}
