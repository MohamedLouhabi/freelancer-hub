import type { Metadata } from "next"
export const metadata: Metadata = { title: "Projects — Board" }

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import Link from "next/link"
import { FolderPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { KanbanBoard, type BoardProject } from "../_components/kanban-board"
import { ViewToggle } from "../_components/view-toggle"

export default async function BoardPage() {
  const session = await getServerSession(authOptions)

  const raw = await prisma.project.findMany({
    where: {
      userId: session!.user.id,
      status: { not: "CANCELLED" },
    },
    include: {
      client: { select: { id: true, name: true } },
      tasks: { select: { completed: true } },
    },
    orderBy: { createdAt: "desc" },
  })

  const projects: BoardProject[] = raw.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    billingType: p.billingType,
    deadline: p.deadline ? p.deadline.toISOString() : null,
    client: p.client,
    taskTotal: p.tasks.length,
    taskDone: p.tasks.filter((t) => t.completed).length,
  }))

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {projects.length} {projects.length === 1 ? "project" : "projects"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ViewToggle />
          <Button size="sm" render={<Link href="/projects/new" />} className="gap-1.5">
            <FolderPlus className="size-4" />
            New project
          </Button>
        </div>
      </div>

      <KanbanBoard initialProjects={projects} />
    </div>
  )
}
