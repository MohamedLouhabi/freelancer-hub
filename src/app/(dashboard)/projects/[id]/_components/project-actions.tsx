"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Pencil, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog"

export type ProjectData = {
  id: string
  name: string
  description: string | null
  status: string
  billingType: string
  hourlyRate: string | null
  fixedPrice: string | null
  budget: string | null
  deadline: string | null
  clientId: string | null
}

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

export function ProjectActions({ project }: { project: ProjectData }) {
  const router = useRouter()
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [serverError, setServerError] = useState("")
  const [clients, setClients] = useState<ClientOption[]>([])

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: project.name,
      description: project.description ?? "",
      clientId: project.clientId ?? "",
      status: project.status as FormData["status"],
      billingType: project.billingType as FormData["billingType"],
      hourlyRate: project.hourlyRate ?? "",
      fixedPrice: project.fixedPrice ?? "",
      budget: project.budget ?? "",
      deadline: project.deadline
        ? new Date(project.deadline).toISOString().split("T")[0]
        : "",
    },
  })

  const billingType = useWatch({ control, name: "billingType" })

  useEffect(() => {
    if (editOpen) {
      fetch("/api/clients")
        .then((r) => r.json())
        .then((data: ClientOption[]) => setClients(data))
        .catch(() => {})
    }
  }, [editOpen])

  async function onEdit(data: FormData) {
    setServerError("")
    const res = await fetch(`/api/projects/${project.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
    if (!res.ok) {
      setServerError("Failed to update project.")
      return
    }
    setEditOpen(false)
    router.refresh()
  }

  async function onDelete() {
    setDeleting(true)
    try {
      await fetch(`/api/projects/${project.id}`, { method: "DELETE" })
      router.push("/projects")
      router.refresh()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
          <Pencil className="size-3.5" />
          Edit
        </Button>
        <Button
          variant="destructive"
          size="sm"
          onClick={() => setDeleteOpen(true)}
        >
          <Trash2 className="size-3.5" />
          Delete
        </Button>
      </div>

      {/* Edit dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit project</DialogTitle>
            <DialogDescription>Update project details.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onEdit)} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-name">Name *</Label>
              <Input
                id="edit-name"
                aria-invalid={!!errors.name}
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="edit-description">Description</Label>
              <textarea
                id="edit-description"
                rows={2}
                className="w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                {...register("description")}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-client">Client</Label>
                <select
                  id="edit-client"
                  className={selectCls}
                  {...register("clientId")}
                >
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
                <Label htmlFor="edit-status">Status</Label>
                <select id="edit-status" className={selectCls} {...register("status")}>
                  <option value="DRAFT">Draft</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="REVIEW">Review</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            </div>

            {/* Billing toggle */}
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

            {billingType === "HOURLY" ? (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-hourlyRate">Hourly rate (MAD)</Label>
                <Input
                  id="edit-hourlyRate"
                  type="number"
                  min="0"
                  step="0.01"
                  {...register("hourlyRate")}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-fixedPrice">Fixed price (MAD)</Label>
                <Input
                  id="edit-fixedPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  {...register("fixedPrice")}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-budget">Budget (MAD)</Label>
                <Input
                  id="edit-budget"
                  type="number"
                  min="0"
                  step="0.01"
                  {...register("budget")}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="edit-deadline">Deadline</Label>
                <Input id="edit-deadline" type="date" {...register("deadline")} />
              </div>
            </div>

            {serverError && (
              <p className="text-sm text-destructive">{serverError}</p>
            )}

            <DialogFooter>
              <DialogClose render={<Button variant="outline" />} disabled={isSubmitting}>
                Cancel
              </DialogClose>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              <strong>{project.name}</strong> and all its tasks and time entries
              will be permanently deleted. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />} disabled={deleting}>
              Cancel
            </DialogClose>
            <Button variant="destructive" onClick={onDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
