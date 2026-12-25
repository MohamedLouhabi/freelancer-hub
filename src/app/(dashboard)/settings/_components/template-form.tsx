"use client"

import { useState } from "react"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

type UserSettings = {
  taxRate:       number | string | null
  invoicePrefix: string | null
  paymentTerms:  string | null
  bankDetails:   string | null
  invoiceFooter: string | null
}

export function TemplateForm({ user }: { user: UserSettings }) {
  const [taxRate,       setTaxRate]       = useState(String(Number(user.taxRate ?? 0)))
  const [invoicePrefix, setInvoicePrefix] = useState(user.invoicePrefix ?? "INV")
  const [paymentTerms,  setPaymentTerms]  = useState(user.paymentTerms  ?? "")
  const [bankDetails,   setBankDetails]   = useState(user.bankDetails   ?? "")
  const [invoiceFooter, setInvoiceFooter] = useState(user.invoiceFooter ?? "")
  const [saving,        setSaving]        = useState(false)
  const [message,       setMessage]       = useState<{ type: "ok" | "err"; text: string } | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    setSaving(true)
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taxRate:       parseFloat(taxRate) || 0,
          invoicePrefix,
          paymentTerms,
          bankDetails,
          invoiceFooter,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to save")
      }
      setMessage({ type: "ok", text: "Template settings saved." })
    } catch (err) {
      setMessage({ type: "err", text: err instanceof Error ? err.message : "Failed to save" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 max-w-lg">
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="invoicePrefix">Invoice Number Prefix</Label>
          <Input
            id="invoicePrefix"
            value={invoicePrefix}
            onChange={(e) => setInvoicePrefix(e.target.value)}
            placeholder="INV"
            maxLength={10}
          />
          <p className="text-xs text-muted-foreground">e.g. INV → INV-0001</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="taxRate">Default Tax Rate (%)</Label>
          <Input
            id="taxRate"
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={taxRate}
            onChange={(e) => setTaxRate(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="paymentTerms">Payment Terms</Label>
        <Textarea
          id="paymentTerms"
          rows={3}
          value={paymentTerms}
          onChange={(e) => setPaymentTerms(e.target.value)}
          placeholder="e.g. Payment is due within 30 days of invoice date."
        />
        <p className="text-xs text-muted-foreground">Printed on PDF invoices.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="bankDetails">Bank / Payment Details</Label>
        <Textarea
          id="bankDetails"
          rows={4}
          value={bankDetails}
          onChange={(e) => setBankDetails(e.target.value)}
          placeholder={"Bank: Example Bank\nIBAN: MA00 0000 0000\nSwift: EXMPLMA"}
        />
        <p className="text-xs text-muted-foreground">Shown on PDF invoices below the totals.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invoiceFooter">Invoice Footer Note</Label>
        <Textarea
          id="invoiceFooter"
          rows={2}
          value={invoiceFooter}
          onChange={(e) => setInvoiceFooter(e.target.value)}
          placeholder="e.g. Thank you for your business!"
        />
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={saving} size="sm">
          {saving ? "Saving…" : "Save Template"}
        </Button>
        {message && (
          <p className={`text-sm ${message.type === "ok" ? "text-emerald-600" : "text-red-600"}`}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  )
}
