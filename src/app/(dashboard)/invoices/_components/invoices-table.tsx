"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Eye, Trash2, FileText, Download } from "lucide-react"
import type { InvoiceRow } from "../page"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  DRAFT:   { label: "Draft",   className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  SENT:    { label: "Sent",    className: "bg-blue-100 text-blue-700 border-blue-200" },
  PAID:    { label: "Paid",    className: "bg-green-100 text-green-700 border-green-200" },
  OVERDUE: { label: "Overdue", className: "bg-red-100 text-red-700 border-red-200" },
}

const ALL_STATUSES = ["ALL", "DRAFT", "SENT", "PAID", "OVERDUE"] as const
type StatusFilter = (typeof ALL_STATUSES)[number]
type SortKey = "date_desc" | "date_asc" | "amount_desc" | "amount_asc"

const selectCls =
  "rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"

function fmtDate(iso: string | null) {
  if (!iso) return <span className="text-muted-foreground/40">—</span>
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

async function downloadPdf(invoiceId: string) {
  try {
    const { downloadInvoicePdf } = await import("@/lib/invoice-pdf")
    await downloadInvoicePdf(invoiceId)
  } catch {
    // silently ignore
  }
}

export function InvoicesTable({ invoices }: { invoices: InvoiceRow[] }) {
  const router = useRouter()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL")
  const [sort, setSort] = useState<SortKey>("date_desc")
  const [deleteTarget, setDeleteTarget] = useState<InvoiceRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: invoices.length }
    for (const inv of invoices) {
      counts[inv.status] = (counts[inv.status] ?? 0) + 1
    }
    return counts
  }, [invoices])

  const filtered = useMemo(() => {
    const base =
      statusFilter === "ALL"
        ? invoices
        : invoices.filter((inv) => inv.status === statusFilter)

    return [...base].sort((a, b) => {
      if (sort === "date_desc") return b.issueDate.localeCompare(a.issueDate)
      if (sort === "date_asc") return a.issueDate.localeCompare(b.issueDate)
      if (sort === "amount_desc") return Number(b.total) - Number(a.total)
      if (sort === "amount_asc") return Number(a.total) - Number(b.total)
      return 0
    })
  }, [invoices, statusFilter, sort])

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await fetch(`/api/invoices/${deleteTarget.id}`, { method: "DELETE" })
      setDeleteTarget(null)
      router.refresh()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      {/* Filter + Sort bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {ALL_STATUSES.map((s) => {
            const count = statusCounts[s] ?? 0
            const active = statusFilter === s
            return (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors " +
                  (active
                    ? "bg-primary text-primary-foreground"
                    : "border hover:bg-muted")
                }
              >
                {s === "ALL" ? "All" : STATUS_CONFIG[s]?.label ?? s}{" "}
                <span className="opacity-70">({count})</span>
              </button>
            )
          })}
        </div>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className={selectCls}
        >
          <option value="date_desc">Date: Newest</option>
          <option value="date_asc">Date: Oldest</option>
          <option value="amount_desc">Amount: High to Low</option>
          <option value="amount_asc">Amount: Low to High</option>
        </select>
      </div>

      {/* Table or empty state */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <FileText className="size-8 text-muted-foreground/50" />
            <p className="text-sm font-medium">
              {statusFilter !== "ALL" ? "No invoices match the selected filter" : "No invoices yet"}
            </p>
            {statusFilter === "ALL" && (
              <p className="text-xs text-muted-foreground">
                Create your first invoice to get started.
              </p>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="p-0 gap-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Invoice #</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Issue Date</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-4 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((inv) => {
                const s = STATUS_CONFIG[inv.status] ?? {
                  label: inv.status,
                  className: "bg-zinc-100 text-zinc-600 border-zinc-200",
                }
                return (
                  <TableRow key={inv.id}>
                    <TableCell className="pl-4 font-medium">
                      <Link
                        href={`/invoices/${inv.id}`}
                        className="hover:underline underline-offset-4"
                      >
                        {inv.number}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {inv.client ? (
                        <Link
                          href={`/clients/${inv.client.id}`}
                          className="hover:underline underline-offset-4"
                        >
                          {inv.client.name}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground/40">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {inv.project ? (
                        <Link
                          href={`/projects/${inv.project.id}`}
                          className="hover:underline underline-offset-4"
                        >
                          {inv.project.name}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground/40">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {fmtDate(inv.issueDate)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {fmtDate(inv.dueDate)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {Number(inv.total).toLocaleString("fr-MA")}{" "}
                      <span className="text-xs">MAD</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={s.className}>
                        {s.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          render={<Link href={`/invoices/${inv.id}`} />}
                          aria-label="View invoice"
                        >
                          <Eye className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Download PDF"
                          onClick={() => downloadPdf(inv.id)}
                        >
                          <Download className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          aria-label="Delete invoice"
                          onClick={() => setDeleteTarget(inv)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Delete confirmation dialog */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete invoice?</DialogTitle>
            <DialogDescription>
              Invoice <strong>{deleteTarget?.number}</strong> will be permanently
              deleted. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />} disabled={deleting}>
              Cancel
            </DialogClose>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete invoice"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
