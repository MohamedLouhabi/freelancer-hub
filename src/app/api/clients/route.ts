import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const clientSchema = z.object({
  name: z.string().min(1, "Name is required"),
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

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const clients = await prisma.client.findMany({
    where: { userId: session.user.id },
    include: { _count: { select: { projects: true, invoices: true } } },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json(clients)
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await req.json()
  const result = clientSchema.safeParse(normalize(body))
  if (!result.success)
    return NextResponse.json(
      { error: result.error.flatten().fieldErrors },
      { status: 400 }
    )

  const client = await prisma.client.create({
    data: { ...result.data, userId: session.user.id },
  })

  return NextResponse.json(client, { status: 201 })
}
