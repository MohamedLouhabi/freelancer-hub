import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const postSchema = z.object({
  projectId: z.string().min(1, "Project is required"),
  description: z.string().optional().nullable(),
  startTime: z.string().min(1, "Start time is required"),
  endTime: z.string().optional().nullable(),
  duration: z.number().int().min(0).optional().nullable(),
})

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const projectId = searchParams.get("projectId")
  const startDate = searchParams.get("startDate")
  const endDate = searchParams.get("endDate")

  const entries = await prisma.timeEntry.findMany({
    where: {
      project: { userId: session.user.id },
      ...(projectId ? { projectId } : {}),
      ...(startDate || endDate
        ? {
            startTime: {
              ...(startDate ? { gte: new Date(startDate) } : {}),
              ...(endDate ? { lte: new Date(endDate) } : {}),
            },
          }
        : {}),
    },
    include: {
      project: { select: { id: true, name: true } },
    },
    orderBy: { startTime: "desc" },
  })

  return NextResponse.json(entries)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await req.json()
  const result = postSchema.safeParse(body)
  if (!result.success)
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )

  const { projectId, startTime, endTime, duration, description } = result.data

  // Verify project belongs to user
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: session.user.id },
  })
  if (!project)
    return NextResponse.json({ error: "Project not found" }, { status: 404 })

  // Compute duration from start/end if not provided
  let computedDuration = duration
  if (computedDuration == null && endTime) {
    computedDuration = Math.max(
      1,
      Math.round(
        (new Date(endTime).getTime() - new Date(startTime).getTime()) / 60000
      )
    )
  }

  const entry = await prisma.timeEntry.create({
    data: {
      projectId,
      description: description ?? undefined,
      startTime: new Date(startTime),
      endTime: endTime ? new Date(endTime) : undefined,
      duration: computedDuration ?? undefined,
    },
    include: {
      project: { select: { id: true, name: true } },
    },
  })

  return NextResponse.json(entry, { status: 201 })
}
