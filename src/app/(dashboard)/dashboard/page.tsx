import type { Metadata } from "next"
export const metadata: Metadata = { title: "Dashboard" }

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import {
  DollarSign,
  FolderKanban,
  Users,
  FileText,
  ArrowRight,
  UserPlus,
  FolderPlus,
  FilePlus,
  AlertTriangle,
} from "lucide-react"
import Link from "next/link"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { markOverdueInvoices } from "@/lib/overdue"
import { computeDashboardStats } from "@/lib/stats"
import { RevenueChart }       from "./_components/revenue-chart"
import { HoursChart }         from "./_components/hours-chart"
import { ProjectStatusChart } from "./_components/project-status-chart"
import { TopClientsChart }    from "./_components/top-clients-chart"

// ─── Badge configs ───────────────────────────────────────────────────────────

import { PROJECT_STATUS_CLASSES as PROJECT_STATUS, INVOICE_STATUS_CLASSES as INVOICE_STATUS } from "@/lib/status-styles"

function fmtDate(date: Date | null): string {
  if (!date) return "No deadline"
  return new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  const userId  = session!.user.id

  // Auto-mark overdue invoices on dashboard load
  await markOverdueInvoices(userId)

  // Run all queries in parallel
  const [
    revenueAgg,
    activeProjectsCount,
    clientsCount,
    sentInvoices,
    overdueInvoices,
    recentProjects,
    recentInvoices,
    chartStats,
  ] = await Promise.all([
    // Total revenue from PAID invoices
    prisma.invoice.aggregate({
      where: { userId, status: "PAID" },
      _sum:  { total: true },
    }),
    // Active projects (IN_PROGRESS)
    prisma.project.count({ where: { userId, status: "IN_PROGRESS" } }),
    // All clients
    prisma.client.count({ where: { userId } }),
    // Pending (SENT) invoices
    prisma.invoice.findMany({
      where:  { userId, status: "SENT" },
      select: { total: true },
    }),
    // Overdue invoices
    prisma.invoice.findMany({
      where:   { userId, status: "OVERDUE" },
      select:  { id: true, number: true, total: true, dueDate: true },
      orderBy: { dueDate: "asc" },
    }),
    // Last 5 projects
    prisma.project.findMany({
      where:   { userId },
      include: { client: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take:    5,
    }),
    // Last 5 invoices
    prisma.invoice.findMany({
      where:   { userId },
      include: { client: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take:    5,
    }),
    // Chart data
    computeDashboardStats(userId),
  ])

  const totalRevenue  = Number(revenueAgg._sum.total ?? 0)
  const pendingAmount = sentInvoices.reduce((sum, inv) => sum + Number(inv.total), 0)
  const pendingCount  = sentInvoices.length
  const overdueTotal  = overdueInvoices.reduce((sum, inv) => sum + Number(inv.total), 0)

  const stats = [
    {
      label:    "Total Revenue",
      value:    `${totalRevenue.toLocaleString("fr-MA")} MAD`,
      sub:      "from paid invoices",
      positive: true as const,
      icon:     DollarSign,
      chip:     "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
    {
      label:    "Active Projects",
      value:    String(activeProjectsCount),
      sub:      "in progress",
      positive: null,
      icon:     FolderKanban,
      chip:     "bg-primary/10 text-primary",
    },
    {
      label:    "Total Clients",
      value:    String(clientsCount),
      sub:      clientsCount === 1 ? "client" : "clients",
      positive: null,
      icon:     Users,
      chip:     "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    },
    {
      label:    "Pending Invoices",
      value:    String(pendingCount),
      sub:      pendingCount > 0
        ? `${pendingAmount.toLocaleString("fr-MA")} MAD outstanding`
        : "nothing pending",
      positive: pendingCount > 0 ? (false as const) : (null as null),
      icon:     FileText,
      chip:     "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
  ]

  return (
    <div className="flex flex-col gap-8">
      {/* Heading */}
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Here&apos;s what&apos;s happening with your freelance business.
        </p>
      </div>

      {/* Overdue alert */}
      {overdueInvoices.length > 0 && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 dark:border-red-900/50 dark:bg-red-950/30">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-red-800 dark:text-red-300">
              {overdueInvoices.length === 1
                ? "1 invoice is overdue"
                : `${overdueInvoices.length} invoices are overdue`}
              {" "}—{" "}
              <span className="font-semibold tabular-nums">
                {overdueTotal.toLocaleString("fr-MA")} MAD
              </span>{" "}
              outstanding
            </p>
            <p className="mt-0.5 text-xs text-red-600 dark:text-red-400">
              {overdueInvoices.slice(0, 3).map((inv) => inv.number).join(", ")}
              {overdueInvoices.length > 3 && ` +${overdueInvoices.length - 3} more`}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="shrink-0 border-red-200 text-red-700 hover:bg-red-100 hover:text-red-800 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/50"
            render={<Link href="/invoices?status=OVERDUE" />}
          >
            View overdue
          </Button>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, sub, positive, icon: Icon, chip }) => (
          <Card key={label} className="transition-shadow hover:shadow-md">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">{label}</p>
                <div className={`flex size-8 items-center justify-center rounded-md ${chip}`}>
                  <Icon className="size-4" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-1">
              <span className="text-2xl font-semibold tracking-tight">{value}</span>
              <span
                className={
                  positive === true
                    ? "text-xs text-emerald-600"
                    : positive === false
                    ? "text-xs text-destructive"
                    : "text-xs text-muted-foreground"
                }
              >
                {sub}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ── Charts 2×2 grid ─────────────────────────────────────────────────── */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Analytics
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <RevenueChart       data={chartStats.revenue}       currency={chartStats.currency} />
          <HoursChart         data={chartStats.hours} />
          <ProjectStatusChart data={chartStats.projectStatus} />
          <TopClientsChart    data={chartStats.topClients}    currency={chartStats.currency} />
        </div>
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Quick Actions
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" render={<Link href="/clients/new" />}>
            <UserPlus className="size-3.5" />
            New Client
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" render={<Link href="/projects/new" />}>
            <FolderPlus className="size-3.5" />
            New Project
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" render={<Link href="/invoices/new" />}>
            <FilePlus className="size-3.5" />
            New Invoice
          </Button>
        </div>
      </div>

      {/* Recent lists */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

        {/* Recent Projects */}
        <Card>
          <CardHeader className="border-b pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Recent Projects</CardTitle>
              <Button variant="ghost" size="sm" render={<Link href="/projects" />} className="gap-1 text-xs">
                View all <ArrowRight className="size-3" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {recentProjects.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                No projects yet.{" "}
                <Link href="/projects/new" className="underline underline-offset-4">
                  Create one
                </Link>
              </p>
            ) : (
              <ul>
                {recentProjects.map((project, i) => {
                  const s = PROJECT_STATUS[project.status] ?? {
                    label:     project.status,
                    className: "bg-zinc-100 text-zinc-600 border-zinc-200",
                  }
                  return (
                    <li key={project.id}>
                      <Link
                        href={`/projects/${project.id}`}
                        className="flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted/50"
                      >
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="truncate text-sm font-medium">{project.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {project.client?.name ?? "No client"}
                            {project.deadline ? ` · Due ${fmtDate(project.deadline)}` : ""}
                          </span>
                        </div>
                        <Badge variant="outline" className={`ml-4 shrink-0 ${s.className}`}>
                          {s.label}
                        </Badge>
                      </Link>
                      {i < recentProjects.length - 1 && <Separator />}
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Recent Invoices */}
        <Card>
          <CardHeader className="border-b pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Recent Invoices</CardTitle>
              <Button variant="ghost" size="sm" render={<Link href="/invoices" />} className="gap-1 text-xs">
                View all <ArrowRight className="size-3" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {recentInvoices.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                No invoices yet.{" "}
                <Link href="/invoices/new" className="underline underline-offset-4">
                  Create one
                </Link>
              </p>
            ) : (
              <ul>
                {recentInvoices.map((invoice, i) => {
                  const s = INVOICE_STATUS[invoice.status] ?? {
                    label:     invoice.status,
                    className: "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800/60 dark:text-zinc-300 dark:border-zinc-700",
                  }
                  return (
                    <li key={invoice.id}>
                      <Link
                        href={`/invoices/${invoice.id}`}
                        className="flex items-center justify-between px-4 py-3 transition-colors hover:bg-muted/50"
                      >
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <span className="truncate text-sm font-medium">{invoice.number}</span>
                          <span className="text-xs text-muted-foreground">
                            {invoice.client?.name ?? "No client"} ·{" "}
                            {new Date(invoice.issueDate).toLocaleDateString("en-GB", {
                              day:   "numeric",
                              month: "short",
                            })}
                          </span>
                        </div>
                        <div className="ml-4 flex shrink-0 flex-col items-end gap-1">
                          <span className="text-sm font-semibold tabular-nums">
                            {Number(invoice.total).toLocaleString("fr-MA")} MAD
                          </span>
                          <Badge variant="outline" className={s.className}>{s.label}</Badge>
                        </div>
                      </Link>
                      {i < recentInvoices.length - 1 && <Separator />}
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>

      </div>
    </div>
  )
}
