"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { useForm, useFieldArray, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowLeft, Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"

const itemSchema = z.object({
  description: z.string().min(1, "Required"),
  quantity: z.string().min(1, "Required"),
  rate: z.string().min(1, "Required"),
})

const schema = z.object({
  number: z.string().min(1),
  clientId: z.string().min(1, "Client is required"),
  projectId: z.string().optional(),
  issueDate: z.string().min(1, "Required"),
  dueDate: z.string().optional(),
  taxRate: z.string(),
  notes: z.string().optional(),
  items: z.array(itemSchema).min(1, "Add at least one item"),
})

type FormData = z.infer<typeof schema>

type ClientOption = { id: string; name: string; company: string | null }
type ProjectOption = { id: string; name: string }
type PrefillItem = { description: string; quantity: string; rate: string }

const selectCls =
  "w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"

const textareaCls =
  "w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"

export function InvoiceForm({
  nextNumber,
  defaultIssueDate,
  defaultDueDate,
  clients,
  prefillClientId,
  prefillProjectId,
  prefillItems,
  prefillTimeEntryIds,
}: {
  nextNumber: string
  defaultIssueDate: string
  defaultDueDate: string
  clients: ClientOption[]
  prefillClientId?: string
  prefillProjectId?: string
  prefillItems?: PrefillItem[]
  prefillTimeEntryIds?: string[]
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const defaultClientId = prefillClientId || searchParams.get("clientId") || ""
  const defaultProjectId = prefillProjectId || searchParams.get("projectId") || ""

  const [projects, setProjects] = useState<ProjectOption[]>([])
  const [serverError, setServerError] = useState("")

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      number: nextNumber,
      clientId: defaultClientId,
      projectId: defaultProjectId,
      issueDate: defaultIssueDate,
      dueDate: defaultDueDate,
      taxRate: "20",
      notes: "",
      items: prefillItems ?? [{ description: "", quantity: "1", rate: "" }],
    },
  })

  const { fields, append, remove } = useFieldArray({ control, name: "items" })

  const watchedClientId = watch("clientId")
  const watchedItems = useWatch({ control, name: "items" })
  const watchedTaxRate = useWatch({ control, name: "taxRate" })

  // Fetch projects when client changes
  useEffect(() => {
    if (!watchedClientId) {
      setProjects([])
      return
    }
    fetch(`/api/clients/${watchedClientId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.projects) setProjects(data.projects)
        else setProjects([])
      })
      .catch(() => setProjects([]))
  }, [watchedClientId])

  // Compute totals reactively
  const subtotal = (watchedItems ?? []).reduce((sum, item) => {
    const qty = parseFloat(item.quantity) || 0
    const rate = parseFloat(item.rate) || 0
    return sum + qty * rate
  }, 0)
  const taxRate = parseFloat(watchedTaxRate) || 0
  const taxAmount = (subtotal * taxRate) / 100
  const total = subtotal + taxAmount

  async function onSubmit(data: FormData) {
    setServerError("")

    const itemsPayload = data.items.map((item) => {
      const qty = parseFloat(item.quantity) || 0
      const rate = parseFloat(item.rate) || 0
      return {
        description: item.description,
        quantity: qty,
        rate: rate,
        amount: qty * rate,
      }
    })

    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          number: data.number,
          clientId: data.clientId,
          projectId: data.projectId || null,
          issueDate: data.issueDate,
          dueDate: data.dueDate || null,
          subtotal,
          taxRate: parseFloat(data.taxRate) || 0,
          taxAmount,
          total,
          notes: data.notes || null,
          items: itemsPayload,
          timeEntryIds: prefillTimeEntryIds ?? [],
        }),
      })

      if (!res.ok) {
        let message = "Failed to create invoice."
        try {
          const json = await res.json()
          const err = json.error
          const first =
            typeof err === "string" ? err : Object.values(err ?? {}).flat()[0]
          if (typeof first === "string") message = first
        } catch {
          // non-JSON error response — keep the generic message
        }
        setServerError(message)
        return
      }

      const invoice = await res.json()
      router.push(`/invoices/${invoice.id}`)
      router.refresh()
    } catch {
      setServerError("Could not reach the server. Please try again.")
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon-sm" render={<Link href="/invoices" />}>
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">New invoice</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Create a new invoice for a client.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Left column: details + notes */}
          <div className="flex flex-col gap-6 lg:col-span-1">
            {/* Invoice details */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Invoice details</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {/* Number */}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="number">Invoice number</Label>
                  <Input
                    id="number"
                    {...register("number")}
                    aria-invalid={!!errors.number}
                  />
                  {errors.number && (
                    <p className="text-xs text-destructive">{errors.number.message}</p>
                  )}
                </div>

                {/* Client */}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="clientId">Client *</Label>
                  <select
                    id="clientId"
                    className={selectCls}
                    {...register("clientId")}
                  >
                    <option value="">Select a client</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.company ? ` (${c.company})` : ""}
                      </option>
                    ))}
                  </select>
                  {errors.clientId && (
                    <p className="text-xs text-destructive">{errors.clientId.message}</p>
                  )}
                </div>

                {/* Project */}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="projectId">Project</Label>
                  <select
                    id="projectId"
                    className={selectCls}
                    {...register("projectId")}
                    disabled={!watchedClientId || projects.length === 0}
                  >
                    <option value="">No project</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Issue date + Due date */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="issueDate">Issue date *</Label>
                    <Input
                      id="issueDate"
                      type="date"
                      {...register("issueDate")}
                      aria-invalid={!!errors.issueDate}
                    />
                    {errors.issueDate && (
                      <p className="text-xs text-destructive">{errors.issueDate.message}</p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="dueDate">Due date</Label>
                    <Input
                      id="dueDate"
                      type="date"
                      {...register("dueDate")}
                    />
                  </div>
                </div>

                {/* Tax rate */}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="taxRate">Tax rate (%)</Label>
                  <Input
                    id="taxRate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    {...register("taxRate")}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Notes */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <textarea
                  id="notes"
                  placeholder="Payment terms, thank-you note, bank details…"
                  rows={4}
                  className={textareaCls}
                  {...register("notes")}
                />
              </CardContent>
            </Card>
          </div>

          {/* Right column: line items + totals */}
          <div className="flex flex-col gap-6 lg:col-span-2">
            {/* Line items */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Line items</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {/* Table header */}
                <div className="grid grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-1">
                  <div className="col-span-5">Description</div>
                  <div className="col-span-2 text-right">Qty</div>
                  <div className="col-span-2 text-right">Rate (MAD)</div>
                  <div className="col-span-2 text-right">Amount</div>
                  <div className="col-span-1" />
                </div>

                <Separator />

                {/* Item rows */}
                <div className="flex flex-col gap-2">
                  {fields.map((field, index) => {
                    const qty = parseFloat(watchedItems?.[index]?.quantity ?? "0") || 0
                    const rate = parseFloat(watchedItems?.[index]?.rate ?? "0") || 0
                    const amount = qty * rate

                    return (
                      <div key={field.id} className="grid grid-cols-12 gap-2 items-start">
                        <div className="col-span-5">
                          <Input
                            placeholder="Service or product description"
                            aria-invalid={!!errors.items?.[index]?.description}
                            {...register(`items.${index}.description`)}
                          />
                          {errors.items?.[index]?.description && (
                            <p className="mt-0.5 text-xs text-destructive">
                              {errors.items[index]?.description?.message}
                            </p>
                          )}
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="1"
                            className="text-right"
                            aria-invalid={!!errors.items?.[index]?.quantity}
                            {...register(`items.${index}.quantity`)}
                          />
                        </div>
                        <div className="col-span-2">
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            className="text-right"
                            aria-invalid={!!errors.items?.[index]?.rate}
                            {...register(`items.${index}.rate`)}
                          />
                        </div>
                        <div className="col-span-2 flex items-center justify-end h-9">
                          <span className="text-sm text-muted-foreground">
                            {amount.toLocaleString("fr-MA", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                        <div className="col-span-1 flex items-center justify-center h-9">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            disabled={fields.length <= 1}
                            onClick={() => remove(index)}
                            aria-label="Remove item"
                          >
                            <X className="size-4" />
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full gap-1.5 mt-1"
                  onClick={() => append({ description: "", quantity: "1", rate: "" })}
                >
                  <Plus className="size-4" />
                  Add item
                </Button>
              </CardContent>
            </Card>

            {/* Totals */}
            <Card>
              <CardContent className="pt-6">
                <div className="ml-auto max-w-xs flex flex-col gap-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>
                      {subtotal.toLocaleString("fr-MA", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      <span className="text-xs text-muted-foreground">MAD</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      Tax ({watchedTaxRate || 0}%)
                    </span>
                    <span>
                      {taxAmount.toLocaleString("fr-MA", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      <span className="text-xs text-muted-foreground">MAD</span>
                    </span>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between font-semibold">
                    <span>Total</span>
                    <span className="text-base">
                      {total.toLocaleString("fr-MA", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      <span className="text-sm text-muted-foreground">MAD</span>
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {serverError && (
              <p className="text-sm text-destructive">{serverError}</p>
            )}

            {errors.items && !Array.isArray(errors.items) && (
              <p className="text-sm text-destructive">{errors.items.message}</p>
            )}

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating…" : "Create invoice"}
              </Button>
              <Button
                type="button"
                variant="outline"
                render={<Link href="/invoices" />}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
