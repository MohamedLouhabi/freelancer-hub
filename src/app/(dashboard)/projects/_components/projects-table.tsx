"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Search, Eye, Trash2, FolderKanban } from "lucide-react"
import type { ProjectRow } from "../page"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  DRAFT:       { label: "Draft",       className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  IN_PROGRESS: { label: "In Progress", className: "bg-blue-100 text-blue-700 border-blue-200" },
  REVIEW:      { label: "Review",      className: "bg-yellow-100 text-yellow-700 border-yellow-200" },
  COMPLETED:   { label: "Completed",   className: "bg-green-100 text-green-700 border-green-200" },
  CANCELLED:   { label: "Cancelled",   className: "bg-red-100 text-red-700 border-red-200" },
}

function fmt(iso: string | null) {
  if (!iso) return <span className="text-muted-foreground/40">—</span>
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export function ProjectsTable({ projects }: { projects: ProjectRow[] }) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<ProjectRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim()
    if (!q) return projects
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.client?.name.toLowerCase().includes(q)
    )
  }, [projects, query])

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await fetch(`/api/projects/${deleteTarget.id}`, { method: "DELETE" })
      setDeleteTarget(null)
      router.refresh()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <div className="relative w-full max-w-sm">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search by name or client…"
          className="pl-8"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <FolderKanban className="size-8 text-muted-foreground/50" />
            <p className="text-sm font-medium">
              {query ? "No projects match your search" : "No projects yet"}
            </p>
            {!query && (
              <p className="text-xs text-muted-foreground">
                Create your first project to get started.
              </p>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="p-0 gap-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Name</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Billing</TableHead>
                <TableHead>Budget</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead className="pr-4 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((project) => {
                const s = STATUS_CONFIG[project.status] ?? {
                  label: project.status,
                  className: "bg-zinc-100 text-zinc-600 border-zinc-200",
                }
                return (
                  <TableRow key={project.id}>
                    <TableCell className="pl-4 font-medium">
                      <Link
                        href={`/projects/${project.id}`}
                        className="hover:underline underline-offset-4"
                      >
                        {project.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {project.client ? (
                        <Link
                          href={`/clients/${project.client.id}`}
                          className="hover:underline underline-offset-4"
                        >
                          {project.client.name}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground/40">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={s.className}>
                        {s.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground capitalize">
                      {project.billingType === "HOURLY" ? "Hourly" : "Fixed"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {project.budget != null ? (
                        <>
                          {Number(project.budget).toLocaleString("fr-MA")}{" "}
                          <span className="text-xs">MAD</span>
                        </>
                      ) : (
                        <span className="text-muted-foreground/40">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {fmt(project.deadline)}
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          render={<Link href={`/projects/${project.id}`} />}
                          aria-label="View project"
                        >
                          <Eye className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          aria-label="Delete project"
                          onClick={() => setDeleteTarget(project)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
            <DialogDescription>
              <strong>{deleteTarget?.name}</strong> and all its tasks and time
              entries will be permanently deleted. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />} disabled={deleting}>
              Cancel
            </DialogClose>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
