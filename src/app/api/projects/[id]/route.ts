import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const projectSchema = z.object({
  name: z.string().min(1, "Name is required").optional(),
  description: z.string().optional(),
  clientId: z.string().optional().nullable(),
  status: z
    .enum(["DRAFT", "IN_PROGRESS", "REVIEW", "COMPLETED", "CANCELLED"])
    .optional(),
  billingType: z.enum(["HOURLY", "FIXED"]).optional(),
  hourlyRate: z.coerce.number().positive("Must be positive").optional().nullable(),
  fixedPrice: z.coerce.number().positive("Must be positive").optional().nullable(),
  budget: z.coerce.number().positive("Must be positive").optional().nullable(),
  deadline: z.string().optional().nullable(),
})

function normalize(body: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(body).map(([k, v]) => [k, v === "" ? undefined : v])
  )
}

async function owned(id: string, userId: string) {
  return prisma.project.findFirst({ where: { id, userId } })
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const project = await prisma.project.findFirst({
    where: { id, userId: session.user.id },
    include: {
      client: { select: { id: true, name: true } },
      tasks: { orderBy: { order: "asc" } },
      timeEntries: { orderBy: { startTime: "desc" } },
      invoices: {
        select: {
          id: true,
          number: true,
          status: true,
          total: true,
          issueDate: true,
          dueDate: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  })

  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json(project)
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  if (!(await owned(id, session.user.id)))
    return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json()
  const result = projectSchema.safeParse(normalize(body))
  if (!result.success)
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )

  const { deadline, ...data } = result.data

  // Verify the client belongs to the current user
  if (data.clientId) {
    const client = await prisma.client.findFirst({
      where: { id: data.clientId, userId: session.user.id },
    })
    if (!client)
      return NextResponse.json({ error: "Client not found" }, { status: 400 })
  }

  const updated = await prisma.project.update({
    where: { id },
    data: {
      ...data,
      ...(deadline !== undefined
        ? { deadline: deadline ? new Date(deadline) : null }
        : {}),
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
  if (!(await owned(id, session.user.id)))
    return NextResponse.json({ error: "Not found" }, { status: 404 })

  await prisma.project.delete({ where: { id } })
  return new NextResponse(null, { status: 204 })
}
