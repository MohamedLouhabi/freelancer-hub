"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Eye, Trash2, FileText, Download } from "lucide-react"
import { toast } from "sonner"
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
import { INVOICE_STATUS_CLASSES } from "@/lib/status-styles"

const ALL_STATUSES = ["ALL", "DRAFT", "SENT", "PAID", "OVERDUE"] as const
type StatusFilter = (typeof ALL_STATUSES)[number]
type SortKey = "date_desc" | "date_asc" | "amount_desc" | "amount_asc"

const selectCls =
  "rounded-lg border border-input bg-background text-foreground px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"

function fmtDate(iso: string | null) {
  if (!iso) return <span className="text-muted-foreground/40">—</span>
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  })
}

export function InvoicesTable({ invoices }: { invoices: InvoiceRow[] }) {
  const router = useRouter()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL")
  const [sort,         setSort]         = useState<SortKey>("date_desc")
  const [deleteTarget, setDeleteTarget] = useState<InvoiceRow | null>(null)
  const [deleting,     setDeleting]     = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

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
      if (sort === "date_desc")   return b.issueDate.localeCompare(a.issueDate)
      if (sort === "date_asc")    return a.issueDate.localeCompare(b.issueDate)
      if (sort === "amount_desc") return Number(b.total) - Number(a.total)
      if (sort === "amount_asc")  return Number(a.total) - Number(b.total)
      return 0
    })
  }, [invoices, statusFilter, sort])

  async function handleDownload(inv: InvoiceRow) {
    setDownloadingId(inv.id)
    try {
      const res = await fetch(`/api/invoices/${inv.id}/pdf`)
      if (!res.ok) throw new Error("Failed")
      const blob = await res.blob()
      const url  = URL.createObjectURL(blob)
      const a    = document.createElement("a")
      a.href     = url
      a.download = `${inv.number}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error("Failed to download PDF")
    } finally {
      setDownloadingId(null)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/invoices/${deleteTarget.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed")
      toast.success(`Invoice ${deleteTarget.number} deleted`)
      setDeleteTarget(null)
      router.refresh()
    } catch {
      toast.error("Failed to delete invoice")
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
            const count  = statusCounts[s] ?? 0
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
                {s === "ALL" ? "All" : INVOICE_STATUS_CLASSES[s]?.label ?? s}{" "}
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
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
              <FileText className="size-6 text-muted-foreground/60" />
            </div>
            <p className="text-sm font-medium">
              {statusFilter !== "ALL" ? "No invoices match the selected filter" : "No invoices yet"}
            </p>
            {statusFilter === "ALL" && (
              <p className="text-xs text-muted-foreground">
                Generate your first invoice to get started.
              </p>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="p-0 gap-0 overflow-hidden">
          <div className="overflow-x-auto">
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
                  const s = INVOICE_STATUS_CLASSES[inv.status] ?? {
                    label: inv.status,
                    className:
                      "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800/60 dark:text-zinc-300 dark:border-zinc-700",
                  }
                  return (
                    <TableRow key={inv.id}>
                      <TableCell className="pl-4 font-medium">
                        <Link href={`/invoices/${inv.id}`} className="hover:underline underline-offset-4">
                          {inv.number}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {inv.client ? (
                          <Link href={`/clients/${inv.client.id}`} className="hover:underline underline-offset-4">
                            {inv.client.name}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground/40">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {inv.project ? (
                          <Link href={`/projects/${inv.project.id}`} className="hover:underline underline-offset-4">
                            {inv.project.name}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground/40">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{fmtDate(inv.issueDate)}</TableCell>
                      <TableCell className="text-muted-foreground">{fmtDate(inv.dueDate)}</TableCell>
                      <TableCell className="text-muted-foreground tabular-nums">
                        {Number(inv.total).toLocaleString("fr-MA")}{" "}
                        <span className="text-xs">MAD</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={s.className}>{s.label}</Badge>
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
                            disabled={downloadingId === inv.id}
                            onClick={() => handleDownload(inv)}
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
          </div>
        </Card>
      )}

      {/* Delete dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete invoice?</DialogTitle>
            <DialogDescription>
              Invoice <strong>{deleteTarget?.number}</strong> will be permanently deleted.
              This action cannot be undone.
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
