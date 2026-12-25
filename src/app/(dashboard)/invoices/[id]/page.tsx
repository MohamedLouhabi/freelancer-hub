import { notFound } from "next/navigation"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { InvoiceActions } from "./_components/invoice-actions"
import { DownloadPdfButton } from "./_components/download-pdf-button"

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  DRAFT:   { label: "Draft",   className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  SENT:    { label: "Sent",    className: "bg-blue-100 text-blue-700 border-blue-200" },
  PAID:    { label: "Paid",    className: "bg-green-100 text-green-700 border-green-200" },
  OVERDUE: { label: "Overdue", className: "bg-red-100 text-red-700 border-red-200" },
}

function fmt(date: Date | string | null) {
  if (!date) return "—"
  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await getServerSession(authOptions)
  const { id } = await params

  const invoice = await prisma.invoice.findFirst({
    where: { id, userId: session!.user.id },
    include: {
      items: true,
      client: true,
      project: { select: { id: true, name: true } },
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          company: true,
          address: true,
          phone: true,
          currency: true,
        },
      },
    },
  })

  if (!invoice) notFound()

  const status = STATUS_CONFIG[invoice.status] ?? {
    label: invoice.status,
    className: "bg-zinc-100 text-zinc-600 border-zinc-200",
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Page header / action bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon-sm" render={<Link href="/invoices" />}>
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{invoice.number}</h1>
            {invoice.project && (
              <p className="mt-0.5 text-sm text-muted-foreground">
                <Link
                  href={`/projects/${invoice.project.id}`}
                  className="hover:underline underline-offset-4"
                >
                  {invoice.project.name}
                </Link>
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DownloadPdfButton invoiceId={invoice.id} invoiceNumber={invoice.number} />
          <InvoiceActions
            invoice={{
              id: invoice.id,
              number: invoice.number,
              status: invoice.status,
              clientEmail: invoice.client?.email ?? null,
              clientName: invoice.client?.name ?? null,
              total: String(invoice.total),
              currency: invoice.user.currency ?? "MAD",
              dueDate: invoice.dueDate?.toISOString() ?? null,
              userCompany: invoice.user.company ?? invoice.user.name ?? "Your Company",
            }}
          />
        </div>
      </div>

      {/* Invoice card */}
      <Card className="max-w-4xl mx-auto w-full">
        <CardContent className="p-8 flex flex-col gap-8">
          {/* Header section */}
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            {/* From */}
            <div className="flex flex-col gap-1">
              <p className="text-lg font-semibold">
                {invoice.user.company ?? invoice.user.name}
              </p>
              {invoice.user.address && (
                <p className="text-sm text-muted-foreground whitespace-pre-line">
                  {invoice.user.address}
                </p>
              )}
              <p className="text-sm text-muted-foreground">{invoice.user.email}</p>
              {invoice.user.phone && (
                <p className="text-sm text-muted-foreground">{invoice.user.phone}</p>
              )}
            </div>

            {/* Invoice info */}
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <p className="text-3xl font-bold tracking-tight uppercase text-muted-foreground/30">
                Invoice
              </p>
              <p className="text-lg font-semibold">{invoice.number}</p>
              <Badge variant="outline" className={status.className}>
                {status.label}
              </Badge>
              <div className="mt-1 flex flex-col items-start gap-1 text-sm text-muted-foreground sm:items-end">
                <span>
                  Issued: <span className="font-medium text-foreground">{fmt(invoice.issueDate)}</span>
                </span>
                {invoice.dueDate && (
                  <span>
                    Due: <span className="font-medium text-foreground">{fmt(invoice.dueDate)}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <Separator />

          {/* Bill To */}
          <div className="flex flex-col gap-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Bill To
            </p>
            {invoice.client ? (
              <>
                <p className="font-semibold">{invoice.client.name}</p>
                {invoice.client.company && (
                  <p className="text-sm text-muted-foreground">{invoice.client.company}</p>
                )}
                {invoice.client.email && (
                  <p className="text-sm text-muted-foreground">{invoice.client.email}</p>
                )}
                {invoice.client.address && (
                  <p className="text-sm text-muted-foreground whitespace-pre-line">
                    {invoice.client.address}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">No client</p>
            )}
          </div>

          <Separator />

          {/* Items table */}
          <div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-8 pl-0">#</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Rate (MAD)</TableHead>
                  <TableHead className="pr-0 text-right">Amount (MAD)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.items.map((item, idx) => (
                  <TableRow key={item.id} className="hover:bg-transparent">
                    <TableCell className="pl-0 text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell>{item.description}</TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {Number(item.quantity).toLocaleString("fr-MA")}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {Number(item.rate).toLocaleString("fr-MA", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </TableCell>
                    <TableCell className="pr-0 text-right font-medium">
                      {Number(item.amount).toLocaleString("fr-MA", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <Separator />

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full max-w-xs flex flex-col gap-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>
                  {Number(invoice.subtotal).toLocaleString("fr-MA", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  <span className="text-xs text-muted-foreground">MAD</span>
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  Tax ({Number(invoice.taxRate).toLocaleString("fr-MA")}%)
                </span>
                <span>
                  {Number(invoice.taxAmount).toLocaleString("fr-MA", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  <span className="text-xs text-muted-foreground">MAD</span>
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between font-bold text-base">
                <span>Total</span>
                <span>
                  {Number(invoice.total).toLocaleString("fr-MA", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  <span className="text-sm font-semibold text-muted-foreground">MAD</span>
                </span>
              </div>
            </div>
          </div>

          {/* Notes */}
          {invoice.notes && (
            <>
              <Separator />
              <div className="flex flex-col gap-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Notes
                </p>
                <p className="text-sm text-muted-foreground whitespace-pre-line">
                  {invoice.notes}
                </p>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
