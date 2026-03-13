import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const clientSchema = z.object({
  name: z.string().min(1, "Name is required").optional(),
  company: z.string().optional(),
  email: z
    .string()
    .optional()
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid email"),
  phone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
})

function normalize(body: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(body).map(([k, v]) => [k, v === "" ? undefined : v])
  )
}

async function owned(id: string, userId: string) {
  return prisma.client.findFirst({ where: { id, userId } })
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const client = await prisma.client.findFirst({
    where: { id, userId: session.user.id },
    include: {
      projects: {
        select: { id: true, name: true, status: true, deadline: true, billingType: true },
        orderBy: { createdAt: "desc" },
      },
      invoices: {
        select: { id: true, number: true, status: true, total: true, issueDate: true, dueDate: true },
        orderBy: { createdAt: "desc" },
      },
    },
  })

  if (!client) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json(client)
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
  const result = clientSchema.safeParse(normalize(body))
  if (!result.success)
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )

  const updated = await prisma.client.update({ where: { id }, data: result.data })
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

  await prisma.client.delete({ where: { id } })
  return new NextResponse(null, { status: 204 })
}
