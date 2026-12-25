import { TrendingUp, AlertTriangle, CheckCircle2 } from "lucide-react"

interface InvoiceSummaryBarProps {
  outstanding: number   // SENT + OVERDUE totals
  overdue: number       // OVERDUE totals only
  paidThisMonth: number // PAID invoices issued this calendar month
  currency: string
}

function fmt(n: number, currency: string) {
  return `${n.toLocaleString("fr-MA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`
}

export function InvoiceSummaryBar({
  outstanding,
  overdue,
  paidThisMonth,
  currency,
}: InvoiceSummaryBarProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {/* Outstanding */}
      <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-amber-100 text-amber-600">
          <TrendingUp className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Total Outstanding</p>
          <p className="truncate text-sm font-semibold tabular-nums">
            {fmt(outstanding, currency)}
          </p>
        </div>
      </div>

      {/* Overdue */}
      <div
        className={
          "flex items-center gap-3 rounded-lg border px-4 py-3 " +
          (overdue > 0
            ? "border-red-200 bg-red-50"
            : "bg-card")
        }
      >
        <div
          className={
            "flex size-9 shrink-0 items-center justify-center rounded-md " +
            (overdue > 0
              ? "bg-red-100 text-red-600"
              : "bg-muted text-muted-foreground")
          }
        >
          <AlertTriangle className="size-4" />
        </div>
        <div className="min-w-0">
          <p className={overdue > 0 ? "text-xs text-red-600" : "text-xs text-muted-foreground"}>
            Total Overdue
          </p>
          <p
            className={
              "truncate text-sm font-semibold tabular-nums " +
              (overdue > 0 ? "text-red-700" : "")
            }
          >
            {fmt(overdue, currency)}
          </p>
        </div>
      </div>

      {/* Paid this month */}
      <div className="flex items-center gap-3 rounded-lg border bg-card px-4 py-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="size-4" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Paid This Month</p>
          <p className="truncate text-sm font-semibold tabular-nums text-emerald-700">
            {fmt(paidThisMonth, currency)}
          </p>
        </div>
      </div>
    </div>
  )
}
