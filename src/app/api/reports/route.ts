import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { getDateRange, computeReportData } from "@/lib/reports"

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const preset = searchParams.get("preset") ?? "this_month"
  const from   = searchParams.get("from")   ?? undefined
  const to     = searchParams.get("to")     ?? undefined

  const range = getDateRange(preset, from, to)
  const data  = await computeReportData(session.user.id, range.from, range.to)

  return NextResponse.json({ ...data, label: range.label })
}
