import type { Metadata } from "next"
export const metadata: Metadata = { title: "Clients" }

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import Link from "next/link"
import { UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ClientsTable } from "./_components/clients-table"

export type ClientWithCount = {
  id: string
  name: string
  email: string | null
  phone: string | null
  company: string | null
  address: string | null
  notes: string | null
  userId: string
  createdAt: Date
  updatedAt: Date
  _count: { projects: number; invoices: number }
}

export default async function ClientsPage() {
  const session = await getServerSession(authOptions)

  const clients = (await prisma.client.findMany({
    where: { userId: session!.user.id },
    include: { _count: { select: { projects: true, invoices: true } } },
    orderBy: { createdAt: "desc" },
  })) as ClientWithCount[]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Clients</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {clients.length} {clients.length === 1 ? "client" : "clients"}
          </p>
        </div>
        <Button size="sm" render={<Link href="/clients/new" />} className="gap-1.5">
          <UserPlus className="size-4" />
          New client
        </Button>
      </div>

      <ClientsTable clients={clients} />
    </div>
  )
}
