"use client"

import { useState, useEffect, useRef } from "react"
import { useSearchParams } from "next/navigation"
import {
  Play,
  Square,
  Plus,
  Trash2,
  Clock,
  ChevronDown,
  ChevronUp,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"

// ── Types ─────────────────────────────────────────────────────────────────────

type Project = { id: string; name: string }

type Entry = {
  id: string
  description: string | null
  startTime: string
  endTime: string | null
  duration: number | null
  billed: boolean
  projectId: string
  project: { id: string; name: string } | null
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtTimer(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
}

function fmtDuration(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "0m"
  if (minutes < 60) return `${minutes}m`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

function fmtTime(iso: string | null): string {
  if (!iso) return ""
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

function toDatetimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function isoDateKey(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-CA") // YYYY-MM-DD
}

function getWeekDays(): Date[] {
  const now = new Date()
  const day = now.getDay()
  const diff = day === 0 ? -6 : 1 - day // Monday as week start
  const monday = new Date(now)
  monday.setDate(now.getDate() + diff)
  monday.setHours(0, 0, 0, 0)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

function sumMinutes(entries: Entry[]): number {
  return entries.reduce((sum, e) => sum + (e.duration ?? 0), 0)
}

const selectCls =
  "w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"

// ── Main component ────────────────────────────────────────────────────────────

export function TimeTracker({ projects }: { projects: Project[] }) {
  const searchParams = useSearchParams()
  const defaultProjectId = searchParams.get("projectId") ?? ""

  // Timer state
  const [timerStart, setTimerStart] = useState<Date | null>(null)
  const [timerProjectId, setTimerProjectId] = useState(defaultProjectId)
  const [timerDesc, setTimerDesc] = useState("")
  const [elapsed, setElapsed] = useState(0)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Entries state
  const [entries, setEntries] = useState<Entry[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())

  // Manual form state
  const [manualOpen, setManualOpen] = useState(false)
  const [manualProjectId, setManualProjectId] = useState(defaultProjectId)
  const [manualDesc, setManualDesc] = useState("")
  const [manualStart, setManualStart] = useState("")
  const [manualEnd, setManualEnd] = useState("")
  const [manualError, setManualError] = useState("")
  const [manualPending, setManualPending] = useState(false)

  // ── Restore timer from localStorage ────────────────────────────────────────
  useEffect(() => {
    const savedStart = localStorage.getItem("timer_start")
    const savedProject = localStorage.getItem("timer_project")
    const savedDesc = localStorage.getItem("timer_desc")
    if (savedStart) {
      const start = new Date(savedStart)
      setTimerStart(start)
      setElapsed(Math.floor((Date.now() - start.getTime()) / 1000))
      if (savedProject) setTimerProjectId(savedProject)
      if (savedDesc) setTimerDesc(savedDesc)
    }
  }, [])

  // ── Timer interval ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (timerStart) {
      intervalRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - timerStart.getTime()) / 1000))
      }, 1000)
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current)
      setElapsed(0)
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [timerStart])

  // ── Persist timer to localStorage ──────────────────────────────────────────
  useEffect(() => {
    if (timerStart) {
      localStorage.setItem("timer_start", timerStart.toISOString())
      localStorage.setItem("timer_project", timerProjectId)
      localStorage.setItem("timer_desc", timerDesc)
    } else {
      localStorage.removeItem("timer_start")
      localStorage.removeItem("timer_project")
      localStorage.removeItem("timer_desc")
    }
  }, [timerStart, timerProjectId, timerDesc])

  // ── Initial data fetch (this week) ─────────────────────────────────────────
  useEffect(() => {
    const days = getWeekDays()
    const start = days[0].toISOString()
    const end = new Date(days[6])
    end.setHours(23, 59, 59, 999)

    fetch(`/api/time-entries?startDate=${start}&endDate=${end.toISOString()}`)
      .then((r) => r.json())
      .then((data: Entry[]) => setEntries(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  // ── Derived ─────────────────────────────────────────────────────────────────
  const weekDays = getWeekDays()
  const todayKey = isoDateKey(new Date())

  const todayEntries = entries
    .filter((e) => isoDateKey(e.startTime) === todayKey)
    .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime())

  const todayTotal = sumMinutes(todayEntries)
  const weekTotal = sumMinutes(entries)

  // Group all entries by day
  const byDay = new Map<string, Entry[]>()
  for (const entry of entries) {
    const key = isoDateKey(entry.startTime)
    const group = byDay.get(key) ?? []
    group.push(entry)
    byDay.set(key, group)
  }

  // Per-project breakdown for the week
  const byProject = new Map<string, { name: string; minutes: number }>()
  for (const entry of entries) {
    if (!entry.duration) continue
    const existing = byProject.get(entry.projectId)
    if (existing) {
      existing.minutes += entry.duration
    } else {
      byProject.set(entry.projectId, {
        name: entry.project?.name ?? "Unknown",
        minutes: entry.duration,
      })
    }
  }
  const projectBreakdown = [...byProject.values()].sort((a, b) => b.minutes - a.minutes)

  const timerProject = projects.find((p) => p.id === timerProjectId)

  // ── Handlers ────────────────────────────────────────────────────────────────

  function startTimer() {
    if (!timerProjectId) return
    const now = new Date()
    setTimerStart(now)
    setElapsed(0)
  }

  async function stopTimer() {
    if (!timerStart || !timerProjectId) return
    const endTime = new Date()
    const durationMinutes = Math.max(
      1,
      Math.round((endTime.getTime() - timerStart.getTime()) / 60000)
    )

    const capturedStart = timerStart
    const capturedProject = timerProjectId
    const capturedDesc = timerDesc

    // Clear timer immediately for snappy UX
    setTimerStart(null)
    setTimerDesc("")

    try {
      const res = await fetch("/api/time-entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: capturedProject,
          description: capturedDesc || null,
          startTime: capturedStart.toISOString(),
          endTime: endTime.toISOString(),
          duration: durationMinutes,
        }),
      })
      if (res.ok) {
        const entry: Entry = await res.json()
        setEntries((prev) =>
          [entry, ...prev].sort(
            (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
          )
        )
      }
    } catch {}
  }

  async function deleteEntry(id: string) {
    setDeletingIds((prev) => new Set([...prev, id]))
    const snapshot = [...entries]
    setEntries((prev) => prev.filter((e) => e.id !== id))

    try {
      const res = await fetch(`/api/time-entries/${id}`, { method: "DELETE" })
      if (!res.ok) setEntries(snapshot)
    } catch {
      setEntries(snapshot)
    } finally {
      setDeletingIds((prev) => {
        const n = new Set(prev)
        n.delete(id)
        return n
      })
    }
  }

  function openManualForm() {
    const now = new Date()
    now.setMinutes(0, 0, 0)
    const later = new Date(now)
    later.setHours(later.getHours() + 1)
    setManualStart(toDatetimeLocal(now))
    setManualEnd(toDatetimeLocal(later))
    setManualOpen(true)
  }

  async function submitManual() {
    setManualError("")
    if (!manualProjectId) { setManualError("Please select a project."); return }
    if (!manualStart) { setManualError("Start time is required."); return }
    if (!manualEnd) { setManualError("End time is required."); return }

    const start = new Date(manualStart)
    const end = new Date(manualEnd)
    if (end <= start) { setManualError("End time must be after start time."); return }

    const durationMinutes = Math.max(
      1,
      Math.round((end.getTime() - start.getTime()) / 60000)
    )

    setManualPending(true)
    try {
      const res = await fetch("/api/time-entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: manualProjectId,
          description: manualDesc || null,
          startTime: start.toISOString(),
          endTime: end.toISOString(),
          duration: durationMinutes,
        }),
      })

      if (res.ok) {
        const entry: Entry = await res.json()
        setEntries((prev) =>
          [entry, ...prev].sort(
            (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
          )
        )
        setManualOpen(false)
        setManualDesc("")
        setManualStart("")
        setManualEnd("")
      } else {
        setManualError("Failed to save entry.")
      }
    } catch {
      setManualError("Failed to save entry.")
    } finally {
      setManualPending(false)
    }
  }

  // Manual form duration preview
  const manualDurationPreview =
    manualStart && manualEnd && new Date(manualEnd) > new Date(manualStart)
      ? Math.round(
          (new Date(manualEnd).getTime() - new Date(manualStart).getTime()) / 60000
        )
      : null

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col gap-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Time Tracking</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            This week: {fmtDuration(weekTotal)} · Today: {fmtDuration(todayTotal)}
          </p>
        </div>
        {timerStart && (
          <div className="flex items-center gap-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-red-500" />
            </span>
            <span className="text-sm font-medium text-red-600">Recording</span>
          </div>
        )}
      </div>

      {/* ── Timer card ── */}
      <Card>
        <CardContent className="pt-6 pb-6">
          {timerStart ? (
            /* Running */
            <div className="flex flex-col items-center gap-4">
              <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm">
                <span className="font-semibold">{timerProject?.name}</span>
                {timerDesc && (
                  <>
                    <span className="text-muted-foreground/40">·</span>
                    <span className="italic text-muted-foreground">{timerDesc}</span>
                  </>
                )}
              </div>
              <div className="font-mono text-5xl font-bold tabular-nums tracking-tight">
                {fmtTimer(elapsed)}
              </div>
              <Button
                variant="destructive"
                size="lg"
                className="gap-2 px-10"
                onClick={stopTimer}
              >
                <Square className="size-4 fill-current" />
                Stop &amp; Save
              </Button>
            </div>
          ) : (
            /* Idle */
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label>Project *</Label>
                  <select
                    className={selectCls}
                    value={timerProjectId}
                    onChange={(e) => setTimerProjectId(e.target.value)}
                  >
                    <option value="">Select a project…</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>What are you working on?</Label>
                  <Input
                    placeholder="Description (optional)…"
                    value={timerDesc}
                    onChange={(e) => setTimerDesc(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && timerProjectId) startTimer()
                    }}
                  />
                </div>
              </div>

              <div className="flex flex-col items-center gap-3">
                <div className="font-mono text-4xl font-bold tabular-nums tracking-tight text-muted-foreground/30">
                  00:00:00
                </div>
                <Button
                  size="lg"
                  className="gap-2 px-10"
                  onClick={startTimer}
                  disabled={!timerProjectId}
                >
                  <Play className="size-4 fill-current" />
                  Start Timer
                </Button>
                {projects.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Create a project first to start tracking time.
                  </p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Today's entries ── */}
      <Card className="gap-0 p-0">
        <CardHeader className="border-b px-4 py-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              Today
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {fmtDuration(todayTotal)}
              </span>
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => (manualOpen ? setManualOpen(false) : openManualForm())}
            >
              {manualOpen ? (
                <>
                  <ChevronUp className="size-3.5" />
                  Close
                </>
              ) : (
                <>
                  <Plus className="size-3.5" />
                  Log manually
                </>
              )}
            </Button>
          </div>
        </CardHeader>

        {/* Manual entry form */}
        {manualOpen && (
          <div className="border-b bg-muted/30 px-4 py-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="flex flex-col gap-1.5">
                <Label>Project *</Label>
                <select
                  className={selectCls}
                  value={manualProjectId}
                  onChange={(e) => setManualProjectId(e.target.value)}
                  disabled={manualPending}
                >
                  <option value="">Select project…</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Description</Label>
                <Input
                  placeholder="What did you work on?"
                  value={manualDesc}
                  onChange={(e) => setManualDesc(e.target.value)}
                  disabled={manualPending}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Start *</Label>
                <Input
                  type="datetime-local"
                  value={manualStart}
                  onChange={(e) => setManualStart(e.target.value)}
                  disabled={manualPending}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>End *</Label>
                <Input
                  type="datetime-local"
                  value={manualEnd}
                  onChange={(e) => setManualEnd(e.target.value)}
                  disabled={manualPending}
                />
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between">
              <div>
                {manualDurationPreview != null && (
                  <span className="text-xs text-muted-foreground">
                    Duration: <strong>{fmtDuration(manualDurationPreview)}</strong>
                  </span>
                )}
                {manualError && (
                  <p className="text-xs text-destructive">{manualError}</p>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setManualOpen(false)
                    setManualError("")
                  }}
                  disabled={manualPending}
                >
                  Cancel
                </Button>
                <Button size="sm" onClick={submitManual} disabled={manualPending}>
                  {manualPending ? "Saving…" : "Save entry"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Entries list */}
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <p className="text-sm text-muted-foreground">Loading…</p>
          </div>
        ) : todayEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <Clock className="size-7 text-muted-foreground/40" />
            <p className="text-sm font-medium">No entries today</p>
            <p className="text-xs text-muted-foreground">
              Start the timer or log time manually.
            </p>
          </div>
        ) : (
          <ul className="divide-y">
            {todayEntries.map((entry) => (
              <EntryRow
                key={entry.id}
                entry={entry}
                deleting={deletingIds.has(entry.id)}
                onDelete={() => deleteEntry(entry.id)}
              />
            ))}
          </ul>
        )}
      </Card>

      {/* ── Weekly view ── */}
      <Card className="gap-0 p-0">
        <CardHeader className="border-b px-4 py-3">
          <CardTitle className="text-base">
            This Week
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              {fmtDuration(weekTotal)}
            </span>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <p className="text-sm text-muted-foreground">Loading…</p>
            </div>
          ) : (
            <div>
              {weekDays.map((day) => {
                const key = isoDateKey(day)
                const dayEntries = (byDay.get(key) ?? []).sort(
                  (a, b) =>
                    new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
                )
                const dayTotal = sumMinutes(dayEntries)
                const isCurrentDay = key === todayKey

                return (
                  <div key={key} className="border-b last:border-0">
                    {/* Day header */}
                    <div
                      className={cn(
                        "flex items-center justify-between px-4 py-2",
                        isCurrentDay ? "bg-primary/5" : "bg-muted/20"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "text-sm font-medium",
                            isCurrentDay ? "text-primary" : ""
                          )}
                        >
                          {day.toLocaleDateString("en-GB", {
                            weekday: "long",
                            day: "numeric",
                            month: "short",
                          })}
                        </span>
                        {isCurrentDay && (
                          <Badge
                            variant="outline"
                            className="border-primary/30 bg-primary/10 px-1.5 py-0 text-xs text-primary"
                          >
                            Today
                          </Badge>
                        )}
                      </div>
                      <span
                        className={cn(
                          "text-sm tabular-nums",
                          dayTotal > 0
                            ? "font-semibold"
                            : "font-normal text-muted-foreground/40"
                        )}
                      >
                        {dayTotal > 0 ? fmtDuration(dayTotal) : "—"}
                      </span>
                    </div>

                    {/* Day entries */}
                    {dayEntries.length > 0 && (
                      <ul className="divide-y">
                        {dayEntries.map((entry) => (
                          <EntryRow
                            key={entry.id}
                            entry={entry}
                            compact
                            deleting={deletingIds.has(entry.id)}
                            onDelete={() => deleteEntry(entry.id)}
                          />
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}

              {/* Per-project breakdown */}
              {projectBreakdown.length > 0 && (
                <>
                  <Separator />
                  <div className="px-4 py-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      By Project
                    </p>
                    <div className="flex flex-col gap-2">
                      {projectBreakdown.map(({ name, minutes }) => (
                        <div key={name} className="flex items-center gap-3">
                          <span className="w-40 truncate text-sm text-muted-foreground">
                            {name}
                          </span>
                          <div className="flex flex-1 items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary/70 transition-all duration-300"
                                style={{
                                  width: `${Math.min(100, (minutes / weekTotal) * 100)}%`,
                                }}
                              />
                            </div>
                            <span className="w-14 text-right text-sm font-semibold tabular-nums">
                              {fmtDuration(minutes)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ── Entry row ─────────────────────────────────────────────────────────────────

function EntryRow({
  entry,
  compact = false,
  deleting,
  onDelete,
}: {
  entry: Entry
  compact?: boolean
  deleting: boolean
  onDelete: () => void
}) {
  return (
    <li
      className={cn(
        "group flex items-center gap-3 px-4 transition-opacity",
        compact ? "py-2" : "py-2.5",
        deleting && "pointer-events-none opacity-40"
      )}
    >
      {/* Dot */}
      <div className="size-1.5 shrink-0 rounded-full bg-primary/50" />

      {/* Project name */}
      <span className="shrink-0 text-sm font-medium">
        {entry.project?.name ?? "—"}
      </span>

      {/* Description */}
      {entry.description && (
        <>
          <span className="text-muted-foreground/30">·</span>
          <span className="flex-1 truncate text-sm italic text-muted-foreground">
            {entry.description}
          </span>
        </>
      )}

      <div className="ml-auto flex shrink-0 items-center gap-3">
        {/* Billed badge */}
        {entry.billed && (
          <Badge
            variant="outline"
            className="hidden border-green-200 bg-green-100 px-1.5 py-0 text-xs text-green-700 sm:flex"
          >
            Billed
          </Badge>
        )}

        {/* Time range */}
        <span className="hidden tabular-nums text-xs text-muted-foreground/60 sm:block">
          {fmtTime(entry.startTime)}
          {entry.endTime ? ` – ${fmtTime(entry.endTime)}` : ""}
        </span>

        {/* Duration */}
        <span className="w-10 text-right text-sm font-semibold tabular-nums">
          {fmtDuration(entry.duration)}
        </span>

        {/* Delete */}
        <button
          onClick={onDelete}
          disabled={deleting}
          aria-label="Delete entry"
          className="rounded p-1 text-muted-foreground opacity-0 transition-all hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100 disabled:pointer-events-none"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </li>
  )
}
