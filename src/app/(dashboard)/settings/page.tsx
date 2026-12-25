import type { Metadata } from "next"
export const metadata: Metadata = { title: "Settings" }

import { getServerSession } from "next-auth"
import { redirect } from "next/navigation"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { SettingsClient } from "./_components/settings-client"

export default async function SettingsPage() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect("/login")

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      name:          true,
      email:         true,
      company:       true,
      address:       true,
      phone:         true,
      currency:      true,
      logo:          true,
      taxRate:       true,
      invoicePrefix: true,
      paymentTerms:  true,
      bankDetails:   true,
      invoiceFooter: true,
    },
  })

  if (!user) redirect("/login")

  return (
    <SettingsClient
      user={{
        ...user,
        taxRate: user.taxRate !== null ? Number(user.taxRate) : 0,
      }}
    />
  )
}
