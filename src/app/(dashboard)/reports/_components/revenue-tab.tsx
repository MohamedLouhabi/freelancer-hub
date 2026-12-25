"use client"

import { TrendingUp, TrendingDown, Minus, Download } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
  revenue:     ReportData["revenue"]
  currency:    string
  periodLabel: string
}

function fmtAmt(n: number, currency: string) {
  return (
    n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
    " " + currency
  )
}

function pct(part: number, total: number) {
  if (total === 0) return 0
  return Math.round((part / total) * 100)
}

function ChangeChip({ change }: { change: number | null }) {
  if (change === null)
    return <span className="text-xs text-muted-foreground">— no prior data</span>
  if (change === 0)
    return <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Minus className="size-3" />No change</span>
  const positive = change > 0
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${positive ? "text-emerald-600" : "text-red-600"}`}>
      {positive ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
      {positive ? "+" : ""}{change}%
    </span>
  )
}

function MiniBar({ value, max, color = "bg-indigo-500" }: { value: number; max: number; color?: string }) {
  const w = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${w}%` }} />
      </div>
      <span className="w-7 text-right text-xs text-muted-foreground">{w}%</span>
    </div>
  )
}

export function RevenueTab({ revenue, currency, periodLabel }: Props) {
  const maxClient  = revenue.byClient[0]?.total  ?? 0
  const maxProject = revenue.byProject[0]?.total ?? 0

  function exportClients() {
    downloadCsv(
      revenue.byClient.map(c => ({
        Client:   c.name,
        Invoices: c.count,
        Revenue:  c.total,
        "Share %": pct(c.total, revenue.total),
      })),
      `revenue-by-client-${periodLabel}`,
    )
  }

  function exportProjects() {
    downloadCsv(
      revenue.byProject.map(p => ({
        Project:  p.name,
        Invoices: p.count,
        Revenue:  p.total,
        "Share %": pct(p.total, revenue.total),
      })),
      `revenue-by-project-${periodLabel}`,
    )
  }

  return (
    <div className="flex flex-col gap-6 pt-4">
      {/* Summary stat cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {/* Current revenue */}
        <Card size="sm">
          <CardContent className="flex flex-col gap-1 p-4">
            <p className="text-xs text-muted-foreground">Revenue · {periodLabel}</p>
            <p className="text-2xl font-semibold tabular-nums tracking-tight">
              {revenue.total.toLocaleString("fr-MA", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              <span className="ml-1 text-sm font-normal text-muted-foreground">{currency}</span>
            </p>
            <ChangeChip change={revenue.changePercent} />
          </CardContent>
        </Card>

        {/* Previous period */}
        <Card size="sm">
          <CardContent className="flex flex-col gap-1 p-4">
            <p className="text-xs text-muted-foreground">Previous period</p>
            <p className="text-2xl font-semibold tabular-nums tracking-tight text-muted-foreground">
              {revenue.prevTotal.toLocaleString("fr-MA", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
              <span className="ml-1 text-sm font-normal">{currency}</span>
            </p>
            <p className="text-xs text-muted-foreground truncate">{revenue.prevLabel}</p>
          </CardContent>
        </Card>

        {/* Clients billed */}
        <Card size="sm">
          <CardContent className="flex flex-col gap-1 p-4">
            <p className="text-xs text-muted-foreground">Clients billed</p>
            <p className="text-2xl font-semibold tabular-nums tracking-tight">
              {revenue.byClient.length}
            </p>
            <p className="text-xs text-muted-foreground">
              {revenue.byProject.length} project{revenue.byProject.length !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue by Client */}
      <Card>
        <CardHeader className="border-b pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold">Revenue by Client</CardTitle>
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={exportClients}>
              <Download className="size-3.5" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {revenue.byClient.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No paid invoices in this period
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Client</TableHead>
                  <TableHead className="text-right">Invoices</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="pr-4 text-right">Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {revenue.byClient.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="pl-4 font-medium">{c.name}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{c.count}</TableCell>
                    <TableCell className="text-right tabular-nums font-medium">{fmtAmt(c.total, currency)}</TableCell>
                    <TableCell className="pr-4">
                      <MiniBar value={c.total} max={maxClient} color="bg-indigo-500" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Revenue by Project */}
      <Card>
        <CardHeader className="border-b pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold">Revenue by Project</CardTitle>
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={exportProjects}>
              <Download className="size-3.5" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {revenue.byProject.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No paid invoices linked to projects in this period
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Project</TableHead>
                  <TableHead className="text-right">Invoices</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="pr-4 text-right">Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {revenue.byProject.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="pl-4 font-medium">{p.name}</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">{p.count}</TableCell>
                    <TableCell className="text-right tabular-nums font-medium">{fmtAmt(p.total, currency)}</TableCell>
                    <TableCell className="pr-4">
                      <MiniBar value={p.total} max={maxProject} color="bg-violet-500" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
