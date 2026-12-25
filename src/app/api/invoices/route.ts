import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const itemSchema = z.object({
  description: z.string().min(1, "Description is required"),
  quantity: z.number(),
  rate: z.number(),
  amount: z.number(),
})

const invoiceSchema = z.object({
  number: z.string().min(1, "Invoice number is required"),
  clientId: z.string().min(1, "Client is required"),
  projectId: z.string().optional().nullable(),
  issueDate: z.string().min(1, "Issue date is required"),
  dueDate: z.string().optional().nullable(),
  subtotal: z.number(),
  taxRate: z.number(),
  taxAmount: z.number(),
  total: z.number(),
  notes: z.string().optional().nullable(),
  items: z.array(itemSchema).min(1, "At least one item is required"),
  timeEntryIds: z.array(z.string()).optional(),
})

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const status = searchParams.get("status")
  const clientId = searchParams.get("clientId")

  const where: Record<string, unknown> = { userId: session.user.id }
  if (status && ["DRAFT", "SENT", "PAID", "OVERDUE"].includes(status)) {
    where.status = status
  }
  if (clientId) {
    where.clientId = clientId
  }

  const invoices = await prisma.invoice.findMany({
    where,
    include: {
      client: { select: { id: true, name: true } },
      project: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json(invoices)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await req.json()
  const result = invoiceSchema.safeParse(body)
  if (!result.success)
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )

  const { clientId, projectId, issueDate, dueDate, items, notes, timeEntryIds, ...rest } = result.data

  // Validate clientId belongs to user
  const client = await prisma.client.findFirst({
    where: { id: clientId, userId: session.user.id },
  })
  if (!client)
    return NextResponse.json({ error: "Client not found" }, { status: 400 })

  // Validate projectId belongs to user
  if (projectId) {
    const project = await prisma.project.findFirst({
      where: { id: projectId, userId: session.user.id },
    })
    if (!project)
      return NextResponse.json({ error: "Project not found" }, { status: 400 })
  }

  try {
  const invoice = await prisma.$transaction(async (tx) => {
    const created = await tx.invoice.create({
      data: {
        ...rest,
        clientId,
        projectId: projectId || null,
        issueDate: new Date(issueDate),
        dueDate: dueDate ? new Date(dueDate) : null,
        notes: notes || null,
        userId: session.user.id,
        items: {
          create: items.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            rate: item.rate,
            amount: item.amount,
          })),
        },
      },
      include: {
        items: true,
        client: { select: { id: true, name: true } },
        project: { select: { id: true, name: true } },
      },
    })

    // Mark time entries as billed
    if (timeEntryIds && timeEntryIds.length > 0) {
      await tx.timeEntry.updateMany({
        where: { id: { in: timeEntryIds }, project: { userId: session.user.id } },
        data: { billed: true },
      })
    }

    return created
  })

  return NextResponse.json(invoice, { status: 201 })
  } catch (e) {
    if ((e as { code?: string })?.code === "P2002") {
      return NextResponse.json(
        { error: { number: ["This invoice number is already in use."] } },
        { status: 409 }
      )
    }
    return NextResponse.json(
      { error: { _server: ["Failed to create invoice."] } },
      { status: 500 }
    )
  }
}
