import { notFound } from "next/navigation"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import Link from "next/link"
import {
  ArrowLeft,
  CalendarDays,
  DollarSign,
  User2,
  Clock,
  FileText,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ProjectActions } from "./_components/project-actions"
import { TaskList } from "./_components/task-list"

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  DRAFT:       { label: "Draft",       className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  IN_PROGRESS: { label: "In Progress", className: "bg-blue-100 text-blue-700 border-blue-200" },
  REVIEW:      { label: "Review",      className: "bg-yellow-100 text-yellow-700 border-yellow-200" },
  COMPLETED:   { label: "Completed",   className: "bg-green-100 text-green-700 border-green-200" },
  CANCELLED:   { label: "Cancelled",   className: "bg-red-100 text-red-700 border-red-200" },
}

const INVOICE_STATUS: Record<string, { label: string; variant: "default" | "secondary" | "outline" | "destructive" }> = {
  DRAFT:   { label: "Draft",   variant: "outline" },
  SENT:    { label: "Sent",    variant: "secondary" },
  PAID:    { label: "Paid",    variant: "default" },
  OVERDUE: { label: "Overdue", variant: "destructive" },
}

function fmt(date: Date | string | null) {
  if (!date) return "—"
  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function fmtDuration(minutes: number | null) {
  if (!minutes) return "—"
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h}h ${m > 0 ? `${m}m` : ""}`.trim() : `${m}m`
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await getServerSession(authOptions)
  const { id } = await params

  const project = await prisma.project.findFirst({
    where: { id, userId: session!.user.id },
    include: {
      client: { select: { id: true, name: true } },
      tasks: { orderBy: { order: "asc" } },
      timeEntries: { orderBy: { startTime: "desc" } },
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
  })

  if (!project) notFound()

  const status = STATUS_CONFIG[project.status] ?? {
    label: project.status,
    className: "bg-zinc-100 text-zinc-600 border-zinc-200",
  }

  const totalMinutes = project.timeEntries.reduce(
    (sum, te) => sum + (te.duration ?? 0),
    0
  )

  const unbilledEntries = project.timeEntries.filter(
    (te) => !te.billed && te.endTime && te.duration
  )
  const unbilledMinutes = unbilledEntries.reduce((sum, te) => sum + (te.duration ?? 0), 0)

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon-sm" render={<Link href="/projects" />}>
            <ArrowLeft className="size-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
              <Badge variant="outline" className={status.className}>
                {status.label}
              </Badge>
            </div>
            {project.client && (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                <User2 className="size-3.5" />
                <Link
                  href={`/clients/${project.client.id}`}
                  className="hover:underline underline-offset-4"
                >
                  {project.client.name}
                </Link>
              </p>
            )}
          </div>
        </div>
        <ProjectActions
          project={{
            id: project.id,
            name: project.name,
            description: project.description,
            status: project.status,
            billingType: project.billingType,
            hourlyRate: project.hourlyRate != null ? String(project.hourlyRate) : null,
            fixedPrice: project.fixedPrice != null ? String(project.fixedPrice) : null,
            budget: project.budget != null ? String(project.budget) : null,
            deadline: project.deadline ? project.deadline.toISOString() : null,
            clientId: project.clientId,
          }}
        />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="time">
            Time Entries
            {project.timeEntries.length > 0 && (
              <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-xs font-medium">
                {project.timeEntries.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="invoices">
            Invoices
            {project.invoices.length > 0 && (
              <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-xs font-medium">
                {project.invoices.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── Overview ── */}
        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Billing */}
            <Card>
              <CardContent className="flex flex-col gap-1 pt-5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Billing
                </p>
                <p className="text-lg font-semibold">
                  {project.billingType === "HOURLY" ? (
                    <>
                      {project.hourlyRate != null
                        ? `${Number(project.hourlyRate).toLocaleString("fr-MA")} MAD/h`
                        : "Hourly"}
                    </>
                  ) : (
                    <>
                      {project.fixedPrice != null
                        ? `${Number(project.fixedPrice).toLocaleString("fr-MA")} MAD`
                        : "Fixed"}
                    </>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {project.billingType === "HOURLY" ? "Hourly rate" : "Fixed price"}
                </p>
              </CardContent>
            </Card>

            {/* Budget */}
            <Card>
              <CardContent className="flex flex-col gap-1 pt-5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Budget
                </p>
                <p className="text-lg font-semibold">
                  {project.budget != null
                    ? `${Number(project.budget).toLocaleString("fr-MA")} MAD`
                    : "—"}
                </p>
                <p className="text-xs text-muted-foreground">Total budget</p>
              </CardContent>
            </Card>

            {/* Deadline */}
            <Card>
              <CardContent className="flex flex-col gap-1 pt-5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Deadline
                </p>
                <p className="text-lg font-semibold">{fmt(project.deadline)}</p>
                <p className="text-xs text-muted-foreground">Due date</p>
              </CardContent>
            </Card>

            {/* Time logged */}
            <Card>
              <CardContent className="flex flex-col gap-1 pt-5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Time logged
                </p>
                <p className="text-lg font-semibold">{fmtDuration(totalMinutes)}</p>
                <p className="text-xs text-muted-foreground">
                  {project.timeEntries.length}{" "}
                  {project.timeEntries.length === 1 ? "entry" : "entries"}
                </p>
              </CardContent>
            </Card>
          </div>

          {project.description && (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                  Description
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground whitespace-pre-line">
                  {project.description}
                </p>
              </CardContent>
            </Card>
          )}

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                Details
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <div className="flex items-center gap-2">
                <User2 className="size-4 shrink-0 text-muted-foreground" />
                <span className="text-muted-foreground">Client:</span>
                {project.client ? (
                  <Link
                    href={`/clients/${project.client.id}`}
                    className="font-medium hover:underline underline-offset-4"
                  >
                    {project.client.name}
                  </Link>
                ) : (
                  <span className="text-muted-foreground/60">No client</span>
                )}
              </div>
              <Separator />
              <div className="flex items-center gap-2">
                <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                <span className="text-muted-foreground">Created:</span>
                <span className="font-medium">{fmt(project.createdAt)}</span>
              </div>
              <Separator />
              <div className="flex items-center gap-2">
                <DollarSign className="size-4 shrink-0 text-muted-foreground" />
                <span className="text-muted-foreground">Invoices:</span>
                <span className="font-medium">{project.invoices.length}</span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Tasks ── */}
        <TabsContent value="tasks" className="mt-4">
          <Card className="p-0 gap-0">
            <CardHeader className="border-b px-4 py-3">
              <CardTitle className="text-base">Tasks</CardTitle>
            </CardHeader>
            <TaskList
              projectId={project.id}
              initialTasks={project.tasks.map((t) => ({
                id: t.id,
                title: t.title,
                completed: t.completed,
                order: t.order,
              }))}
            />
          </Card>
        </TabsContent>

        {/* ── Time Entries ── */}
        <TabsContent value="time" className="mt-4">
          {/* Summary strip */}
          {totalMinutes > 0 && (
            <div className="mb-3 flex items-center gap-6 rounded-lg border bg-muted/30 px-4 py-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Total logged
                </p>
                <p className="text-xl font-bold tabular-nums">{fmtDuration(totalMinutes)}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Entries
                </p>
                <p className="text-xl font-bold tabular-nums">{project.timeEntries.length}</p>
              </div>
              {project.billingType === "HOURLY" && unbilledEntries.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Unbilled
                  </p>
                  <p className="text-xl font-bold tabular-nums text-amber-600">
                    {fmtDuration(unbilledMinutes)}
                    <span className="ml-1.5 text-sm font-normal text-muted-foreground">
                      ({unbilledEntries.length} {unbilledEntries.length === 1 ? "entry" : "entries"})
                    </span>
                  </p>
                </div>
              )}
            </div>
          )}

          <Card>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Time Entries</CardTitle>
                <div className="flex items-center gap-2">
                  {project.client && (project.billingType === "HOURLY" ? unbilledEntries.length > 0 : project.fixedPrice != null) && (
                    <Button
                      size="sm"
                      variant="outline"
                      render={<Link href={`/invoices/new?projectId=${project.id}&generate=true`} />}
                    >
                      <FileText className="size-3.5" />
                      Generate Invoice
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    render={<Link href={`/time?projectId=${project.id}`} />}
                  >
                    <Clock className="size-3.5" />
                    Log time
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {project.timeEntries.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                  <Clock className="size-8 text-muted-foreground/50" />
                  <p className="text-sm font-medium">No time entries yet</p>
                  <p className="text-xs text-muted-foreground">
                    Use the time tracker to log hours against this project.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-4">Description</TableHead>
                      <TableHead>Start</TableHead>
                      <TableHead>End</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="pr-4 text-right">Duration</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {project.timeEntries.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="pl-4">
                          {entry.description ?? (
                            <span className="text-muted-foreground/40">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {new Date(entry.startTime).toLocaleString("en-GB", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {entry.endTime
                            ? new Date(entry.endTime).toLocaleString("en-GB", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : <span className="text-blue-600 text-xs font-medium">Running</span>}
                        </TableCell>
                        <TableCell>
                          {entry.billed ? (
                            <Badge variant="outline" className="bg-green-100 text-green-700 border-green-200">
                              Billed
                            </Badge>
                          ) : entry.endTime ? (
                            <Badge variant="outline" className="bg-amber-100 text-amber-700 border-amber-200">
                              Unbilled
                            </Badge>
                          ) : null}
                        </TableCell>
                        <TableCell className="pr-4 text-right font-medium tabular-nums">
                          {fmtDuration(entry.duration)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Invoices ── */}
        <TabsContent value="invoices" className="mt-4">
          <Card>
            <CardHeader className="border-b pb-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">
                  Invoices
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    ({project.invoices.length})
                  </span>
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  render={<Link href={`/invoices/new?projectId=${project.id}`} />}
                >
                  <FileText className="size-3.5" />
                  New invoice
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {project.invoices.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                  <FileText className="size-8 text-muted-foreground/50" />
                  <p className="text-sm font-medium">No invoices yet</p>
                  <p className="text-xs text-muted-foreground">
                    Invoices linked to this project will appear here.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="pl-4">Number</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Issued</TableHead>
                      <TableHead>Due</TableHead>
                      <TableHead className="pr-4 text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {project.invoices.map((invoice) => {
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
                          <TableCell className="text-muted-foreground">
                            {fmt(invoice.dueDate)}
                          </TableCell>
                          <TableCell className="pr-4 text-right font-medium">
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
        </TabsContent>
      </Tabs>
    </div>
  )
}
