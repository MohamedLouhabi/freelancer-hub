"use client"

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import type { StatusPoint } from "@/lib/stats"

// Colours match the existing STATUS_CONFIG badge palette
const STATUS_COLORS: Record<string, string> = {
  "Draft":       "#a1a1aa",  // zinc-400
  "In Progress": "#3b82f6",  // blue-500
  "Review":      "#f59e0b",  // amber-500
  "Completed":   "#10b981",  // emerald-500
  "Cancelled":   "#f87171",  // red-400
}
const FALLBACK_COLORS = ["#6366f1", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316"]

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const { name, value } = payload[0]
  return (
    <div className="rounded-lg border bg-background px-3 py-2 shadow-lg text-xs">
      <p className="font-medium text-foreground">{name}</p>
      <p className="text-muted-foreground">
        {value} {value === 1 ? "project" : "projects"}
      </p>
    </div>
  )
}

function ManualLegend({ data }: { data: StatusPoint[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 pt-3">
      {data.map((entry, i) => (
        <li key={entry.status} className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span
            className="inline-block size-2.5 rounded-sm shrink-0"
            style={{ background: STATUS_COLORS[entry.status] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length] }}
          />
          {entry.status}
          <span className="font-medium text-foreground">{entry.count}</span>
        </li>
      ))}
    </ul>
  )
}

export function ProjectStatusChart({ data }: { data: StatusPoint[] }) {
  const total   = data.reduce((s, d) => s + d.count, 0)
  const hasData = total > 0

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-semibold">Projects by Status</CardTitle>
            <CardDescription className="text-xs">All time</CardDescription>
          </div>
          {hasData && (
            <span className="text-sm font-semibold tabular-nums">
              {total}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                {total === 1 ? "project" : "projects"}
              </span>
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 pt-0">
        {!hasData ? (
          <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
            No projects yet
          </div>
        ) : (
          <div className="flex flex-col gap-0">
            <div className="relative h-[170px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={82}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {data.map((entry, i) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[entry.status] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
              {/* Centre label */}
              <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
                <p className="text-xl font-bold leading-none">{total}</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">projects</p>
              </div>
            </div>
            <ManualLegend data={data} />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
