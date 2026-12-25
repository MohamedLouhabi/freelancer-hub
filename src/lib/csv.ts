/** Escapes a CSV cell value */
function escapeCell(v: string): string {
  if (v.includes(",") || v.includes('"') || v.includes("\n")) {
    return `"${v.replace(/"/g, '""')}"`
  }
  return v
}

/** Converts an array of objects to CSV and triggers browser download */
export function downloadCsv(
  rows:     Record<string, string | number>[],
  filename: string,
): void {
  if (!rows.length) return
  const cols  = Object.keys(rows[0])
  const lines = [
    cols.join(","),
    ...rows.map((row) => cols.map((c) => escapeCell(String(row[c] ?? ""))).join(",")),
  ]
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" })
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement("a")
  a.href     = url
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
