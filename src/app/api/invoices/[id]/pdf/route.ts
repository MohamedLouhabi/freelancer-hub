import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"

function fmt(date: Date | null): string {
  if (!date) return "—"
  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function fmtNum(n: number | string | null | undefined): string {
  return Number(n ?? 0).toLocaleString("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 })
  }

  const { id } = await params

  const invoice = await prisma.invoice.findFirst({
    where: { id, userId: session.user.id },
    include: {
      items: { orderBy: { id: "asc" } },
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
          currency: true,
          logo: true,
          paymentTerms: true,
          bankDetails: true,
          invoiceFooter: true,
        },
      },
    },
  })

  if (!invoice) {
    return new NextResponse("Not found", { status: 404 })
  }

  const currency = invoice.user.currency ?? "MAD"

  // ── PDF setup ──────────────────────────────────────────────────────────────
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
  const pageW = 210
  const pageH = 297
  const mg = 20          // margin
  const contentW = pageW - mg * 2

  // Colour palette
  const cDark:    [number,number,number] = [17,  24,  39]
  const cMuted:   [number,number,number] = [107, 114, 128]
  const cText:    [number,number,number] = [55,  65,  81]
  const cLight:   [number,number,number] = [249, 250, 251]
  const cBorder:  [number,number,number] = [229, 231, 235]
  const cWhite:   [number,number,number] = [255, 255, 255]
  const cAccent:  [number,number,number] = [15,  118, 110]

  // ── HEADER BAND ───────────────────────────────────────────────────────────
  doc.setFillColor(...cDark)
  doc.rect(0, 0, pageW, 42, "F")

  // Accent stripe at bottom of header
  doc.setFillColor(...cAccent)
  doc.rect(0, 39, pageW, 3, "F")

  // Logo (top-left in header, if set)
  const companyName = invoice.user.company || invoice.user.name || "Your Company"
  let logoEndX = mg
  if (invoice.user.logo) {
    try {
      const logoH = 20
      const logoW = 36
      doc.addImage(invoice.user.logo, mg, 8, logoW, logoH)
      logoEndX = mg + logoW + 4
    } catch {
      // ignore logo errors — fall back to text
    }
  }

  doc.setFont("helvetica", "bold")
  doc.setFontSize(15)
  doc.setTextColor(...cWhite)
  doc.text(companyName, logoEndX, 16)

  // Sub-label under company
  if (invoice.project) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(180, 185, 200)
    doc.text(invoice.project.name, logoEndX, 23)
  }

  // "INVOICE" title (right)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(26)
  doc.setTextColor(...cWhite)
  doc.text("INVOICE", pageW - mg, 22, { align: "right" })

  // Invoice number under title
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.setTextColor(180, 185, 200)
  doc.text(invoice.number, pageW - mg, 30, { align: "right" })

  // ── FROM / INVOICE DETAILS ─────────────────────────────────────────────────
  let y = 54

  // Left column – From
  doc.setFont("helvetica", "bold")
  doc.setFontSize(7.5)
  doc.setTextColor(...cMuted)
  doc.text("FROM", mg, y)

  y += 5.5
  doc.setFont("helvetica", "bold")
  doc.setFontSize(10.5)
  doc.setTextColor(...cDark)
  doc.text(companyName, mg, y)

  y += 5
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8.5)
  doc.setTextColor(...cText)

  const fromLines: string[] = []
  if (invoice.user.address) {
    invoice.user.address.split("\n").forEach((l) => fromLines.push(l.trim()))
  }
  if (invoice.user.email) fromLines.push(invoice.user.email)
  if (invoice.user.phone) fromLines.push(invoice.user.phone)
  fromLines.forEach((line) => {
    doc.text(line, mg, y)
    y += 4.5
  })

  // Right column – Invoice meta
  let ry = 54
  const rightX = pageW - mg

  const metaRows: Array<[string, string, boolean]> = [
    ["Invoice #", invoice.number,              true],
    ["Issued",    fmt(invoice.issueDate),       false],
    ...(invoice.dueDate ? [["Due", fmt(invoice.dueDate), false] as [string,string,boolean]] : []),
    ["Status",    invoice.status,               false],
  ]

  for (const [label, value, bold] of metaRows) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7.5)
    doc.setTextColor(...cMuted)
    doc.text(label, rightX - 58, ry)

    doc.setFont("helvetica", bold ? "bold" : "normal")
    doc.setFontSize(bold ? 10 : 8.5)
    doc.setTextColor(...cDark)
    doc.text(value, rightX, ry, { align: "right" })
    ry += 5.5
  }

  // ── SEPARATOR ──────────────────────────────────────────────────────────────
  y = Math.max(y, ry) + 6
  doc.setDrawColor(...cBorder)
  doc.setLineWidth(0.25)
  doc.line(mg, y, pageW - mg, y)
  y += 8

  // ── BILL TO ────────────────────────────────────────────────────────────────
  const billLines: string[] = []
  if (invoice.client) {
    if (invoice.client.company) billLines.push(invoice.client.company)
    if (invoice.client.email)   billLines.push(invoice.client.email)
    if (invoice.client.address) {
      invoice.client.address.split("\n").slice(0, 3).forEach((l) => billLines.push(l.trim()))
    }
  }
  const boxH = 10 + 6 + billLines.length * 4.5 + 4
  doc.setFillColor(...cLight)
  doc.roundedRect(mg, y, contentW * 0.5 - 4, boxH, 2, 2, "F")

  doc.setFont("helvetica", "bold")
  doc.setFontSize(7.5)
  doc.setTextColor(...cMuted)
  doc.text("BILL TO", mg + 5, y + 6)

  let by = y + 12
  if (invoice.client) {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(10)
    doc.setTextColor(...cDark)
    doc.text(invoice.client.name, mg + 5, by)
    by += 5.5
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(...cText)
    billLines.forEach((line) => {
      doc.text(line, mg + 5, by)
      by += 4.5
    })
  } else {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(...cMuted)
    doc.text("No client assigned", mg + 5, by)
  }

  y += boxH + 10

  // ── ITEMS TABLE ────────────────────────────────────────────────────────────
  const tableData = invoice.items.map((item, idx) => [
    String(idx + 1),
    item.description,
    fmtNum(Number(item.quantity)),
    `${fmtNum(Number(item.rate))} ${currency}`,
    `${fmtNum(Number(item.amount))} ${currency}`,
  ])

  autoTable(doc, {
    startY: y,
    head: [["#", "Description", "Qty", `Rate`, `Amount`]],
    body: tableData,
    margin: { left: mg, right: mg },
    theme: "plain",
    headStyles: {
      fillColor: cDark,
      textColor: cWhite,
      fontStyle: "bold",
      fontSize: 8.5,
      cellPadding: { top: 4, bottom: 4, left: 4, right: 4 },
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: cText,
      cellPadding: { top: 3.5, bottom: 3.5, left: 4, right: 4 },
    },
    alternateRowStyles: {
      fillColor: cLight,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center", textColor: cMuted },
      1: { cellWidth: "auto" },
      2: { halign: "right", cellWidth: 18, textColor: cMuted },
      3: { halign: "right", cellWidth: 36 },
      4: { halign: "right", cellWidth: 36, fontStyle: "bold" },
    },
    tableLineColor: cBorder,
    tableLineWidth: 0.25,
  })

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6

  // ── TOTALS ─────────────────────────────────────────────────────────────────
  // Subtle total box background
  const totalsBoxW = 80
  const totalsBoxX = pageW - mg - totalsBoxW
  const totalsRows: Array<{ label: string; value: string; bold?: boolean; large?: boolean }> = [
    { label: "Subtotal",
      value: `${fmtNum(Number(invoice.subtotal))} ${currency}` },
    { label: `Tax (${Number(invoice.taxRate)}%)`,
      value: `${fmtNum(Number(invoice.taxAmount))} ${currency}` },
  ]
  const totalsBoxH = totalsRows.length * 7 + 2 + 10 // rows + separator + total row
  doc.setFillColor(...cLight)
  doc.roundedRect(totalsBoxX - 4, y, totalsBoxW + 4, totalsBoxH, 2, 2, "F")

  y += 5
  for (const row of totalsRows) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(...cMuted)
    doc.text(row.label, totalsBoxX, y)
    doc.setFont("helvetica", "normal")
    doc.setTextColor(...cDark)
    doc.text(row.value, pageW - mg, y, { align: "right" })
    y += 6
  }

  // Line above total
  doc.setDrawColor(...cBorder)
  doc.setLineWidth(0.3)
  doc.line(totalsBoxX, y, pageW - mg, y)
  y += 5

  // Total row
  doc.setFont("helvetica", "bold")
  doc.setFontSize(11)
  doc.setTextColor(...cDark)
  doc.text("TOTAL", totalsBoxX, y)
  doc.text(
    `${fmtNum(Number(invoice.total))} ${currency}`,
    pageW - mg,
    y,
    { align: "right" }
  )
  y += 10

  // ── NOTES ──────────────────────────────────────────────────────────────────
  if (invoice.notes) {
    doc.setDrawColor(...cBorder)
    doc.setLineWidth(0.25)
    doc.line(mg, y, pageW - mg, y)
    y += 7

    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.5)
    doc.setTextColor(...cMuted)
    doc.text("NOTES", mg, y)
    y += 5

    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(...cText)
    const noteLines = doc.splitTextToSize(invoice.notes, contentW)
    doc.text(noteLines, mg, y)
    y += noteLines.length * 4.5
  }

  // ── PAYMENT TERMS ──────────────────────────────────────────────────────────
  if (invoice.user.paymentTerms) {
    doc.setDrawColor(...cBorder)
    doc.setLineWidth(0.25)
    doc.line(mg, y, pageW - mg, y)
    y += 7

    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.5)
    doc.setTextColor(...cMuted)
    doc.text("PAYMENT TERMS", mg, y)
    y += 5

    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(...cText)
    const termLines = doc.splitTextToSize(invoice.user.paymentTerms, contentW)
    doc.text(termLines, mg, y)
    y += termLines.length * 4.5
  }

  // ── BANK DETAILS ───────────────────────────────────────────────────────────
  if (invoice.user.bankDetails) {
    doc.setDrawColor(...cBorder)
    doc.setLineWidth(0.25)
    doc.line(mg, y, pageW - mg, y)
    y += 7

    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.5)
    doc.setTextColor(...cMuted)
    doc.text("BANK / PAYMENT DETAILS", mg, y)
    y += 5

    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    doc.setTextColor(...cText)
    const bankLines = doc.splitTextToSize(invoice.user.bankDetails, contentW)
    doc.text(bankLines, mg, y)
    y += bankLines.length * 4.5
  }

  // ── FOOTER ─────────────────────────────────────────────────────────────────
  doc.setFillColor(...cDark)
  doc.rect(0, pageH - 12, pageW, 12, "F")
  doc.setFont("helvetica", "normal")
  doc.setFontSize(7.5)
  doc.setTextColor(150, 155, 165)

  const footerLeft = invoice.user.invoiceFooter
    ? invoice.user.invoiceFooter
    : `Generated on ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}`

  doc.text(footerLeft, mg, pageH - 4.5)
  doc.text(invoice.number, pageW - mg, pageH - 4.5, { align: "right" })

  // ── Return binary ──────────────────────────────────────────────────────────
  const pdfBytes = Buffer.from(doc.output("arraybuffer"))

  return new NextResponse(pdfBytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoice.number}.pdf"`,
      "Cache-Control": "no-store",
    },
  })
}
