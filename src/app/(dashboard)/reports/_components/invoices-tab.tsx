"use client"

import { Download } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
  invoices:    ReportData["invoices"]
  currency:    string
  periodLabel: string
}

function fmtAmt(n: number, currency: string) {
  return (
    n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
    " " + currency
  )
}

function StatCard({
  label, value, sub, accent,
}: {
  label:   string
  value:   string
  sub?:    string
  accent?: "red" | "green" | "amber"
}) {
  const valueColor =
    accent === "red"   ? "text-red-600"    :
    accent === "green" ? "text-emerald-600" :
    accent === "amber" ? "text-amber-600"   : ""

  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1 p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-2xl font-semibold tabular-nums tracking-tight ${valueColor}`}>
          {value}
        </p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  )
}

import { INVOICE_STATUS_CLASSES as STATUS_CONFIG } from "@/lib/status-styles"

export function InvoicesTab({ invoices, currency, periodLabel }: Props) {
  const totalCount = invoices.byStatus.reduce((s, r) => s + r.count, 0)
  const paidCount  = invoices.byStatus.find(r => r.status === "PAID")?.count ?? 0

  function exportBreakdown() {
    downloadCsv(
      invoices.byStatus.map((s) => ({
        Status:  STATUS_CONFIG[s.status]?.label ?? s.status,
        Count:   s.count,
        Amount:  s.amount,
        Currency: currency,
      })),
      `invoice-breakdown-${periodLabel}`,
    )
  }

  const paidRate = invoices.totalInvoiced > 0
    ? Math.round((invoices.totalPaid / invoices.totalInvoiced) * 100)
    : 0

  return (
    <div className="flex flex-col gap-6 pt-4">
      {/* Summary stat cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={`Total Invoiced · ${periodLabel}`}
          value={invoices.totalInvoiced.toLocaleString("fr-MA", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          sub={`${currency} · ${totalCount} invoice${totalCount !== 1 ? "s" : ""}`}
        />
        <StatCard
          label="Total Paid"
          value={invoices.totalPaid.toLocaleString("fr-MA", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          sub={`${currency} · ${paidCount} paid · ${paidRate}% of invoiced`}
          accent="green"
        />
        <StatCard
          label="Outstanding"
          value={invoices.outstanding.toLocaleString("fr-MA", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          sub={`${currency} · sent + overdue`}
          accent={invoices.outstanding > 0 ? "amber" : undefined}
        />
        <StatCard
          label="Avg. Payment Time"
          value={invoices.avgPaymentDays !== null ? `${invoices.avgPaymentDays} days` : "—"}
          sub={invoices.avgPaymentDays !== null ? "from issue date (approx.)" : "no paid invoices"}
        />
      </div>

      {/* Collection rate bar */}
      {invoices.totalInvoiced > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">Collection rate</span>
            <span className="font-semibold text-emerald-600">{paidRate}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${paidRate}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Paid: {fmtAmt(invoices.totalPaid, currency)}</span>
            <span>Total: {fmtAmt(invoices.totalInvoiced, currency)}</span>
          </div>
        </div>
      )}

      {/* Invoice breakdown by status */}
      <Card>
        <CardHeader className="border-b pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold">Invoice Breakdown</CardTitle>
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={exportBreakdown}>
              <Download className="size-3.5" />
              Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {invoices.byStatus.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No invoices in this period
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4">Status</TableHead>
                  <TableHead className="text-right">Count</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="pr-4 text-right">Share</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.byStatus.map((row) => {
                  const cfg   = STATUS_CONFIG[row.status] ?? { label: row.status, className: "bg-zinc-100 text-zinc-600 border-zinc-200" }
                  const share = invoices.totalInvoiced > 0 ? Math.round((row.amount / invoices.totalInvoiced) * 100) : 0
                  return (
                    <TableRow key={row.status}>
                      <TableCell className="pl-4">
                        <Badge variant="outline" className={cfg.className}>{cfg.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{row.count}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">{fmtAmt(row.amount, currency)}</TableCell>
                      <TableCell className="pr-4">
                        <div className="flex items-center justify-end gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full ${
                                row.status === "PAID"    ? "bg-emerald-500" :
                                row.status === "OVERDUE" ? "bg-red-500"     :
                                row.status === "SENT"    ? "bg-blue-500"    :
                                "bg-zinc-400"
                              }`}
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
    </div>
  )
}
