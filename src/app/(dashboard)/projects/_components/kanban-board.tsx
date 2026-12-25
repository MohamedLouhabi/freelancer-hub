"use client"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core"
import { useDroppable } from "@dnd-kit/core"
import { useDraggable } from "@dnd-kit/core"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { PROJECT_STATUS_CLASSES } from "@/lib/status-styles"
import { CalendarDays, User, CheckSquare } from "lucide-react"

export type BoardProject = {
  id: string
  name: string
  status: string
  billingType: string
  deadline: string | null
  client: { id: string; name: string } | null
  taskTotal: number
  taskDone: number
}

type ColumnId = "DRAFT" | "IN_PROGRESS" | "REVIEW" | "COMPLETED"

const COLUMNS: { id: ColumnId; label: string; accent: string }[] = [
  { id: "DRAFT",       label: "Draft",       accent: "border-t-zinc-400" },
  { id: "IN_PROGRESS", label: "In Progress", accent: "border-t-blue-500" },
  { id: "REVIEW",      label: "Review",      accent: "border-t-yellow-500" },
  { id: "COMPLETED",   label: "Completed",   accent: "border-t-green-500" },
]

function deadlineAccent(deadline: string | null): string {
  if (!deadline) return ""
  const now = new Date()
  const due = new Date(deadline)
  const daysUntil = (due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  if (daysUntil < 0) return "border-l-4 border-l-red-500"
  if (daysUntil <= 7) return "border-l-4 border-l-yellow-500"
  return ""
}

function fmtDeadline(iso: string | null): string | null {
  if (!iso) return null
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  })
}

function isOverdue(deadline: string | null): boolean {
  if (!deadline) return false
  return new Date(deadline).getTime() < Date.now()
}

function isDueThisWeek(deadline: string | null): boolean {
  if (!deadline) return false
  const daysUntil = (new Date(deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  return daysUntil >= 0 && daysUntil <= 7
}

// ─── Card ────────────────────────────────────────────────────────────────────

function KanbanCard({
  project,
  isDragging,
}: {
  project: BoardProject
  isDragging?: boolean
}) {
  const accent = deadlineAccent(project.deadline)
  const billingStyle = project.billingType === "HOURLY"
    ? "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800"
    : "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800"

  const deadlineColor = isOverdue(project.deadline)
    ? "text-red-600 dark:text-red-400"
    : isDueThisWeek(project.deadline)
    ? "text-yellow-600 dark:text-yellow-400"
    : "text-muted-foreground"

  return (
    <div
      className={[
        "rounded-lg border bg-card p-3 shadow-xs flex flex-col gap-2",
        "transition-shadow",
        accent,
        isDragging ? "opacity-50" : "hover:shadow-md",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-snug line-clamp-2">{project.name}</p>
        <Badge variant="outline" className={`${billingStyle} shrink-0 text-[10px] px-1.5 py-0`}>
          {project.billingType === "HOURLY" ? "Hourly" : "Fixed"}
        </Badge>
      </div>

      {project.client && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <User className="size-3 shrink-0" />
          <span className="truncate">{project.client.name}</span>
        </div>
      )}

      <div className="flex items-center justify-between pt-1">
        {project.deadline ? (
          <div className={`flex items-center gap-1 text-xs ${deadlineColor}`}>
            <CalendarDays className="size-3 shrink-0" />
            <span>{fmtDeadline(project.deadline)}</span>
          </div>
        ) : (
          <span />
        )}

        {project.taskTotal > 0 && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <CheckSquare className="size-3 shrink-0" />
            <span>{project.taskDone}/{project.taskTotal}</span>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Draggable card wrapper ───────────────────────────────────────────────────

function DraggableCard({ project }: { project: BoardProject }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: project.id,
    data: { project },
  })

  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className="touch-none">
      <Link href={`/projects/${project.id}`} onClick={(e) => {
        // Don't navigate if we're dragging
        if (isDragging) e.preventDefault()
      }}>
        <KanbanCard project={project} isDragging={isDragging} />
      </Link>
    </div>
  )
}

// ─── Column ───────────────────────────────────────────────────────────────────

function KanbanColumn({
  column,
  projects,
  isOver,
}: {
  column: typeof COLUMNS[number]
  projects: BoardProject[]
  isOver: boolean
}) {
  const { setNodeRef } = useDroppable({ id: column.id })
  const statusStyle = PROJECT_STATUS_CLASSES[column.id]

  return (
    <div className="flex w-72 shrink-0 flex-col gap-3">
      {/* Column header */}
      <div className={`rounded-lg border-t-2 bg-muted/40 px-3 py-2.5 ${column.accent}`}>
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">{column.label}</span>
          <Badge variant="outline" className={`${statusStyle?.className} text-xs`}>
            {projects.length}
          </Badge>
        </div>
      </div>

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={[
          "flex flex-1 flex-col gap-2 rounded-xl p-2 min-h-[120px] transition-colors",
          isOver ? "bg-primary/5 ring-2 ring-primary/20 ring-dashed" : "bg-muted/20",
        ].join(" ")}
      >
        {projects.map((p) => (
          <DraggableCard key={p.id} project={p} />
        ))}
      </div>
    </div>
  )
}

// ─── Board ────────────────────────────────────────────────────────────────────

export function KanbanBoard({ initialProjects }: { initialProjects: BoardProject[] }) {
  const router = useRouter()
  const [projects, setProjects] = useState(initialProjects)
  const [activeId, setActiveId]   = useState<string | null>(null)
  const [overId, setOverId]       = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  )

  const activeProject = activeId ? projects.find((p) => p.id === activeId) ?? null : null

  const grouped = useCallback(
    (colId: ColumnId) => projects.filter((p) => p.status === colId),
    [projects]
  )

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    setActiveId(null)
    setOverId(null)

    if (!over) return
    const projectId   = active.id as string
    const newStatus   = over.id as ColumnId
    const project     = projects.find((p) => p.id === projectId)
    if (!project || project.status === newStatus) return

    // Optimistic update
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, status: newStatus } : p))
    )

    try {
      const res = await fetch(`/api/projects/${projectId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      })
      if (!res.ok) throw new Error("Failed")
      router.refresh()
    } catch {
      // Revert on failure
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, status: project.status } : p))
      )
      toast.error("Failed to update project status")
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={(e: DragStartEvent) => setActiveId(e.active.id as string)}
      onDragOver={(e) => setOverId(e.over?.id as string ?? null)}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {COLUMNS.map((col) => (
          <KanbanColumn
            key={col.id}
            column={col}
            projects={grouped(col.id)}
            isOver={overId === col.id}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={{
        duration: 180,
        easing: "cubic-bezier(0.18, 0.67, 0.6, 1.22)",
      }}>
        {activeProject ? (
          <div className="rotate-1 scale-105 cursor-grabbing shadow-xl opacity-95">
            <KanbanCard project={activeProject} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
