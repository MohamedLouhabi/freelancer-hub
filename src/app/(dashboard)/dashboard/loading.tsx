import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader } from "@/components/ui/card"

function StatCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="size-8 rounded-md" />
        </div>
      </CardHeader>
      <CardContent>
        <Skeleton className="h-7 w-32 mb-1" />
        <Skeleton className="h-3 w-24" />
      </CardContent>
    </Card>
  )
}

function ChartSkeleton({ title }: { title: string }) {
  return (
    <Card>
      <CardHeader className="border-b pb-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-20 mt-1" />
      </CardHeader>
      <CardContent className="pt-4">
        <p className="mb-4 text-xs text-muted-foreground">{title}</p>
        <Skeleton className="h-[220px] w-full rounded-lg" />
      </CardContent>
    </Card>
  )
}

function TableRowSkeleton() {
  return (
    <div className="flex items-center gap-4 px-4 py-3 border-b last:border-0">
      <Skeleton className="h-4 flex-1" />
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-5 w-16 rounded-full" />
    </div>
  )
}

export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <Skeleton className="h-7 w-36" />
        <Skeleton className="h-4 w-64 mt-2" />
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ChartSkeleton title="Monthly Revenue" />
        <ChartSkeleton title="Weekly Hours" />
        <ChartSkeleton title="Project Status" />
        <ChartSkeleton title="Top Clients" />
      </div>

      {/* Recent rows */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[0, 1].map((i) => (
          <Card key={i}>
            <CardHeader className="border-b pb-3">
              <Skeleton className="h-4 w-32" />
            </CardHeader>
            <CardContent className="p-0">
              {Array.from({ length: 4 }).map((_, j) => <TableRowSkeleton key={j} />)}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
