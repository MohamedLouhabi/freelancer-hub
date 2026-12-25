import type { Metadata } from "next"
export const metadata: Metadata = { title: "Reports" }

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { getDateRange, computeReportData } from "@/lib/reports"
import { ReportsShell } from "./_components/reports-shell"

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    preset?: string
    from?:   string
    to?:     string
    tab?:    string
  }>
}) {
  const session = await getServerSession(authOptions)
  const userId  = session!.user.id

  const { preset = "this_month", from, to, tab = "revenue" } = await searchParams

  const range = getDateRange(preset, from, to)
  const data  = await computeReportData(userId, range.from, range.to)

  return (
    <ReportsShell
      data={data}
      preset={preset}
      customFrom={from}
      customTo={to}
      periodLabel={range.label}
      initialTab={tab}
    />
  )
}
