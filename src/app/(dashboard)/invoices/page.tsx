import type { Metadata } from "next"
export const metadata: Metadata = { title: "Invoices" }

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import Link from "next/link"
import { FilePlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { InvoicesTable } from "./_components/invoices-table"
import { InvoiceSummaryBar } from "./_components/invoice-summary-bar"
import { markOverdueInvoices } from "@/lib/overdue"

export type InvoiceRow = {
  id: string
  number: string
  status: string
  issueDate: string
  dueDate: string | null
  subtotal: string
  taxRate: string
  taxAmount: string
  total: string
  notes: string | null
  clientId: string | null
  projectId: string | null
  userId: string
  createdAt: string
  client: { id: string; name: string } | null
  project: { id: string; name: string } | null
}

export default async function InvoicesPage() {
  const session = await getServerSession(authOptions)
  const userId = session!.user.id

  // Auto-mark overdue on every page load
  await markOverdueInvoices(userId)

  // Fetch user currency + all invoices in one shot
  const [userRecord, raw] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { currency: true } }),
    prisma.invoice.findMany({
      where: { userId },
      include: {
        client: { select: { id: true, name: true } },
        project: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ])

  const currency = userRecord?.currency ?? "MAD"

  // ── Summary calculations ──────────────────────────────────────────────────
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)

  let outstanding = 0
  let overdue = 0
  let paidThisMonth = 0

  for (const inv of raw) {
    const total = Number(inv.total)
    if (inv.status === "SENT" || inv.status === "OVERDUE") outstanding += total
    if (inv.status === "OVERDUE") overdue += total
    if (inv.status === "PAID" && inv.issueDate >= monthStart) paidThisMonth += total
  }
  // ─────────────────────────────────────────────────────────────────────────

  const invoices: InvoiceRow[] = raw.map((inv) => ({
    id: inv.id,
    number: inv.number,
    status: inv.status,
    issueDate: inv.issueDate.toISOString(),
    dueDate: inv.dueDate ? inv.dueDate.toISOString() : null,
    subtotal: String(inv.subtotal),
    taxRate: String(inv.taxRate),
    taxAmount: String(inv.taxAmount),
    total: String(inv.total),
    notes: inv.notes,
    clientId: inv.clientId,
    projectId: inv.projectId,
    userId: inv.userId,
    createdAt: inv.createdAt.toISOString(),
    client: inv.client,
    project: inv.project,
  }))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Invoices</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {invoices.length} {invoices.length === 1 ? "invoice" : "invoices"}
          </p>
        </div>
        <Button size="sm" render={<Link href="/invoices/new" />} className="gap-1.5">
          <FilePlus className="size-4" />
          New invoice
        </Button>
      </div>

      <InvoiceSummaryBar
        outstanding={outstanding}
        overdue={overdue}
        paidThisMonth={paidThisMonth}
        currency={currency}
      />

      <InvoicesTable invoices={invoices} />
    </div>
  )
}
