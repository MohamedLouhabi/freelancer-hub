import Link from "next/link"
import Image from "next/image"
import {
  Users,
  Clock,
  FileText,
  BarChart3,
  CheckCircle2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeToggle } from "@/components/theme-toggle"

const features = [
  {
    icon: Users,
    title: "Client Management",
    description:
      "Organise all your clients and contacts in one place. Track projects, invoices, and communication history effortlessly.",
  },
  {
    icon: Clock,
    title: "Time Tracking",
    description:
      "Log hours with a live timer or add entries manually. See weekly breakdowns and per-project totals at a glance.",
  },
  {
    icon: FileText,
    title: "Professional Invoices",
    description:
      "Generate polished PDF invoices in seconds. Track payment status, send reminders, and get paid faster.",
  },
]

const highlights = [
  "Multi-currency support",
  "PDF invoice generation",
  "Revenue & time reports",
  "Dark mode included",
  "100% open source",
  "Self-hosted & private",
]

export default function LandingPage() {
  return (
    <div className="min-h-svh bg-background text-foreground flex flex-col">
      {/* ── Nav ── */}
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2">
            <Image src="/logo.png" alt="FreelancerHub logo" width={28} height={28} />
            <span className="font-display text-sm font-semibold tracking-tight">FreelancerHub</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" render={<Link href="/login" />}>
              Sign In
            </Button>
            <Button size="sm" render={<Link href="/register" />}>
              Get Started
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ── Hero ── */}
        <section className="relative overflow-hidden">
          {/* Background glow */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[480px] bg-[radial-gradient(ellipse_60%_50%_at_50%_-10%,color-mix(in_oklab,var(--color-primary)_18%,transparent),transparent)]"
          />
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 py-20 text-center sm:px-6 sm:py-28">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-muted-foreground">
            <CheckCircle2 className="size-3 text-emerald-500" />
            Free & open source · No subscriptions
          </div>

          <h1 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
            Run your freelance{" "}
            <span className="bg-gradient-to-r from-teal-600 via-emerald-500 to-teal-400 bg-clip-text text-transparent dark:from-teal-300 dark:via-emerald-300 dark:to-teal-200">
              business smarter
            </span>
          </h1>

          <p className="max-w-xl text-lg text-muted-foreground">
            Manage clients, track time, send invoices — all in one place.
            Built for independent professionals who want to stay organised
            without the overhead.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              size="lg"
              render={<Link href="/register" />}
              className="px-8 shadow-lg shadow-primary/25 transition-shadow hover:shadow-xl hover:shadow-primary/30"
            >
              Get Started — it&apos;s free
            </Button>
            <Button size="lg" variant="outline" render={<Link href="/login" />}>
              Sign In
            </Button>
          </div>

          {/* Highlight pills */}
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {highlights.map((h) => (
              <span
                key={h}
                className="rounded-full border bg-muted/60 px-3 py-1 text-xs text-muted-foreground"
              >
                {h}
              </span>
            ))}
          </div>
          </div>
        </section>

        {/* ── Feature cards ── */}
        <section className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {features.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="group flex flex-col gap-4 rounded-xl border bg-card p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
              >
                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 transition-colors group-hover:bg-primary/15">
                  <Icon className="size-5 text-primary" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Reports teaser ── */}
        <section className="border-t bg-muted/40">
          <div className="mx-auto flex max-w-5xl flex-col items-center gap-6 px-4 py-16 text-center sm:px-6">
            <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10">
              <BarChart3 className="size-6 text-primary" />
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="font-display text-2xl font-bold tracking-tight">
                Insights that actually matter
              </h2>
              <p className="max-w-lg text-muted-foreground">
                Revenue trends, time breakdowns, invoice collection rates —
                all filterable by week, month, or custom date range. Export
                any report to CSV in one click.
              </p>
            </div>
            <Button render={<Link href="/register" />}>
              Start tracking for free
            </Button>
          </div>
        </section>
      </main>

      {/* ── Footer ── */}
      <footer className="border-t">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-6 sm:px-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Image src="/logo.png" alt="" width={20} height={20} />
            FreelancerHub
          </div>
          <p className="text-xs text-muted-foreground">
            Built for freelancers, by freelancers.
          </p>
        </div>
      </footer>
    </div>
  )
}
