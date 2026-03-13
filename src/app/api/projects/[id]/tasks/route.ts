import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const postSchema = z.object({
  title: z.string().min(1, "Title is required"),
  order: z.number().int().min(0).default(0),
})

async function ownedProject(projectId: string, userId: string) {
  return prisma.project.findFirst({ where: { id: projectId, userId } })
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id: projectId } = await params
  if (!(await ownedProject(projectId, session.user.id)))
    return NextResponse.json({ error: "Not found" }, { status: 404 })

  const tasks = await prisma.task.findMany({
    where: { projectId },
    orderBy: { order: "asc" },
  })

  return NextResponse.json(tasks)
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id: projectId } = await params
  if (!(await ownedProject(projectId, session.user.id)))
    return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json()
  const result = postSchema.safeParse(body)
  if (!result.success)
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )

  const task = await prisma.task.create({
    data: { ...result.data, projectId },
  })

  return NextResponse.json(task, { status: 201 })
}
