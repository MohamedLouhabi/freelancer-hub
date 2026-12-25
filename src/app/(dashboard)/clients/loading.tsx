import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent } from "@/components/ui/card"

export default function ClientsLoading() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-7 w-24" />
          <Skeleton className="h-4 w-32 mt-1" />
        </div>
        <Skeleton className="h-8 w-28 rounded-lg" />
      </div>
      <Skeleton className="h-8 w-72 rounded-lg" />
      <Card className="p-0 gap-0">
        <div className="border-b px-4 py-3 flex gap-4">
          {["Name", "Company", "Email", "Phone", "Projects"].map((h) => (
            <Skeleton key={h} className="h-4 flex-1 max-w-[120px]" />
          ))}
        </div>
        <CardContent className="p-0">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3.5 border-b last:border-0">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-8" />
              <Skeleton className="h-7 w-16 ml-auto rounded-md" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
