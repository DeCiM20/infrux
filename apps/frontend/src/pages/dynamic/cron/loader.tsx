import { Panel } from '~/components/extra/panel'
import { Skeleton } from '~/components/ui/skeleton'

export function CronLoader() {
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
				</div>
			</div>

			<Panel>
				<div className="flex flex-wrap items-center justify-between gap-3 pb-4">
					<Skeleton className="h-9 w-full max-w-xs" />
					<Skeleton className="h-9 w-40" />
				</div>
				<div className="grid gap-3">
					{Array.from({ length: 4 }).map((_, i) => (
						<div key={i} className="flex items-center justify-between gap-4 border-b py-3 last:border-b-0">
							<Skeleton className="h-4 w-36" />
							<Skeleton className="h-4 w-28" />
							<Skeleton className="h-4 w-48" />
							<Skeleton className="h-5 w-16" />
							<Skeleton className="h-7 w-24" />
						</div>
					))}
				</div>
			</Panel>
		</>
	)
}
