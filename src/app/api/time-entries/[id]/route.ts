import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const putSchema = z.object({
  projectId: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  startTime: z.string().optional(),
  endTime: z.string().optional().nullable(),
  duration: z.number().int().min(0).optional().nullable(),
})

async function resolveEntry(id: string, userId: string) {
  return prisma.timeEntry.findFirst({
    where: { id, project: { userId } },
  })
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const entry = await resolveEntry(id, session.user.id)
  if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json()
  const result = putSchema.safeParse(body)
  if (!result.success)
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )

  const { projectId, startTime, endTime, duration, description } = result.data

  // If changing project, verify new project belongs to user
  if (projectId && projectId !== entry.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: projectId, userId: session.user.id },
    })
    if (!project)
      return NextResponse.json({ error: "Project not found" }, { status: 404 })
  }

  const updated = await prisma.timeEntry.update({
    where: { id },
    data: {
      ...(projectId !== undefined ? { projectId } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(startTime !== undefined ? { startTime: new Date(startTime) } : {}),
      ...(endTime !== undefined
        ? { endTime: endTime ? new Date(endTime) : null }
        : {}),
      ...(duration !== undefined ? { duration } : {}),
    },
    include: {
      project: { select: { id: true, name: true } },
    },
  })

  return NextResponse.json(updated)
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const entry = await resolveEntry(id, session.user.id)
  if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 })

  await prisma.timeEntry.delete({ where: { id } })
  return new NextResponse(null, { status: 204 })
}
