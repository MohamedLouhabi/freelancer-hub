import { redirect } from "next/navigation"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { AppSidebar } from "./_components/app-sidebar"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)

  if (!session?.user) {
    redirect("/login")
  }

  const userId = session.user.id
  const userName = session.user.name ?? "User"
  const userEmail = session.user.email ?? ""

  const [projectsCount, clientsCount, invoicesCount] = await Promise.all([
    prisma.project.count({ where: { userId } }),
    prisma.client.count({ where: { userId } }),
    prisma.invoice.count({ where: { userId } }),
  ])

  return (
    <div className="flex h-svh bg-background">
      <AppSidebar
        userName={userName}
        userEmail={userEmail}
        counts={{ projects: projectsCount, clients: clientsCount, invoices: invoicesCount }}
      />

      {/* Main content: stacks below mobile header, beside desktop sidebar */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Desktop header */}
        <header className="hidden md:flex h-14 shrink-0 items-center justify-between border-b bg-card px-6">
          <span className="text-sm text-muted-foreground">
            Welcome back, <span className="font-medium text-foreground">{userName}</span>
          </span>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
