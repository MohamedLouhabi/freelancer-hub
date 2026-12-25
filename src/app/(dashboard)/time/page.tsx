import type { Metadata } from "next"
export const metadata: Metadata = { title: "Time Tracking" }

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { Suspense } from "react"
import { TimeTracker } from "./_components/time-tracker"

export default async function TimePage() {
  const session = await getServerSession(authOptions)

  const projects = await prisma.project.findMany({
    where: {
      userId: session!.user.id,
      status: { not: "CANCELLED" },
    },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  })

  return (
    <Suspense>
      <TimeTracker projects={projects} />
    </Suspense>
  )
}
