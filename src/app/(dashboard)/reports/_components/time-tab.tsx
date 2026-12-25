"use client"

import { Clock, Download } from "lucide-react"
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
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { downloadCsv } from "@/lib/csv"
import type { ReportData } from "@/lib/reports"

type Props = {
  time:        ReportData["time"]
  periodLabel: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function HoursTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-lg border bg-background px-3 py-2 shadow-lg text-xs">
      <p className="mb-0.5 font-medium text-foreground">{label}</p>
      <p className="text-sky-500">
        {Number(payload[0].value).toLocaleString("en", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })}{" "}hrs
      </p>
    </div>
  )
}

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1 p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  )
}

const GRANULARITY_LABEL: Record<string, string> = {
  day:   "by day",
  week:  "by week",
  month: "by month",
}

export function TimeTab({ time, periodLabel }: Props) {
  const maxHours = time.byProject[0]?.hours ?? 0

  function exportProjects() {
    downloadCsv(
      time.byProject.map((p) => ({
        Project:   p.name,
        Hours:     p.hours,
        "Share %": maxHours > 0 ? Math.round((p.hours / time.totalHours) * 100) : 0,
      })),
      `hours-by-project-${periodLabel}`,
    )
  }

  function exportByDay() {
    downloadCsv(
      time.byDay.map((d) => ({ Date: d.date, Hours: d.hours })),
      `hours-by-${time.chartGranularity}-${periodLabel}`,
    )
  }

  const chartLabel = GRANULARITY_LABEL[time.chartGranularity] ?? "by day"
  const hasData    = time.totalHours > 0

  return (
    <div className="flex flex-col gap-6 pt-4">
      {/* Summary stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label={`Total Hours · ${periodLabel}`}
          value={`${time.totalHours.toLocaleString("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} hrs`}
          sub={hasData ? `across ${time.workedDays} worked day${time.workedDays !== 1 ? "s" : ""}` : "no tracked time"}
        />
        <StatCard
          label="Avg per worked day"
          value={`${time.avgPerDay.toLocaleString("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} hrs`}
          sub="on days with tracked time"
        />
        <StatCard
          label="Projects tracked"
          value={String(time.byProject.length)}
          sub={time.byProject.length > 0 ? `top: ${time.byProject[0].name}` : "none"}
        />
      </div>

      {/* Hours by Project */}
      <Card>
        <CardHeader className="border-b pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold">Hours by Project</CardTitle>
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={exportProjects}>
              <Download className="size-3.5" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {time.byProject.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1.5 py-10 text-center">
              <Clock className="size-6 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No time entries in this period</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Project</TableHead>
                  <TableHead className="text-right">Hours</TableHead>
                  <TableHead className="pr-4">Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {time.byProject.map((p) => {
                  const share = time.totalHours > 0 ? Math.round((p.hours / time.totalHours) * 100) : 0
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="pl-4 font-medium">{p.name}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {p.hours.toLocaleString("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}h
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-sky-500"
                              style={{ width: `${share}%` }}
                            />
                          </div>
                          <span className="w-7 text-right text-xs text-muted-foreground">{share}%</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Hours chart */}
      <Card>
        <CardHeader className="border-b pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-semibold">Hours Worked</CardTitle>
              <CardDescription className="text-xs capitalize">{chartLabel} · {periodLabel}</CardDescription>
            </div>
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={exportByDay}>
              <Download className="size-3.5" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {!hasData ? (
            <div className="flex h-[220px] items-center justify-center text-xs text-muted-foreground">
              No tracked time in this period
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220} minWidth={0}>
              <BarChart
                data={time.byDay}
                margin={{ top: 4, right: 4, left: -8, bottom: 0 }}
                barCategoryGap={time.byDay.length > 20 ? "10%" : "35%"}
              >
                <CartesianGrid vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  tickLine={false}
                  axisLine={false}
                  interval={time.byDay.length > 15 ? Math.floor(time.byDay.length / 8) : 0}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#94a3b8" }}
                  tickLine={false}
                  axisLine={false}
                  width={28}
                  tickFormatter={(v) => `${v}h`}
                />
                <Tooltip content={<HoursTooltip />} cursor={{ fill: "rgba(14,165,233,0.06)", radius: 4 }} />
                <Bar dataKey="hours" name="Hours" fill="#0ea5e9" radius={[3, 3, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
