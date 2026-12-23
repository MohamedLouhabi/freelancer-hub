/**
 * Client-side invoice PDF generator.
 * Uses dynamic imports so jsPDF is only ever loaded in the browser.
 */

function fmtDate(date: Date | string | null): string {
  if (!date) return "—"
  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function fmtMoney(n: number): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function fmtQty(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2)
}

function fmtTaxRate(n: number): string {
  return parseFloat(n.toFixed(2)).toString()
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildPdf(invoice: any, currency: string, jsPDF: any, autoTable: any) {
  const doc = new jsPDF({ unit: "mm", format: "a4" })

  const ML = 20
  const MR = 190

  type RGB = [number, number, number]
  const C: Record<string, RGB> = {
    black:   [17, 24, 39],
    gray700: [55, 65, 81],
    gray500: [107, 114, 128],
    gray400: [156, 163, 175],
    gray300: [209, 213, 219],
    gray200: [229, 231, 235],
    gray50:  [249, 250, 251],
  }

  const STATUS_COLORS: Record<string, { bg: RGB; text: RGB }> = {
    DRAFT:   { bg: [243, 244, 246], text: [107, 114, 128] },
    SENT:    { bg: [219, 234, 254], text: [29, 78, 216] },
    PAID:    { bg: [220, 252, 231], text: [21, 128, 61] },
    OVERDUE: { bg: [254, 226, 226], text: [185, 28, 28] },
  }

  const tc = (c: RGB) => doc.setTextColor(c[0], c[1], c[2])
  const dc = (c: RGB) => doc.setDrawColor(c[0], c[1], c[2])
  const fc = (c: RGB) => doc.setFillColor(c[0], c[1], c[2])

  // ── FROM (top-left) ───────────────────────────────────────────────────────
  let y = 22

  doc.setFont("helvetica", "bold")
  doc.setFontSize(13)
  tc(C.black)
  doc.text(invoice.user.company ?? invoice.user.name ?? "—", ML, y)
  y += 6

  doc.setFont("helvetica", "normal")
  doc.setFontSize(8.5)
  tc(C.gray500)

  if (invoice.user.address) {
    for (const line of invoice.user.address.split(/\r?\n/)) {
      if (line.trim()) { doc.text(line.trim(), ML, y); y += 4.5 }
    }
  }
  if (invoice.user.email) { doc.text(invoice.user.email, ML, y); y += 4.5 }
  if (invoice.user.phone) { doc.text(invoice.user.phone, ML, y); y += 4.5 }

  // ── INVOICE title + details (top-right) ───────────────────────────────────
  doc.setFont("helvetica", "bold")
  doc.setFontSize(30)
  tc(C.gray300)
  doc.text("INVOICE", MR, 26, { align: "right" })

  doc.setFontSize(11)
  tc(C.black)
  doc.text(invoice.number, MR, 36, { align: "right" })

  // Status badge
  const sc = STATUS_COLORS[invoice.status] ?? STATUS_COLORS.DRAFT
  const statusLabel = invoice.status.charAt(0) + invoice.status.slice(1).toLowerCase()
  doc.setFont("helvetica", "bold")
  doc.setFontSize(8)
  const badgeW = doc.getTextWidth(statusLabel) + 10
  const badgeH = 6
  const badgeX = MR - badgeW
  const badgeY = 39.5
  fc(sc.bg)
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.5, 1.5, "F")
  tc(sc.text)
  doc.text(statusLabel, badgeX + badgeW / 2, badgeY + 4.1, { align: "center" })

  // Dates
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8.5)
  tc(C.gray500)
  doc.text("Issued:", MR - 42, 51)
  tc(C.black)
  doc.text(fmtDate(invoice.issueDate), MR, 51, { align: "right" })

  if (invoice.dueDate) {
    tc(C.gray500)
    doc.text("Due:", MR - 42, 56.5)
    tc(C.black)
    doc.text(fmtDate(invoice.dueDate), MR, 56.5, { align: "right" })
  }

  // ── Separator ─────────────────────────────────────────────────────────────
  dc(C.gray200)
  doc.setLineWidth(0.3)
  doc.line(ML, 65, MR, 65)

  // ── BILL TO ───────────────────────────────────────────────────────────────
  y = 73
  doc.setFont("helvetica", "bold")
  doc.setFontSize(7)
  tc(C.gray400)
  doc.text("BILL TO", ML, y)
  y += 5

  if (invoice.client) {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(10)
    tc(C.black)
    doc.text(invoice.client.name, ML, y)
    y += 5

    doc.setFont("helvetica", "normal")
    doc.setFontSize(8.5)
    tc(C.gray500)

    if (invoice.client.company) { doc.text(invoice.client.company, ML, y); y += 4.5 }
    if (invoice.client.email)   { doc.text(invoice.client.email,   ML, y); y += 4.5 }
    if (invoice.client.address) {
      for (const line of invoice.client.address.split(/\r?\n/)) {
        if (line.trim()) { doc.text(line.trim(), ML, y); y += 4.5 }
      }
    }
  } else {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    tc(C.gray500)
    doc.text("No client assigned", ML, y)
    y += 5
  }

  // ── Items table ───────────────────────────────────────────────────────────
  const tableStartY = Math.max(y + 8, 103)

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: ML, right: 20 },
    head: [
      ["Description", "Quantity", `Rate (${currency})`, `Amount (${currency})`],
    ],
    body: invoice.items.map((item: { description: string; quantity: unknown; rate: unknown; amount: unknown }) => [
      item.description,
      fmtQty(Number(item.quantity)),
      fmtMoney(Number(item.rate)),
      fmtMoney(Number(item.amount)),
    ]),
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: { top: 4, right: 5, bottom: 4, left: 5 },
      textColor: C.gray700,
      lineColor: C.gray200,
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: C.gray50,
      textColor: C.black,
      fontStyle: "bold",
      fontSize: 8.5,
      lineColor: C.gray200,
      lineWidth: 0.25,
    },
    alternateRowStyles: { fillColor: [255, 255, 255] },
    columnStyles: {
      0: { cellWidth: "auto" },
      1: { halign: "right", cellWidth: 24 },
      2: { halign: "right", cellWidth: 38 },
      3: { halign: "right", cellWidth: 38 },
    },
    theme: "grid",
  })

  // ── Totals ────────────────────────────────────────────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const finalTableY = (doc as any).lastAutoTable.finalY
  let ty = finalTableY + 7

  const labelX = MR - 76

  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  tc(C.gray500)
  doc.text("Subtotal", labelX, ty)
  tc(C.black)
  doc.text(`${fmtMoney(Number(invoice.subtotal))} ${currency}`, MR, ty, { align: "right" })
  ty += 6

  tc(C.gray500)
  doc.text(`Tax (${fmtTaxRate(Number(invoice.taxRate))}%)`, labelX, ty)
  tc(C.black)
  doc.text(`${fmtMoney(Number(invoice.taxAmount))} ${currency}`, MR, ty, { align: "right" })
  ty += 4

  dc(C.gray200)
  doc.setLineWidth(0.3)
  doc.line(labelX, ty, MR, ty)
  ty += 6

  doc.setFont("helvetica", "bold")
  doc.setFontSize(10.5)
  tc(C.black)
  doc.text("Total", labelX, ty)
  doc.text(`${fmtMoney(Number(invoice.total))} ${currency}`, MR, ty, { align: "right" })
  ty += 12

  // ── Notes ─────────────────────────────────────────────────────────────────
  if (invoice.notes?.trim()) {
    dc(C.gray200)
    doc.setLineWidth(0.3)
    doc.line(ML, ty - 5, MR, ty - 5)

    doc.setFont("helvetica", "bold")
    doc.setFontSize(7)
    tc(C.gray400)
    doc.text("NOTES", ML, ty)
    ty += 5

    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    tc(C.gray500)
    const noteLines = doc.splitTextToSize(invoice.notes, MR - ML)
    doc.text(noteLines, ML, ty)
  }

  return doc
}

/**
 * Fetches invoice data and downloads it as a PDF.
 * Safe to call only from browser event handlers.
 */
export async function downloadInvoicePdf(invoiceId: string): Promise<void> {
  const [invoiceRes, { jsPDF }, { default: autoTable }] = await Promise.all([
    fetch(`/api/invoices/${invoiceId}`),
    import("jspdf"),
    import("jspdf-autotable"),
  ])

  if (!invoiceRes.ok) throw new Error("Failed to fetch invoice")
  const invoice = await invoiceRes.json()

  const currency = invoice.user?.currency ?? "MAD"
  const doc = buildPdf(invoice, currency, jsPDF, autoTable)
  doc.save(`${invoice.number}.pdf`)
}
