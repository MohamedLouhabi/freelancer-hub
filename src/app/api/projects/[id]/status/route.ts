import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const schema = z.object({
  status: z.enum(["DRAFT", "IN_PROGRESS", "REVIEW", "COMPLETED", "CANCELLED"]),
})

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  const body = await req.json()
  const result = schema.safeParse(body)
  if (!result.success)
    return NextResponse.json({ error: result.error.flatten().fieldErrors }, { status: 400 })

  const project = await prisma.project.findUnique({ where: { id } })
  if (!project || project.userId !== session.user.id)
    return NextResponse.json({ error: "Not found" }, { status: 404 })

  const updated = await prisma.project.update({
    where: { id },
    data: { status: result.data.status },
  })

  return NextResponse.json(updated)
}
