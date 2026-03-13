import { notFound } from "next/navigation"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import Link from "next/link"
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  FileText,
  Building2,
  Clock,
  DollarSign,
  FolderKanban,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ClientActions } from "../_components/client-actions"

const PROJECT_STATUS: Record<string, { label: string; className: string }> = {
  DRAFT:       { label: "Draft",       className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  IN_PROGRESS: { label: "In Progress", className: "bg-blue-100 text-blue-700 border-blue-200" },
  REVIEW:      { label: "Review",      className: "bg-yellow-100 text-yellow-700 border-yellow-200" },
  COMPLETED:   { label: "Completed",   className: "bg-green-100 text-green-700 border-green-200" },
  CANCELLED:   { label: "Cancelled",   className: "bg-red-100 text-red-700 border-red-200" },
}

const INVOICE_STATUS: Record<
  string,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  DRAFT:   { label: "Draft",   variant: "outline" },
  SENT:    { label: "Sent",    variant: "secondary" },
  PAID:    { label: "Paid",    variant: "default" },
  OVERDUE: { label: "Overdue", variant: "destructive" },
}

function fmt(date: Date | null) {
  if (!date) return "—"
  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  })
}

function fmtDuration(minutes: number): string {
  if (minutes <= 0) return "0h"
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await getServerSession(authOptions)
  const { id } = await params

  const [client, timeAgg, revenueAgg] = await Promise.all([
    prisma.client.findFirst({
      where: { id, userId: session!.user.id },
      include: {
        projects: {
          select: {
            id: true,
            name: true,
            status: true,
            deadline: true,
            billingType: true,
          },
          orderBy: { createdAt: "desc" },
        },
        invoices: {
          select: {
            id: true,
            number: true,
            status: true,
            total: true,
            issueDate: true,
            dueDate: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    // Total hours logged across all this client's projects
    prisma.timeEntry.aggregate({
      where: { project: { clientId: id, userId: session!.user.id } },
      _sum: { duration: true },
    }),
    // Revenue from paid invoices for this client
    prisma.invoice.aggregate({
      where: { clientId: id, userId: session!.user.id, status: "PAID" },
      _sum: { total: true },
    }),
  ])

  if (!client) notFound()

  const totalMinutes = timeAgg._sum.duration ?? 0
  const totalRevenue = Number(revenueAgg._sum.total ?? 0)
  const activeProjects = client.projects.filter((p) => p.status === "IN_PROGRESS").length

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon-sm" render={<Link href="/clients" />}>
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{client.name}</h1>
            {client.company && (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                <Building2 className="size-3.5" />
                {client.company}
              </p>
            )}
          </div>
        </div>
        <ClientActions
          client={{
            id: client.id,
            name: client.name,
            company: client.company,
            email: client.email,
            phone: client.phone,
            address: client.address,
            notes: client.notes,
          }}
        />
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-3 py-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <DollarSign className="size-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Paid revenue</p>
              <p className="text-lg font-semibold tabular-nums">
                {totalRevenue.toLocaleString("fr-MA")} MAD
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-3 py-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <Clock className="size-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Hours logged</p>
              <p className="text-lg font-semibold tabular-nums">
                {fmtDuration(totalMinutes)}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center gap-3 py-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
              <FolderKanban className="size-4 text-muted-foreground" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Active projects</p>
              <p className="text-lg font-semibold tabular-nums">
                {activeProjects}
                <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                  / {client.projects.length} total
                </span>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Info card */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Contact info
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {client.email ? (
              <div className="flex items-center gap-2.5 text-sm">
                <Mail className="size-4 shrink-0 text-muted-foreground" />
                <a
                  href={`mailto:${client.email}`}
                  className="truncate hover:underline underline-offset-4"
                >
                  {client.email}
                </a>
              </div>
            ) : null}

            {client.phone ? (
              <div className="flex items-center gap-2.5 text-sm">
                <Phone className="size-4 shrink-0 text-muted-foreground" />
                <a href={`tel:${client.phone}`} className="hover:underline underline-offset-4">
                  {client.phone}
                </a>
              </div>
            ) : null}

            {client.address ? (
              <div className="flex items-start gap-2.5 text-sm">
                <MapPin className="size-4 mt-0.5 shrink-0 text-muted-foreground" />
                <span className="text-muted-foreground">{client.address}</span>
              </div>
            ) : null}

            {!client.email && !client.phone && !client.address && (
              <p className="text-sm text-muted-foreground/60">No contact info added.</p>
            )}

            {client.notes && (
              <>
                <Separator />
                <div className="flex flex-col gap-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Notes
                  </p>
                  <p className="whitespace-pre-line text-sm text-muted-foreground">
                    {client.notes}
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Right: Projects + Invoices */}
        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* Projects */}
          <Card>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  Projects
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    ({client.projects.length})
                  </span>
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  render={<Link href={`/projects/new?clientId=${client.id}`} />}
                >
                  New project
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {client.projects.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                  No projects yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-4">Name</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Deadline</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {client.projects.map((project) => {
                      const s = PROJECT_STATUS[project.status] ?? {
                        label: project.status,
                        className: "bg-zinc-100 text-zinc-600 border-zinc-200",
                      }
                      return (
                        <TableRow key={project.id}>
                          <TableCell className="pl-4 font-medium">
                            <Link
                              href={`/projects/${project.id}`}
                              className="hover:underline underline-offset-4"
                            >
                              {project.name}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={s.className}>
                              {s.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {fmt(project.deadline)}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Invoices */}
          <Card>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  Invoices
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    ({client.invoices.length})
                  </span>
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  render={<Link href={`/invoices/new?clientId=${client.id}`} />}
                >
                  <FileText className="size-3.5" />
                  New invoice
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {client.invoices.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                  No invoices yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-4">Number</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Issued</TableHead>
                      <TableHead className="pr-4 text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {client.invoices.map((invoice) => {
                      const s = INVOICE_STATUS[invoice.status] ?? {
                        label: invoice.status,
                        variant: "outline" as const,
                      }
                      return (
                        <TableRow key={invoice.id}>
                          <TableCell className="pl-4 font-medium">
                            <Link
                              href={`/invoices/${invoice.id}`}
                              className="hover:underline underline-offset-4"
                            >
                              {invoice.number}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <Badge variant={s.variant}>{s.label}</Badge>
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {fmt(invoice.issueDate)}
                          </TableCell>
                          <TableCell className="pr-4 text-right font-medium tabular-nums">
                            {Number(invoice.total).toLocaleString("fr-MA")} MAD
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
      </div>
    </div>
  )
}
