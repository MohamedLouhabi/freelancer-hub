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
} from "lucide-react"
import Link from "next/link"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

// ─── Badge configs ───────────────────────────────────────────────────────────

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

function fmtDate(date: Date | null): string {
  if (!date) return "No deadline"
  return new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)
  const userId = session!.user.id

  const [
    revenueAgg,
    activeProjectsCount,
    clientsCount,
    sentInvoices,
    recentProjects,
    recentInvoices,
  ] = await Promise.all([
    // Total revenue from PAID invoices
    prisma.invoice.aggregate({
      where: { userId, status: "PAID" },
      _sum: { total: true },
    }),
    // Active projects (IN_PROGRESS)
    prisma.project.count({ where: { userId, status: "IN_PROGRESS" } }),
    // All clients
    prisma.client.count({ where: { userId } }),
    // Pending (SENT) invoices
    prisma.invoice.findMany({
      where: { userId, status: "SENT" },
      select: { total: true },
    }),
    // Last 5 projects
    prisma.project.findMany({
      where: { userId },
      include: { client: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    // Last 5 invoices
    prisma.invoice.findMany({
      where: { userId },
      include: { client: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ])

  const totalRevenue = Number(revenueAgg._sum.total ?? 0)
  const pendingAmount = sentInvoices.reduce((sum, inv) => sum + Number(inv.total), 0)
  const pendingCount = sentInvoices.length

  const stats = [
    {
      label: "Total Revenue",
      value: `${totalRevenue.toLocaleString("fr-MA")} MAD`,
      sub: "from paid invoices",
      positive: true as const,
      icon: DollarSign,
    },
    {
      label: "Active Projects",
      value: String(activeProjectsCount),
      sub: "in progress",
      positive: null,
      icon: FolderKanban,
    },
    {
      label: "Total Clients",
      value: String(clientsCount),
      sub: clientsCount === 1 ? "client" : "clients",
      positive: null,
      icon: Users,
    },
    {
      label: "Pending Invoices",
      value: String(pendingCount),
      sub: pendingCount > 0
        ? `${pendingAmount.toLocaleString("fr-MA")} MAD outstanding`
        : "nothing pending",
      positive: pendingCount > 0 ? (false as const) : (null as null),
      icon: FileText,
    },
  ]

  return (
    <div className="flex flex-col gap-8">
      {/* Heading */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Here&apos;s what&apos;s happening with your freelance business.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, sub, positive, icon: Icon }) => (
          <Card key={label}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardDescription>{label}</CardDescription>
                <div className="flex size-8 items-center justify-center rounded-md bg-muted">
                  <Icon className="size-4 text-muted-foreground" />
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
                    label: project.status,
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
                    label: invoice.status,
                    variant: "outline" as const,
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
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                        </div>
                        <div className="ml-4 flex shrink-0 flex-col items-end gap-1">
                          <span className="text-sm font-semibold tabular-nums">
                            {Number(invoice.total).toLocaleString("fr-MA")} MAD
                          </span>
                          <Badge variant={s.variant}>{s.label}</Badge>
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
