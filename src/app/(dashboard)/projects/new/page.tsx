"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { ArrowLeft } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  clientId: z.string().optional(),
  status: z.enum(["DRAFT", "IN_PROGRESS", "REVIEW", "COMPLETED", "CANCELLED"]),
  billingType: z.enum(["HOURLY", "FIXED"]),
  hourlyRate: z.string().optional(),
  fixedPrice: z.string().optional(),
  budget: z.string().optional(),
  deadline: z.string().optional(),
})

type FormData = z.infer<typeof schema>

type ClientOption = { id: string; name: string; company: string | null }

const selectCls =
  "w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"

export default function NewProjectPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const defaultClientId = searchParams.get("clientId") ?? ""

  const [clients, setClients] = useState<ClientOption[]>([])
  const [serverError, setServerError] = useState("")

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      status: "DRAFT",
      billingType: "FIXED",
      clientId: defaultClientId,
    },
  })

  const billingType = useWatch({ control, name: "billingType" })

  useEffect(() => {
    fetch("/api/clients")
      .then((r) => r.json())
      .then((data: ClientOption[]) => setClients(data))
      .catch(() => {})
  }, [])

  async function onSubmit(data: FormData) {
    setServerError("")
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })

    if (!res.ok) {
      const json = await res.json()
      const first = Object.values(json.error ?? {})[0]
      setServerError(Array.isArray(first) ? first[0] : "Failed to create project.")
      return
    }

    const project = await res.json()
    router.push(`/projects/${project.id}`)
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon-sm" render={<Link href="/projects" />}>
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">New project</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Add a new project to your workspace.
          </p>
        </div>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="text-base">Project details</CardTitle>
          <CardDescription>Fields marked with * are required.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
            {/* Name */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                placeholder="Website redesign"
                aria-invalid={!!errors.name}
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              )}
            </div>

            {/* Description */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="description">Description</Label>
              <textarea
                id="description"
                placeholder="Brief description of the project…"
                rows={3}
                className="w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                {...register("description")}
              />
            </div>

            {/* Client + Status */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="clientId">Client</Label>
                <select id="clientId" className={selectCls} {...register("clientId")}>
                  <option value="">No client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.company ? ` (${c.company})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="status">Status</Label>
                <select id="status" className={selectCls} {...register("status")}>
                  <option value="DRAFT">Draft</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="REVIEW">Review</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            </div>

            {/* Billing Type */}
            <div className="flex flex-col gap-1.5">
              <Label>Billing type</Label>
              <div className="flex overflow-hidden rounded-lg border border-input">
                <button
                  type="button"
                  onClick={() => setValue("billingType", "FIXED")}
                  className={cn(
                    "flex-1 px-3 py-2 text-sm font-medium transition-colors",
                    billingType === "FIXED"
                      ? "bg-primary text-primary-foreground"
                      : "bg-transparent text-muted-foreground hover:bg-muted"
                  )}
                >
                  Fixed price
                </button>
                <button
                  type="button"
                  onClick={() => setValue("billingType", "HOURLY")}
                  className={cn(
                    "flex-1 border-l border-input px-3 py-2 text-sm font-medium transition-colors",
                    billingType === "HOURLY"
                      ? "bg-primary text-primary-foreground"
                      : "bg-transparent text-muted-foreground hover:bg-muted"
                  )}
                >
                  Hourly rate
                </button>
              </div>
            </div>

            {/* Conditional rate field */}
            {billingType === "HOURLY" ? (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="hourlyRate">Hourly rate (MAD)</Label>
                <Input
                  id="hourlyRate"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="150.00"
                  aria-invalid={!!errors.hourlyRate}
                  {...register("hourlyRate")}
                />
                {errors.hourlyRate && (
                  <p className="text-xs text-destructive">{errors.hourlyRate.message}</p>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="fixedPrice">Fixed price (MAD)</Label>
                <Input
                  id="fixedPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="5000.00"
                  aria-invalid={!!errors.fixedPrice}
                  {...register("fixedPrice")}
                />
                {errors.fixedPrice && (
                  <p className="text-xs text-destructive">{errors.fixedPrice.message}</p>
                )}
              </div>
            )}

            {/* Budget + Deadline */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="budget">Budget (MAD)</Label>
                <Input
                  id="budget"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="10000.00"
                  {...register("budget")}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="deadline">Deadline</Label>
                <Input
                  id="deadline"
                  type="date"
                  {...register("deadline")}
                />
              </div>
            </div>

            {serverError && (
              <p className="text-sm text-destructive">{serverError}</p>
            )}

            <div className="flex items-center gap-3 pt-1">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Creating…" : "Create project"}
              </Button>
              <Button
                type="button"
                variant="outline"
                render={<Link href="/projects" />}
              >
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
