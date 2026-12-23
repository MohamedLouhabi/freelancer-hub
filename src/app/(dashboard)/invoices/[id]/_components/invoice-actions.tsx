"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Download } from "lucide-react"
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

interface InvoiceActionsProps {
  invoice: {
    id: string
    number: string
    status: string
  }
}

export function InvoiceActions({ invoice }: InvoiceActionsProps) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  async function updateStatus(status: string) {
    setLoading(status)
    try {
      await fetch(`/api/invoices/${invoice.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      })
      router.refresh()
    } finally {
      setLoading(null)
    }
  }

  async function handleDownload() {
    setDownloading(true)
    try {
      const { downloadInvoicePdf } = await import("@/lib/invoice-pdf")
      await downloadInvoicePdf(invoice.id)
    } finally {
      setDownloading(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await fetch(`/api/invoices/${invoice.id}`, { method: "DELETE" })
      router.push("/invoices")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={downloading}
          onClick={handleDownload}
        >
          <Download className="size-3.5" />
          {downloading ? "Downloading…" : "Download PDF"}
        </Button>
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

        {invoice.status === "SENT" && (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={loading === "PAID"}
              onClick={() => updateStatus("PAID")}
            >
              {loading === "PAID" ? "Updating…" : "Mark as Paid"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
              disabled={loading === "OVERDUE"}
              onClick={() => updateStatus("OVERDUE")}
            >
              {loading === "OVERDUE" ? "Updating…" : "Mark as Overdue"}
            </Button>
          </>
        )}

        <Button
          size="sm"
          variant="destructive"
          onClick={() => setDeleteOpen(true)}
        >
          Delete
        </Button>
      </div>

      <Dialog open={deleteOpen} onOpenChange={(open) => { if (!open) setDeleteOpen(false) }}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete invoice?</DialogTitle>
            <DialogDescription>
              Invoice <strong>{invoice.number}</strong> will be permanently deleted.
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
