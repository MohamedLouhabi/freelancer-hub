import { prisma } from "@/lib/prisma"

// ── Types ─────────────────────────────────────────────────────────────────────

export type ReportData = {
  from:     string   // ISO string
  to:       string   // ISO string
  currency: string
  revenue: {
    total:         number
    prevTotal:     number
    prevLabel:     string
    changePercent: number | null
    byClient:  { id: string; name: string; count: number; total: number }[]
    byProject: { id: string; name: string; count: number; total: number }[]
  }
  time: {
    totalHours: number
    avgPerDay:  number
    workedDays: number
    byProject:  { id: string; name: string; hours: number }[]
    byDay:      { date: string; hours: number }[]
    chartGranularity: "day" | "week" | "month"
  }
  invoices: {
    totalInvoiced:  number
    totalPaid:      number
    outstanding:    number
    avgPaymentDays: number | null
    byStatus: { status: string; count: number; amount: number }[]
  }
}

// ── Date-range helpers ─────────────────────────────────────────────────────────

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0)
}
function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)
}
function weekMonday(d: Date): Date {
  const day  = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const m    = new Date(d)
  m.setDate(m.getDate() + diff)
  m.setHours(0, 0, 0, 0)
  return m
}
function isoDate(d: Date) {
  return d.toISOString().split("T")[0]
}
function fmtShort(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
}
function fmtFull(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

export type DatePreset = "this_week" | "this_month" | "last_month" | "this_year" | "custom"

export function getDateRange(
  preset: string,
  customFrom?: string,
  customTo?:   string,
): { from: Date; to: Date; label: string } {
  const now = new Date()

  switch (preset as DatePreset) {
    case "this_week": {
      const from = weekMonday(now)
      const to   = new Date(from)
      to.setDate(from.getDate() + 6)
      to.setHours(23, 59, 59, 999)
      return { from, to, label: `${fmtShort(from)} – ${fmtFull(to)}` }
    }
    case "last_month": {
      const from = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const to   = endOfDay(new Date(now.getFullYear(), now.getMonth(), 0))
      return {
        from, to,
        label: from.toLocaleDateString("en-GB", { month: "long", year: "numeric" }),
      }
    }
    case "this_year": {
      const from = new Date(now.getFullYear(), 0, 1)
      const to   = endOfDay(new Date(now.getFullYear(), 11, 31))
      return { from, to, label: String(now.getFullYear()) }
    }
    case "custom": {
      const from = customFrom ? startOfDay(new Date(customFrom)) : startOfDay(new Date(now.getFullYear(), now.getMonth(), 1))
      const to   = customTo   ? endOfDay(new Date(customTo))     : endOfDay(now)
      return { from, to, label: `${fmtShort(from)} – ${fmtFull(to)}` }
    }
    default: // this_month
    case "this_month": {
      const from = new Date(now.getFullYear(), now.getMonth(), 1)
      const to   = endOfDay(new Date(now.getFullYear(), now.getMonth() + 1, 0))
      return {
        from, to,
        label: from.toLocaleDateString("en-GB", { month: "long", year: "numeric" }),
      }
    }
  }
}

// ── Data computation ───────────────────────────────────────────────────────────

export async function computeReportData(
  userId: string,
  from:   Date,
  to:     Date,
): Promise<ReportData> {
  // Previous period: equal duration immediately before current
  const duration = to.getTime() - from.getTime()
  const prevFrom = new Date(from.getTime() - duration - 1)
  const prevTo   = new Date(from.getTime() - 1)

  const prevLabel = `${fmtShort(prevFrom)} – ${fmtFull(prevTo)}`

  const [user, currPaid, prevPaid, allInvoices, timeEntries] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { currency: true } }),

    // Current period PAID invoices
    prisma.invoice.findMany({
      where: { userId, status: "PAID", issueDate: { gte: from, lte: to } },
      include: {
        client:  { select: { id: true, name: true } },
        project: { select: { id: true, name: true } },
      },
    }),

    // Previous period PAID totals only
    prisma.invoice.findMany({
      where:  { userId, status: "PAID", issueDate: { gte: prevFrom, lte: prevTo } },
      select: { total: true },
    }),

    // All invoices in period (for invoices report)
    prisma.invoice.findMany({
      where:  { userId, issueDate: { gte: from, lte: to } },
      select: { status: true, total: true, issueDate: true, updatedAt: true },
    }),

    // Time entries in period with project info
    prisma.timeEntry.findMany({
      where: {
        project:   { userId },
        startTime: { gte: from, lte: to },
        endTime:   { not: null },
      },
      include: { project: { select: { id: true, name: true } } },
    }),
  ])

  const currency = user?.currency ?? "MAD"

  // ── Revenue ──────────────────────────────────────────────────────────────────
  const currTotal = currPaid.reduce((s, i) => s + Number(i.total), 0)
  const prevTotal = prevPaid.reduce((s, i) => s + Number(i.total), 0)
  const changePercent =
    prevTotal === 0
      ? currTotal > 0 ? null : 0
      : Math.round(((currTotal - prevTotal) / prevTotal) * 1000) / 10

  const clientMap  = new Map<string, { id: string; name: string; count: number; total: number }>()
  const projRevMap = new Map<string, { id: string; name: string; count: number; total: number }>()

  for (const inv of currPaid) {
    if (inv.client) {
      const e = clientMap.get(inv.client.id) ?? { id: inv.client.id, name: inv.client.name, count: 0, total: 0 }
      e.count++; e.total += Number(inv.total)
      clientMap.set(inv.client.id, e)
    }
    if (inv.project) {
      const e = projRevMap.get(inv.project.id) ?? { id: inv.project.id, name: inv.project.name, count: 0, total: 0 }
      e.count++; e.total += Number(inv.total)
      projRevMap.set(inv.project.id, e)
    }
  }

  const byClient  = [...clientMap.values()].sort((a, b) => b.total - a.total)
    .map(c => ({ ...c, total: Math.round(c.total * 100) / 100 }))
  const byProject = [...projRevMap.values()].sort((a, b) => b.total - a.total)
    .map(p => ({ ...p, total: Math.round(p.total * 100) / 100 }))

  // ── Time ─────────────────────────────────────────────────────────────────────
  const projHrsMap = new Map<string, { id: string; name: string; hours: number }>()
  const dayHrsMap  = new Map<string, number>()

  // Pre-fill every calendar day in the range
  const dayMs  = 24 * 60 * 60 * 1000
  const days   = Math.ceil(duration / dayMs) + 1
  for (let i = 0; i < days; i++) {
    dayHrsMap.set(isoDate(new Date(from.getTime() + i * dayMs)), 0)
  }

  let totalHours = 0
  const workedDaySet = new Set<string>()

  for (const entry of timeEntries) {
    if (!entry.endTime) continue
    const h   = (entry.endTime.getTime() - entry.startTime.getTime()) / 3_600_000
    totalHours += h

    // By project
    const p = entry.project
    const pe = projHrsMap.get(p.id) ?? { id: p.id, name: p.name, hours: 0 }
    pe.hours += h
    projHrsMap.set(p.id, pe)

    // By day
    const dk = isoDate(new Date(entry.startTime))
    dayHrsMap.set(dk, (dayHrsMap.get(dk) ?? 0) + h)
    workedDaySet.add(dk)
  }

  const workedDays = workedDaySet.size
  const avgPerDay  = workedDays > 0 ? Math.round((totalHours / workedDays) * 100) / 100 : 0

  const timeByProject = [...projHrsMap.values()]
    .sort((a, b) => b.hours - a.hours)
    .map(p => ({ ...p, hours: Math.round(p.hours * 100) / 100 }))

  // Aggregate byDay based on range length
  let byDay: { date: string; hours: number }[]
  let chartGranularity: "day" | "week" | "month"

  const rawDays = [...dayHrsMap.entries()].sort(([a], [b]) => a.localeCompare(b))

  if (days > 90) {
    chartGranularity = "month"
    const mMap = new Map<string, number>()
    for (const [dk, h] of rawDays) {
      const d   = new Date(dk)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      mMap.set(key, (mMap.get(key) ?? 0) + h)
    }
    byDay = [...mMap.entries()].map(([k, h]) => ({
      date:  new Date(k + "-01").toLocaleDateString("en-GB", { month: "short", year: "2-digit" }),
      hours: Math.round(h * 100) / 100,
    }))
  } else if (days > 30) {
    chartGranularity = "week"
    const wMap = new Map<string, number>()
    for (const [dk, h] of rawDays) {
      const key = isoDate(weekMonday(new Date(dk)))
      wMap.set(key, (wMap.get(key) ?? 0) + h)
    }
    byDay = [...wMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, h]) => ({
      date:  fmtShort(new Date(k)),
      hours: Math.round(h * 100) / 100,
    }))
  } else {
    chartGranularity = "day"
    byDay = rawDays.map(([dk, h]) => ({
      date:  new Date(dk).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      hours: Math.round(h * 100) / 100,
    }))
  }

  // ── Invoices ──────────────────────────────────────────────────────────────────
  const totalInvoiced = allInvoices.reduce((s, i) => s + Number(i.total), 0)
  const totalPaid     = allInvoices
    .filter(i => i.status === "PAID")
    .reduce((s, i) => s + Number(i.total), 0)
  const outstanding   = allInvoices
    .filter(i => i.status === "SENT" || i.status === "OVERDUE")
    .reduce((s, i) => s + Number(i.total), 0)

  const paidInvs = allInvoices.filter(i => i.status === "PAID")
  const avgPaymentDays =
    paidInvs.length > 0
      ? Math.round(
          paidInvs.reduce((s, i) => {
            const d = (i.updatedAt.getTime() - i.issueDate.getTime()) / (24 * 60 * 60 * 1000)
            return s + Math.max(0, d)
          }, 0) / paidInvs.length
        )
      : null

  const statusMap = new Map<string, { status: string; count: number; amount: number }>()
  for (const inv of allInvoices) {
    const e = statusMap.get(inv.status) ?? { status: inv.status, count: 0, amount: 0 }
    e.count++; e.amount += Number(inv.total)
    statusMap.set(inv.status, e)
  }
  const STATUS_ORDER = ["DRAFT", "SENT", "PAID", "OVERDUE"]
  const byStatus = [...statusMap.values()]
    .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))
    .map(s => ({ ...s, amount: Math.round(s.amount * 100) / 100 }))

  return {
    from:     from.toISOString(),
    to:       to.toISOString(),
    currency,
    revenue:  { total: Math.round(currTotal * 100) / 100, prevTotal: Math.round(prevTotal * 100) / 100, prevLabel, changePercent, byClient, byProject },
    time:     { totalHours: Math.round(totalHours * 100) / 100, avgPerDay, workedDays, byProject: timeByProject, byDay, chartGranularity },
    invoices: { totalInvoiced: Math.round(totalInvoiced * 100) / 100, totalPaid: Math.round(totalPaid * 100) / 100, outstanding: Math.round(outstanding * 100) / 100, avgPaymentDays, byStatus },
  }
}
