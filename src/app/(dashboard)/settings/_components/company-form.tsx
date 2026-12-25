"use client"

import { useState, useRef } from "react"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

const CURRENCIES = [
  { code: "MAD", label: "MAD — Moroccan Dirham" },
  { code: "USD", label: "USD — US Dollar" },
  { code: "EUR", label: "EUR — Euro" },
  { code: "GBP", label: "GBP — British Pound" },
  { code: "CAD", label: "CAD — Canadian Dollar" },
  { code: "AED", label: "AED — UAE Dirham" },
  { code: "SAR", label: "SAR — Saudi Riyal" },
]

type UserSettings = {
  company:  string | null
  address:  string | null
  phone:    string | null
  currency: string
  logo:     string | null
}

export function CompanyForm({ user }: { user: UserSettings }) {
  const [company,  setCompany]  = useState(user.company  ?? "")
  const [address,  setAddress]  = useState(user.address  ?? "")
  const [phone,    setPhone]    = useState(user.phone    ?? "")
  const [currency, setCurrency] = useState(user.currency ?? "MAD")
  const [logo,     setLogo]     = useState(user.logo     ?? "")
  const [saving,   setSaving]   = useState(false)
  const [message,  setMessage]  = useState<{ type: "ok" | "err"; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 500 * 1024) {
      setMessage({ type: "err", text: "Logo must be under 500 KB." })
      return
    }
    const reader = new FileReader()
    reader.onload = () => setLogo(reader.result as string)
    reader.readAsDataURL(file)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    setSaving(true)
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company, address, phone, currency, logo }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to save")
      }
      setMessage({ type: "ok", text: "Company settings saved." })
    } catch (err) {
      setMessage({ type: "err", text: err instanceof Error ? err.message : "Failed to save" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 max-w-lg">
      {/* Logo */}
      <div className="flex flex-col gap-1.5">
        <Label>Company Logo</Label>
        <div className="flex items-center gap-4">
          {logo ? (
            <div className="h-14 w-24 overflow-hidden rounded border bg-muted flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo} alt="Logo" className="h-full w-full object-contain p-1" />
            </div>
          ) : (
            <div className="flex h-14 w-24 items-center justify-center rounded border bg-muted text-xs text-muted-foreground">
              No logo
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              Upload
            </Button>
            {logo && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs text-destructive hover:text-destructive"
                onClick={() => setLogo("")}
              >
                Remove
              </Button>
            )}
          </div>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
        <p className="text-xs text-muted-foreground">PNG or JPG, max 500 KB. Shown on PDF invoices.</p>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="company">Company Name</Label>
          <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="address">Address</Label>
          <Textarea
            id="address"
            rows={3}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, City, Country"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="currency">Default Currency</Label>
          <Select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>{c.label}</option>
            ))}
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={saving} size="sm">
          {saving ? "Saving…" : "Save Company"}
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
