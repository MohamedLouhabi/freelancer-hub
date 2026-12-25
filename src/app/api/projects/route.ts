import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const projectSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  clientId: z.string().optional().nullable(),
  status: z
    .enum(["DRAFT", "IN_PROGRESS", "REVIEW", "COMPLETED", "CANCELLED"])
    .default("DRAFT"),
  billingType: z.enum(["HOURLY", "FIXED"]).default("FIXED"),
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

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const projects = await prisma.project.findMany({
    where: { userId: session.user.id },
    include: {
      client: { select: { id: true, name: true } },
      _count: { select: { tasks: true, timeEntries: true } },
    },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json(projects)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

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

  const project = await prisma.project.create({
    data: {
      ...data,
      deadline: deadline ? new Date(deadline) : undefined,
      userId: session.user.id,
    },
  })

  return NextResponse.json(project, { status: 201 })
}
