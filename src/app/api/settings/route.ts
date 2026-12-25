import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import bcrypt from "bcryptjs"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

const settingsSchema = z.object({
  // Profile
  name:         z.string().min(1).optional(),
  email:        z.string().email().optional(),
  currentPassword: z.string().optional(),
  newPassword:  z.string().min(6).optional(),

  // Company
  company:      z.string().optional(),
  address:      z.string().optional(),
  phone:        z.string().optional(),
  currency:     z.string().length(3).optional(),
  logo: z
    .string()
    .max(700_000, "Logo must be under 500 KB") // ~500 KB binary as base64
    .refine(
      (v) => v === "" || /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/.test(v),
      "Logo must be an image data URL"
    )
    .optional(),

  // Invoice template
  taxRate:      z.coerce.number().min(0).max(100).optional(),
  invoicePrefix: z.string().min(1).max(10).optional(),
  paymentTerms: z.string().optional(),
  bankDetails:  z.string().optional(),
  invoiceFooter: z.string().optional(),
})

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return new NextResponse("Unauthorized", { status: 401 })

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      company: true,
      address: true,
      phone: true,
      currency: true,
      logo: true,
      taxRate: true,
      invoicePrefix: true,
      paymentTerms: true,
      bankDetails: true,
      invoiceFooter: true,
    },
  })

  if (!user) return new NextResponse("Not found", { status: 404 })

  return NextResponse.json(user)
}

export async function PUT(req: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return new NextResponse("Unauthorized", { status: 401 })

  const body = await req.json()
  const parsed = settingsSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 })
  }

  const { currentPassword, newPassword, taxRate, ...rest } = parsed.data

  // Handle password change
  if (newPassword) {
    if (!currentPassword) {
      return NextResponse.json({ error: "Current password required" }, { status: 400 })
    }
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { password: true } })
    if (!user) return new NextResponse("Not found", { status: 404 })
    const valid = await bcrypt.compare(currentPassword, user.password)
    if (!valid) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 })
    }
    const hashed = await bcrypt.hash(newPassword, 12)
    await prisma.user.update({ where: { id: session.user.id }, data: { password: hashed } })
  }

  // Build update data (omit password fields)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updateData: Record<string, any> = { ...rest }
  if (taxRate !== undefined) updateData.taxRate = taxRate

  // Remove undefined values
  Object.keys(updateData).forEach((k) => {
    if (updateData[k] === undefined) delete updateData[k]
  })

  const updated = await prisma.user.update({
    where: { id: session.user.id },
    data: updateData,
    select: {
      id: true,
      name: true,
      email: true,
      company: true,
      address: true,
      phone: true,
      currency: true,
      logo: true,
      taxRate: true,
      invoicePrefix: true,
      paymentTerms: true,
      bankDetails: true,
      invoiceFooter: true,
    },
  })

  return NextResponse.json(updated)
}
