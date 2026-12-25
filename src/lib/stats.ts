import { prisma } from "@/lib/prisma"

export type RevenuePoint   = { month: string; amount: number }
export type HoursPoint     = { week: string;  hours: number }
export type StatusPoint    = { status: string; count: number }
export type ClientPoint    = { name: string;  revenue: number }

export type DashboardStats = {
  revenue:       RevenuePoint[]
  hours:         HoursPoint[]
  projectStatus: StatusPoint[]
  topClients:    ClientPoint[]
  currency:      string
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT:       "Draft",
  IN_PROGRESS: "In Progress",
  REVIEW:      "Review",
  COMPLETED:   "Completed",
  CANCELLED:   "Cancelled",
}

/** Monday of the ISO week containing `d` */
function weekMonday(d: Date): Date {
  const day = d.getDay() // 0=Sun … 6=Sat
  const diff = day === 0 ? -6 : 1 - day
  const m = new Date(d)
  m.setDate(m.getDate() + diff)
  m.setHours(0, 0, 0, 0)
  return m
}

function isoDate(d: Date): string {
  return d.toISOString().split("T")[0]
}

export async function computeDashboardStats(userId: string): Promise<DashboardStats> {
  const now  = new Date()
  const y12  = new Date(now.getFullYear(), now.getMonth() - 11, 1)
  const w8   = new Date(now.getTime() - 8 * 7 * 24 * 60 * 60 * 1000)

  const [user, paidInvoices, timeEntries, projectGroups, clientInvoices] =
    await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { currency: true } }),

      // PAID invoices last 12 months
      prisma.invoice.findMany({
        where: { userId, status: "PAID", issueDate: { gte: y12 } },
        select: { issueDate: true, total: true },
      }),

      // Time entries last 8 weeks with both start + end
      prisma.timeEntry.findMany({
        where: {
          project: { userId },
          startTime: { gte: w8 },
          endTime:   { not: null },
        },
        select: { startTime: true, endTime: true },
      }),

      // Project counts per status
      prisma.project.groupBy({
        by:     ["status"],
        where:  { userId },
        _count: true,
      }),

      // All PAID invoices with client name
      prisma.invoice.findMany({
        where:  { userId, status: "PAID", clientId: { not: null } },
        select: { total: true, client: { select: { name: true } } },
      }),
    ])

  // ── Revenue: last 12 months initialised to 0 ─────────────────────────────
  const revMap = new Map<string, number>()
  for (let i = 11; i >= 0; i--) {
    const d   = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    revMap.set(key, 0)
  }
  for (const inv of paidInvoices) {
    const d   = new Date(inv.issueDate)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    if (revMap.has(key)) revMap.set(key, revMap.get(key)! + Number(inv.total))
  }
  const revenue: RevenuePoint[] = Array.from(revMap.entries()).map(([k, amount]) => ({
    month:  new Date(k + "-01").toLocaleDateString("en-GB", { month: "short", year: "2-digit" }),
    amount: Math.round(amount * 100) / 100,
  }))

  // ── Hours: last 8 complete weeks + current partial week ──────────────────
  const hoursMap = new Map<string, number>()
  // Seed 8 week keys (Monday of each week from 8 weeks ago up to current week)
  for (let i = 7; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000)
    hoursMap.set(isoDate(weekMonday(d)), 0)
  }
  for (const entry of timeEntries) {
    if (!entry.endTime) continue
    const h   = (entry.endTime.getTime() - entry.startTime.getTime()) / 3_600_000
    const key = isoDate(weekMonday(new Date(entry.startTime)))
    if (hoursMap.has(key)) hoursMap.set(key, hoursMap.get(key)! + h)
  }
  const hours: HoursPoint[] = Array.from(hoursMap.entries()).map(([k, h]) => ({
    week:  new Date(k).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
    hours: Math.round(h * 10) / 10,
  }))

  // ── Project status breakdown ──────────────────────────────────────────────
  const projectStatus: StatusPoint[] = projectGroups.map((g) => ({
    status: STATUS_LABELS[g.status] ?? g.status,
    count:  g._count,
  }))

  // ── Top 5 clients by total revenue ───────────────────────────────────────
  const clientMap = new Map<string, number>()
  for (const inv of clientInvoices) {
    if (!inv.client) continue
    const n = inv.client.name
    clientMap.set(n, (clientMap.get(n) ?? 0) + Number(inv.total))
  }
  const topClients: ClientPoint[] = Array.from(clientMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, revenue]) => ({ name, revenue: Math.round(revenue * 100) / 100 }))

  return {
    revenue,
    hours,
    projectStatus,
    topClients,
    currency: user?.currency ?? "MAD",
  }
}
