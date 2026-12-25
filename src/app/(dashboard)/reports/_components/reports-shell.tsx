"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CalendarRange } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { RevenueTab }  from "./revenue-tab"
import { TimeTab }     from "./time-tab"
import { InvoicesTab } from "./invoices-tab"
import type { ReportData } from "@/lib/reports"

// ── Preset selector ───────────────────────────────────────────────────────────

type Preset = "this_week" | "this_month" | "last_month" | "this_year" | "custom"

const PRESETS: { key: Preset; label: string }[] = [
  { key: "this_week",  label: "This Week" },
  { key: "this_month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
  { key: "this_year",  label: "This Year" },
  { key: "custom",     label: "Custom" },
]

interface DatePickerProps {
  preset:     string
  customFrom: string | undefined
  customTo:   string | undefined
  getTab:     () => string
}

function DateRangePicker({ preset, customFrom, customTo, getTab }: DatePickerProps) {
  const router = useRouter()
  const [showCustom, setShowCustom] = useState(preset === "custom")
  const [from, setFrom]             = useState(customFrom ?? "")
  const [to,   setTo]               = useState(customTo   ?? "")

  function navigate(newPreset: string, newFrom?: string, newTo?: string) {
    const params = new URLSearchParams({ preset: newPreset, tab: getTab() })
    if (newPreset === "custom" && newFrom) params.set("from", newFrom)
    if (newPreset === "custom" && newTo)   params.set("to",   newTo)
    router.push(`/reports?${params.toString()}`)
  }

  function handlePreset(p: Preset) {
    if (p === "custom") {
      setShowCustom(true)
    } else {
      setShowCustom(false)
      navigate(p)
    }
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <CalendarRange className="mr-0.5 size-4 text-muted-foreground" />
        {PRESETS.map((p) => (
          <button
            key={p.key}
            onClick={() => handlePreset(p.key)}
            className={
              "rounded-full px-3 py-1 text-xs font-medium transition-colors " +
              ((preset === p.key) || (p.key === "custom" && preset === "custom")
                ? "bg-primary text-primary-foreground"
                : "border hover:bg-muted")
            }
          >
            {p.label}
          </button>
        ))}
      </div>

      {showCustom && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">From</span>
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-8 w-36 text-xs"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">To</span>
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-8 w-36 text-xs"
            />
          </div>
          <Button
            size="sm"
            onClick={() => navigate("custom", from, to)}
            disabled={!from || !to || from > to}
          >
            Apply
          </Button>
        </div>
      )}
    </div>
  )
}

// ── Shell ─────────────────────────────────────────────────────────────────────

interface Props {
  data:        ReportData
  preset:      string
  customFrom?: string
  customTo?:   string
  periodLabel: string
  initialTab:  string
}

export function ReportsShell({
  data,
  preset,
  customFrom,
  customTo,
  periodLabel,
  initialTab,
}: Props) {
  // Local tab state — persisted in URL via window.history.replaceState so that
  // the DateRangePicker can read it when navigating without causing a re-render.
  const [tab, setTab] = useState(initialTab)

  function handleTabChange(newTab: string) {
    setTab(newTab)
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href)
      url.searchParams.set("tab", newTab)
      window.history.replaceState({}, "", url.toString())
    }
  }

  // Closure so DateRangePicker always reads the latest tab without re-creating itself
  function getTab() { return tab }

  return (
    <div className="flex flex-col gap-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">{periodLabel}</p>
        </div>
        <DateRangePicker
          preset={preset}
          customFrom={customFrom}
          customTo={customTo}
          getTab={getTab}
        />
      </div>

      {/* Tabs */}
      <Tabs
        defaultValue={initialTab}
        onValueChange={handleTabChange}
        className="gap-0"
      >
        <TabsList className="w-full justify-start rounded-none border-b bg-transparent px-0 pb-0 h-auto gap-0">
          {[
            { value: "revenue",  label: "Revenue" },
            { value: "time",     label: "Time" },
            { value: "invoices", label: "Invoices" },
          ].map(({ value, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="rounded-none border-b-2 border-transparent px-4 pb-3 pt-1 data-active:border-primary data-active:bg-transparent data-active:text-foreground data-active:shadow-none"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="revenue">
          <RevenueTab
            revenue={data.revenue}
            currency={data.currency}
            periodLabel={periodLabel}
          />
        </TabsContent>

        <TabsContent value="time">
          <TimeTab
            time={data.time}
            periodLabel={periodLabel}
          />
        </TabsContent>

        <TabsContent value="invoices">
          <InvoicesTab
            invoices={data.invoices}
            currency={data.currency}
            periodLabel={periodLabel}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
