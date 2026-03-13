import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const putSchema = z.object({
  title: z.string().min(1).optional(),
  completed: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
})

async function resolveTask(taskId: string, projectId: string, userId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
    select: { id: true },
  })
  if (!project) return null

  const task = await prisma.task.findFirst({
    where: { id: taskId, projectId },
  })
  return task
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; taskId: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id: projectId, taskId } = await params
  const task = await resolveTask(taskId, projectId, session.user.id)
  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json()
  const result = putSchema.safeParse(body)
  if (!result.success)
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )

  const updated = await prisma.task.update({
    where: { id: taskId },
    data: result.data,
  })

  return NextResponse.json(updated)
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; taskId: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id: projectId, taskId } = await params
  const task = await resolveTask(taskId, projectId, session.user.id)
  if (!task) return NextResponse.json({ error: "Not found" }, { status: 404 })

  await prisma.task.delete({ where: { id: taskId } })
  return new NextResponse(null, { status: 204 })
}
