import { Box, RefreshCw } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Empty } from '~/components/extra/empty-state'
import { ErrorState } from '~/components/extra/error-state'
import { Field } from '~/components/extra/field'
import { CheckLine } from '~/components/extra/icons'
import { PageHeading } from '~/components/extra/page-heading'
import { Panel } from '~/components/extra/panel'
import { Spinner } from '~/components/extra/spinner'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Skeleton } from '~/components/ui/skeleton'
import { useSetupStatus } from './use-setup-status'

export function DockerSetupGate({ title, description, children }: { title: string; description: string; children: ReactNode }) {
	const { active, status, isLoading, isFetching, isError, error, refetch, running, failed, output, execute } = useSetupStatus('bootstrap')
	const [appsDirInput, setAppsDirInput] = useState<string | null>(null)
	const appsDir = appsDirInput ?? active.appsDir ?? '/srv/apps'

	const ready = Boolean(status?.dockerInstalled && status?.essentialsInstalled && status?.appsDirExists)

	if (ready) return <>{children}</>

	if (isLoading) {
		return (
			<>
				<PageHeading title={title} description={description} />
				<Panel>
					<div className="space-y-4 py-4">
						<Skeleton className="h-5 w-52" />
						<Skeleton className="h-4 w-80" />
						<Skeleton className="h-9 w-full max-w-sm" />
					</div>
				</Panel>
			</>
		)
	}

	if (isError || !status) {
		return (
			<>
				<PageHeading title={title} description={description}>
					<Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
						<RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
						Retry
					</Button>
				</PageHeading>
				<ErrorState title="Could not check Docker setup status" message={error instanceof Error ? error.message : 'Failed to inspect server over SSH.'} onRetry={() => refetch()} retrying={isFetching} />
			</>
		)
	}

	return (
		<>
			<PageHeading title={title} description={description}>
				<Button variant="secondary" disabled={isFetching} onClick={() => refetch()}>
					<RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
					Refresh
				</Button>
			</PageHeading>

			<Panel>
				<div className="space-y-4">
					<Empty
						icon={<Box size={22} />}
						title={running ? 'Setting up Docker on this server...' : failed ? 'Docker setup failed' : 'Docker is not configured on this server'}
						description={running ? 'Installing Docker, Compose, essential tools, and configuring the applications directory in the background.' : `Install Docker & Compose, essential tools (curl, git, jq, envsubst), and create the applications directory on ${active.name}.`}
						action={
							<div className="flex w-full max-w-md flex-col gap-3 text-left">
								<div className="flex flex-wrap justify-center gap-3">
									<CheckLine>Docker: {status.dockerInstalled ? status.dockerVersion || 'Installed' : 'Not installed'}</CheckLine>
									<CheckLine>Tools: {status.essentialsInstalled ? 'Installed' : 'Missing'}</CheckLine>
									<CheckLine>Apps dir: {status.appsDirExists ? 'Ready' : 'Not created'}</CheckLine>
								</div>
								<div className="flex flex-wrap items-end gap-2">
									<div className="min-w-48 flex-1">
										<Field label="Applications directory">
											<Input className="font-mono text-xs" disabled={running} value={appsDir} onChange={(e) => setAppsDirInput(e.target.value)} />
										</Field>
									</div>
									<Button disabled={running} onClick={() => execute({ appsDir: appsDir.trim() || '/srv/apps', label: 'Core server bootstrap' })}>
										{running && <Spinner size={14} />}
										{running ? 'Setting up...' : failed ? 'Retry setup' : 'Setup Docker'}
									</Button>
								</div>
							</div>
						}
					/>
					{output && <pre className="max-h-64 overflow-auto rounded-md border bg-black/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground">{output}</pre>}
				</div>
			</Panel>
		</>
	)
}
