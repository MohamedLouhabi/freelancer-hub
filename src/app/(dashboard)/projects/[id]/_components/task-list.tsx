"use client"

import { useState, useRef } from "react"
import { Check, X, ChevronUp, ChevronDown, Plus, ListTodo } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export type TaskItem = {
  id: string
  title: string
  completed: boolean
  order: number
}

export function TaskList({
  projectId,
  initialTasks,
}: {
  projectId: string
  initialTasks: TaskItem[]
}) {
  const [tasks, setTasks] = useState<TaskItem[]>(
    [...initialTasks].sort((a, b) => a.order - b.order)
  )
  const [newTitle, setNewTitle] = useState("")
  const [addPending, setAddPending] = useState(false)
  // Track which task IDs have in-flight mutations
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())
  const inputRef = useRef<HTMLInputElement>(null)

  const realTasks = tasks.filter((t) => !t.id.startsWith("temp-"))
  const completedCount = realTasks.filter((t) => t.completed).length
  const totalCount = realTasks.length
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0

  function markPending(id: string, on: boolean) {
    setPendingIds((prev) => {
      const next = new Set(prev)
      on ? next.add(id) : next.delete(id)
      return next
    })
  }

  // ── Add ─────────────────────────────────────────────────────────────────
  async function addTask() {
    const title = newTitle.trim()
    if (!title || addPending) return

    setAddPending(true)
    const nextOrder = tasks.length > 0 ? Math.max(...tasks.map((t) => t.order)) + 1 : 0
    const tempId = `temp-${Date.now()}`

    // Optimistic insert
    setTasks((prev) => [...prev, { id: tempId, title, completed: false, order: nextOrder }])
    setNewTitle("")
    // Keep focus in input for rapid entry
    setTimeout(() => inputRef.current?.focus(), 0)

    try {
      const res = await fetch(`/api/projects/${projectId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, order: nextOrder }),
      })

      if (res.ok) {
        const created: TaskItem = await res.json()
        setTasks((prev) =>
          prev.map((t) =>
            t.id === tempId
              ? { id: created.id, title: created.title, completed: created.completed, order: created.order }
              : t
          )
        )
      } else {
        // Revert
        setTasks((prev) => prev.filter((t) => t.id !== tempId))
      }
    } finally {
      setAddPending(false)
    }
  }

  // ── Toggle ───────────────────────────────────────────────────────────────
  async function toggleTask(id: string) {
    if (pendingIds.has(id) || id.startsWith("temp-")) return
    const task = tasks.find((t) => t.id === id)
    if (!task) return

    const newCompleted = !task.completed
    markPending(id, true)
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: newCompleted } : t)))

    try {
      const res = await fetch(`/api/projects/${projectId}/tasks/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: newCompleted }),
      })
      if (!res.ok) {
        setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: task.completed } : t)))
      }
    } finally {
      markPending(id, false)
    }
  }

  // ── Delete ───────────────────────────────────────────────────────────────
  async function deleteTask(id: string) {
    if (pendingIds.has(id) || id.startsWith("temp-")) return
    const snapshot = [...tasks]

    markPending(id, true)
    setTasks((prev) => prev.filter((t) => t.id !== id))

    try {
      const res = await fetch(`/api/projects/${projectId}/tasks/${id}`, {
        method: "DELETE",
      })
      if (!res.ok) {
        setTasks(snapshot)
        markPending(id, false)
      }
      // On success: task already removed, don't need to unmark since it's gone
    } catch {
      setTasks(snapshot)
      markPending(id, false)
    }
  }

  // ── Reorder ──────────────────────────────────────────────────────────────
  async function moveTask(id: string, dir: "up" | "down") {
    if (pendingIds.has(id) || id.startsWith("temp-")) return

    const sorted = [...tasks].sort((a, b) => a.order - b.order)
    const idx = sorted.findIndex((t) => t.id === id)
    const neighborIdx = dir === "up" ? idx - 1 : idx + 1
    if (neighborIdx < 0 || neighborIdx >= sorted.length) return

    const neighbor = sorted[neighborIdx]
    if (pendingIds.has(neighbor.id)) return

    const snapshot = [...tasks]
    // Swap order values
    const myNewOrder = neighbor.order
    const neighborNewOrder = sorted[idx].order

    markPending(id, true)
    markPending(neighbor.id, true)
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) return { ...t, order: myNewOrder }
        if (t.id === neighbor.id) return { ...t, order: neighborNewOrder }
        return t
      })
    )

    try {
      const [r1, r2] = await Promise.all([
        fetch(`/api/projects/${projectId}/tasks/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order: myNewOrder }),
        }),
        fetch(`/api/projects/${projectId}/tasks/${neighbor.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order: neighborNewOrder }),
        }),
      ])
      if (!r1.ok || !r2.ok) {
        setTasks(snapshot)
      }
    } finally {
      markPending(id, false)
      markPending(neighbor.id, false)
    }
  }

  const sorted = [...tasks].sort((a, b) => a.order - b.order)

  return (
    <div className="flex flex-col">
      {/* Progress bar */}
      {totalCount > 0 && (
        <div className="border-b px-4 py-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {completedCount}/{totalCount} tasks completed
            </span>
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {Math.round(progress)}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Inline add input */}
      <div className="flex items-center gap-2 border-b px-4 py-2.5">
        <Input
          ref={inputRef}
          placeholder="Add a task…"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") addTask()
          }}
          className="h-8 text-sm"
          disabled={addPending}
        />
        <Button
          size="sm"
          onClick={addTask}
          disabled={!newTitle.trim() || addPending}
          className="shrink-0 gap-1"
        >
          <Plus className="size-3.5" />
          Add
        </Button>
      </div>

      {/* Task list */}
      {sorted.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
          <ListTodo className="size-8 text-muted-foreground/50" />
          <p className="text-sm font-medium">No tasks yet</p>
          <p className="text-xs text-muted-foreground">
            Type above and press Enter to add your first task.
          </p>
        </div>
      ) : (
        <ul className="divide-y">
          {sorted.map((task, idx) => {
            const isPending = pendingIds.has(task.id)
            const isTemp = task.id.startsWith("temp-")
            const isFirst = idx === 0
            const isLast = idx === sorted.length - 1

            return (
              <li
                key={task.id}
                className={cn(
                  "group flex items-center gap-3 px-4 py-2.5 transition-opacity",
                  (isPending || isTemp) && "opacity-50"
                )}
              >
                {/* Custom checkbox */}
                <button
                  type="button"
                  onClick={() => toggleTask(task.id)}
                  disabled={isPending || isTemp}
                  aria-label={task.completed ? "Mark incomplete" : "Mark complete"}
                  className={cn(
                    "flex size-[18px] shrink-0 items-center justify-center rounded border-[1.5px] transition-colors",
                    task.completed
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input hover:border-primary"
                  )}
                >
                  {task.completed && <Check className="size-2.5 stroke-[3]" />}
                </button>

                {/* Title */}
                <span
                  className={cn(
                    "flex-1 select-none text-sm leading-relaxed",
                    task.completed && "text-muted-foreground line-through decoration-muted-foreground/60"
                  )}
                >
                  {task.title}
                </span>

                {/* Action buttons — visible on row hover */}
                <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => moveTask(task.id, "up")}
                    disabled={isFirst || isPending || isTemp}
                    aria-label="Move up"
                    className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                  >
                    <ChevronUp className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveTask(task.id, "down")}
                    disabled={isLast || isPending || isTemp}
                    aria-label="Move down"
                    className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
                  >
                    <ChevronDown className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    disabled={isPending || isTemp}
                    aria-label="Delete task"
                    className="rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:pointer-events-none disabled:opacity-30"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
