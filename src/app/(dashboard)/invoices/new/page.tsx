import { Suspense } from "react"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { InvoiceForm } from "./_components/invoice-form"

type PrefillItem = { description: string; quantity: string; rate: string }

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const session = await getServerSession(authOptions)
  const params = await searchParams

  // Compute next invoice number
  const year = new Date().getFullYear()
  const last = await prisma.invoice.findFirst({
    where: {
      userId: session!.user.id,
      number: { startsWith: `INV-${year}-` },
    },
    orderBy: { createdAt: "desc" },
    select: { number: true },
  })
  const seq = last ? parseInt(last.number.split("-")[2] ?? "0", 10) + 1 : 1
  const nextNumber = `INV-${year}-${String(seq).padStart(3, "0")}`

  // Compute default dates server-side (local timezone) so the SSR HTML and
  // client hydration always agree, even across a midnight boundary.
  const toDateString = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  const defaultIssueDate = toDateString(new Date())
  const defaultDueDate = toDateString(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000))

  // Fetch clients
  const clients = await prisma.client.findMany({
    where: { userId: session!.user.id },
    select: { id: true, name: true, company: true },
    orderBy: { name: "asc" },
  })

  // Generate invoice prefill from project
  let prefillClientId = params.clientId ?? ""
  let prefillProjectId = params.projectId ?? ""
  let prefillItems: PrefillItem[] | undefined
  let prefillTimeEntryIds: string[] | undefined

  if (params.generate === "true" && params.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: params.projectId, userId: session!.user.id },
      include: {
        timeEntries: {
          where: { billed: false, endTime: { not: null }, duration: { not: null } },
          orderBy: { startTime: "asc" },
        },
      },
    })

    if (project) {
      prefillClientId = project.clientId ?? ""
      prefillProjectId = project.id

      if (project.billingType === "HOURLY" && project.hourlyRate) {
        // Group unbilled entries by description
        const groups = new Map<string, number>()
        for (const entry of project.timeEntries) {
          const key = entry.description?.trim() || "Development work"
          groups.set(key, (groups.get(key) ?? 0) + (entry.duration ?? 0))
        }
        prefillItems = [...groups.entries()].map(([desc, minutes]) => ({
          description: desc,
          quantity: String(Math.round((minutes / 60) * 100) / 100),
          rate: String(project.hourlyRate),
        }))
        prefillTimeEntryIds = project.timeEntries.map((e) => e.id)
      } else if (project.billingType === "FIXED" && project.fixedPrice) {
        prefillItems = [
          {
            description: project.name,
            quantity: "1",
            rate: String(project.fixedPrice),
          },
        ]
        prefillTimeEntryIds = []
      }
    }
  }

  return (
    <Suspense>
      <InvoiceForm
        nextNumber={nextNumber}
        defaultIssueDate={defaultIssueDate}
        defaultDueDate={defaultDueDate}
        clients={clients}
        prefillClientId={prefillClientId}
        prefillProjectId={prefillProjectId}
        prefillItems={prefillItems}
        prefillTimeEntryIds={prefillTimeEntryIds}
      />
    </Suspense>
  )
}
