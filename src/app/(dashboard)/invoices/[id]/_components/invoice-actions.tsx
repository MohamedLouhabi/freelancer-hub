"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Mail, RotateCcw } from "lucide-react"
import { toast } from "sonner"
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

export interface InvoiceActionsProps {
  invoice: {
    id: string
    number: string
    status: string
    clientEmail?: string | null
    clientName?: string | null
    total: string
    currency: string
    dueDate?: string | null
    userCompany: string
  }
}

export function InvoiceActions({ invoice }: InvoiceActionsProps) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function updateStatus(status: string) {
    setLoading(status)
    try {
      const res = await fetch(`/api/invoices/${invoice.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) throw new Error()
      const labels: Record<string, string> = { SENT: "Marked as sent", PAID: "Marked as paid", DRAFT: "Reverted to draft" }
      toast.success(labels[status] ?? "Status updated")
      router.refresh()
    } catch {
      toast.error("Failed to update status")
    } finally {
      setLoading(null)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await fetch(`/api/invoices/${invoice.id}`, { method: "DELETE" })
      toast.success(`Invoice ${invoice.number} deleted`)
      router.push("/invoices")
    } finally {
      setDeleting(false)
    }
  }

  function handleSendInvoice() {
    const dueStr = invoice.dueDate
      ? new Date(invoice.dueDate).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "N/A"
    const totalFmt = Number(invoice.total).toLocaleString("en", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    const subject = encodeURIComponent(
      `Invoice ${invoice.number} from ${invoice.userCompany}`
    )
    const body = encodeURIComponent(
      `Dear ${invoice.clientName ?? "Client"},\n\nPlease find attached invoice ${invoice.number} for ${totalFmt} ${invoice.currency}, due by ${dueStr}.\n\nPlease don't hesitate to reach out if you have any questions.\n\nBest regards,\n${invoice.userCompany}`
    )
    window.location.href = `mailto:${invoice.clientEmail ?? ""}?subject=${subject}&body=${body}`
  }

  const isLoading = loading !== null

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {/* Email send */}
        {invoice.clientEmail && (
          <Button
            size="sm"
            variant="outline"
            onClick={handleSendInvoice}
            disabled={isLoading}
          >
            <Mail className="size-4" />
            Send Invoice
          </Button>
        )}

        {/* DRAFT → Sent */}
        {invoice.status === "DRAFT" && (
          <Button
            size="sm"
            variant="outline"
            disabled={loading === "SENT"}
            onClick={() => updateStatus("SENT")}
          >
            {loading === "SENT" ? "Updating…" : "Mark as Sent"}
          </Button>
        )}

        {/* SENT → Paid */}
        {invoice.status === "SENT" && (
          <Button
            size="sm"
            variant="outline"
            disabled={loading === "PAID"}
            onClick={() => updateStatus("PAID")}
          >
            {loading === "PAID" ? "Updating…" : "Mark as Paid"}
          </Button>
        )}

        {/* OVERDUE → can only go to Paid or Draft */}
        {invoice.status === "OVERDUE" && (
          <Button
            size="sm"
            variant="outline"
            disabled={loading === "PAID"}
            onClick={() => updateStatus("PAID")}
          >
            {loading === "PAID" ? "Updating…" : "Mark as Paid"}
          </Button>
        )}

        {/* Revert to Draft — any non-DRAFT status */}
        {invoice.status !== "DRAFT" && (
          <Button
            size="sm"
            variant="ghost"
            className="text-muted-foreground hover:text-foreground"
            disabled={loading === "DRAFT"}
            onClick={() => updateStatus("DRAFT")}
          >
            <RotateCcw className="size-3.5" />
            {loading === "DRAFT" ? "Reverting…" : "Revert to Draft"}
          </Button>
        )}

        <Button
          size="sm"
          variant="destructive"
          onClick={() => setDeleteOpen(true)}
          disabled={isLoading}
        >
          Delete
        </Button>
      </div>

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (!open) setDeleteOpen(false)
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete invoice?</DialogTitle>
            <DialogDescription>
              Invoice <strong>{invoice.number}</strong> will be permanently
              deleted. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />} disabled={deleting}>
              Cancel
            </DialogClose>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "Delete invoice"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
