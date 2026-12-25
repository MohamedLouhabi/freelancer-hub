import type { Metadata } from "next"
export const metadata: Metadata = { title: "Projects" }

import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import Link from "next/link"
import { FolderPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ProjectsTable } from "./_components/projects-table"
import { ViewToggle } from "./_components/view-toggle"

export type ProjectRow = {
  id: string
  name: string
  description: string | null
  status: string
  billingType: string
  budget: string | null
  deadline: string | null
  client: { id: string; name: string } | null
}

export default async function ProjectsPage() {
  const session = await getServerSession(authOptions)

  const raw = await prisma.project.findMany({
    where: { userId: session!.user.id },
    include: { client: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
  })

  const projects: ProjectRow[] = raw.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    status: p.status,
    billingType: p.billingType,
    budget: p.budget != null ? String(p.budget) : null,
    deadline: p.deadline ? p.deadline.toISOString() : null,
    client: p.client,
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

      <ProjectsTable projects={projects} />
    </div>
  )
}
