import { prisma } from "@/lib/prisma"

/**
 * Marks any SENT invoices with a past due date as OVERDUE.
 * Safe to call on every server-side page render — it's a no-op if nothing needs updating.
 * Returns the number of invoices updated.
 */
export async function markOverdueInvoices(userId?: string): Promise<number> {
  const result = await prisma.invoice.updateMany({
    where: {
      status: "SENT",
      dueDate: { lt: new Date() },
      ...(userId ? { userId } : {}),
    },
    data: { status: "OVERDUE" },
  })
  return result.count
}
