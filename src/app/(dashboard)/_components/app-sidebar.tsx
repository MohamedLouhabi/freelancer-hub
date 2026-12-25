"use client"

import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { signOut } from "next-auth/react"
import { useState } from "react"
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  FileText,
  Clock,
  BarChart3,
  Settings,
  Menu,
  LogOut,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "@/components/ui/sheet"

const navItems = [
  { href: "/dashboard",  label: "Dashboard",    icon: LayoutDashboard, countKey: null },
  { href: "/clients",    label: "Clients",       icon: Users,           countKey: "clients"   as const },
  { href: "/projects",   label: "Projects",      icon: FolderKanban,    countKey: "projects"  as const },
  { href: "/invoices",   label: "Invoices",      icon: FileText,        countKey: "invoices"  as const },
  { href: "/time",       label: "Time Tracking", icon: Clock,           countKey: null },
  { href: "/reports",    label: "Reports",       icon: BarChart3,       countKey: null },
  { href: "/settings",   label: "Settings",      icon: Settings,        countKey: null },
]

type CountKey = "projects" | "clients" | "invoices"
type Counts   = Record<CountKey, number>

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
}

function NavLinks({ counts, onNavigate }: { counts?: Counts; onNavigate?: () => void }) {
  const pathname = usePathname()

  return (
    <nav className="flex flex-col gap-0.5 px-3">
      {navItems.map(({ href, label, icon: Icon, countKey }) => {
        const active =
          href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname === href || pathname.startsWith(href + "/")
        const count = countKey ? counts?.[countKey] : undefined

        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary/10 text-primary before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-primary dark:bg-primary/15"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="flex-1">{label}</span>
            {count !== undefined && count > 0 && (
              <span
                className={cn(
                  "ml-auto min-w-[1.25rem] rounded-full px-1.5 py-0.5 text-center text-xs font-medium tabular-nums leading-none",
                  active
                    ? "bg-primary/15 text-primary"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-6 py-5">
      <Image src="/logo.png" alt="FreelancerHub logo" width={28} height={28} />
      <span className="font-display text-sm font-semibold tracking-tight">FreelancerHub</span>
    </div>
  )
}

interface AppSidebarProps {
  userName:  string
  userEmail: string
  counts?:   Counts
}

export function AppSidebar({ userName, userEmail, counts }: AppSidebarProps) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const initials = getInitials(userName)

  const userSection = (
    <div className="flex flex-col gap-3 px-3 py-3">
      <Separator />
      <div className="flex items-center gap-3 px-3">
        <Avatar size="sm">
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium leading-none">{userName}</span>
          <span className="truncate text-xs text-muted-foreground">{userEmail}</span>
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start gap-2 text-muted-foreground hover:text-foreground"
        onClick={() => signOut({ callbackUrl: "/login" })}
      >
        <LogOut className="size-4" />
        Sign out
      </Button>
    </div>
  )

  return (
    <>
      {/* ── Desktop sidebar ── */}
      <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:border-r md:bg-card">
        <Brand />
        <Separator />
        <div className="flex flex-1 flex-col gap-1 overflow-y-auto py-3">
          <NavLinks counts={counts} />
        </div>
        {userSection}
      </aside>

      {/* ── Mobile header ── */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4 md:hidden">
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <button
            onClick={() => setSheetOpen(true)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            aria-label="Open menu"
          >
            <Menu className="size-5" />
          </button>

          <SheetContent side="left" className="w-72 p-0" showCloseButton={false}>
            <div className="flex h-full flex-col">
              <SheetHeader className="border-b p-0">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <Brand />
              </SheetHeader>
              <div className="flex flex-1 flex-col gap-1 overflow-y-auto py-3">
                <NavLinks counts={counts} onNavigate={() => setSheetOpen(false)} />
              </div>
              {userSection}
            </div>
          </SheetContent>
        </Sheet>

        <span className="flex-1 text-sm font-semibold">FreelancerHub</span>

        <div className="flex items-center gap-1">
          <ThemeToggle />
          <span className="hidden text-sm text-muted-foreground sm:block">{userName}</span>
          <Avatar size="sm">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
        </div>
      </header>
    </>
  )
}
