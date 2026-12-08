import { Panel } from "~/components/extra/panel"
import { Skeleton } from "~/components/ui/skeleton"

export function FirewallLoader() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {["s1", "s2", "s3", "s4"].map(key => (
          <Panel key={key} className="p-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-7 w-20" />
          </Panel>
        ))}
      </div>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <Skeleton className="h-9 w-full max-w-xs" />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-32" />
            <Skeleton className="h-9 w-32" />
          </div>
        </div>
        <div className="grid gap-3">
          {["r1", "r2", "r3", "r4"].map(key => (
            <div key={key} className="flex items-center justify-between gap-4 border-b py-3 last:border-b-0">
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-16" />
              <Skeleton className="h-5 w-14" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-7 w-16" />
            </div>
          ))}
        </div>
      </Panel>
    </>
  )
}
