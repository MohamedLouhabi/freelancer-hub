"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutList, Kanban } from "lucide-react"
import { Button } from "@/components/ui/button"

export function ViewToggle() {
  const pathname = usePathname()
  const isBoard = pathname === "/projects/board"

  return (
    <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1">
      <Button
        variant={isBoard ? "ghost" : "secondary"}
        size="sm"
        className="h-7 gap-1.5 px-2.5"
        render={<Link href="/projects" />}
        aria-label="Table view"
      >
        <LayoutList className="size-3.5" />
        <span className="text-xs">Table</span>
      </Button>
      <Button
        variant={isBoard ? "secondary" : "ghost"}
        size="sm"
        className="h-7 gap-1.5 px-2.5"
        render={<Link href="/projects/board" />}
        aria-label="Board view"
      >
        <Kanban className="size-3.5" />
        <span className="text-xs">Board</span>
      </Button>
    </div>
  )
}
