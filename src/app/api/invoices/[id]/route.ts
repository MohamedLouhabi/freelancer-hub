import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const updateSchema = z.object({
  status: z.enum(["DRAFT", "SENT", "PAID", "OVERDUE"]).optional(),
  notes: z.string().optional().nullable(),
  issueDate: z.string().optional(),
  dueDate: z.string().optional().nullable(),
})

async function owned(id: string, userId: string) {
  return prisma.invoice.findFirst({ where: { id, userId } })
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const invoice = await prisma.invoice.findFirst({
    where: { id, userId: session.user.id },
    include: {
      items: true,
      client: true,
      project: { select: { id: true, name: true } },
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          company: true,
          address: true,
          phone: true,
        },
      },
    },
  })

  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 })
  return NextResponse.json(invoice)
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
  const result = updateSchema.safeParse(body)
  if (!result.success)
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )

  const { issueDate, dueDate, ...rest } = result.data
  const updated = await prisma.invoice.update({
    where: { id },
    data: {
      ...rest,
      ...(issueDate ? { issueDate: new Date(issueDate) } : {}),
      ...(dueDate !== undefined ? { dueDate: dueDate ? new Date(dueDate) : null } : {}),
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

  await prisma.invoice.delete({ where: { id } })
  return new NextResponse(null, { status: 204 })
}
