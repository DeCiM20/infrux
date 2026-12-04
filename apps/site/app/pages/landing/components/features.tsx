import { ArrowUpRight, Box, CircleCheck, Plus, Rocket, Server, ShieldCheck, Terminal } from 'lucide-react'
import Container from '~/components/custom/container'
import SectionHeading from '~/components/custom/section-heading'

export default function Features() {
  return (
    <section className="py-20" id="features">
      <Container>
        <SectionHeading
          eyebrow="LESS FRICTION. MORE SHIPPING."
          title="Everything you need."
          mutedTitle="Nothing in your way."
          description={
            <>
              From setting up a brand-new server to rolling back a live release.
              <br className="hidden sm:inline" /> A focused toolkit for the infrastructure you actually run.
            </>
          }
          className="mb-12"
        />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <article className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-xl border border-[#232823] bg-linear-to-b from-[#131713] to-[#0f120f] p-[1.65rem] md:col-span-2 md:grid-cols-[1fr_1.05fr]">
            <div>
              <span className="text-primary mb-5 inline-flex size-9.5 items-center justify-center rounded-[9px] border border-[#2b3527] bg-[#172014]">
                <Server size={20} />
              </span>
              <h3 className="mb-2.5 text-[1.12rem] leading-[1.3] font-semibold tracking-tight">Many servers. One home.</h3>
              <p className="text-sm leading-[1.6] text-[#939f8e]">Production, staging, or that weekend side project. Switch servers in one click, test connections anytime, and keep every instance in one workspace.</p>
              <a href="#/overview" className="text-primary mt-4.5 inline-flex items-center gap-1.5 text-[0.84rem] font-medium">
                Meet your command center <ArrowUpRight size={14} />
              </a>
            </div>

            <div className="flex flex-col gap-2 rounded-[10px] border border-[#252e23] bg-[#0d100d] p-4">
              <div className="mb-1 flex items-center justify-between font-mono text-[0.65rem] tracking-[0.08em] text-[#687364]">
                <span>YOUR SERVERS</span>
                <Plus size={13} />
              </div>
              {[
                ['production-01', '159.69.24.108', '8 containers'],
                ['staging-01', '142.93.128.42', '4 containers'],
                ['side-project', '65.21.184.12', '2 containers'],
              ].map(([name, ip, count], i) => (
                <div key={name} className={i === 0 ? 'flex items-center gap-2.5 rounded-lg border border-[#3a4f2d] bg-[#192415] px-3 py-2.5' : 'flex items-center gap-2.5 rounded-lg border border-[#202620] bg-[#121612] px-3 py-2.5'}>
                  <span className="text-primary flex size-7 items-center justify-center rounded-md bg-[#1a2119]">
                    <Server size={16} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <strong className="text-[0.8rem] font-semibold">{name}</strong>
                    <small className="font-mono text-[0.68rem] text-[#687364]">{ip}</small>
                  </span>
                  <span className="font-mono text-[0.68rem] text-[#939f8e]">{count}</span>
                  <span className="bg-primary inline-block size-1.75 shrink-0 rounded-full shadow-[0_0_10px_rgba(167,240,82,0.75)]" />
                </div>
              ))}
            </div>
          </article>

          <article className="flex flex-col overflow-hidden rounded-xl border border-[#232823] bg-linear-to-b from-[#131713] to-[#0f120f] p-[1.65rem] pb-6">
            <span className="text-primary mb-5 inline-flex size-9.5 items-center justify-center rounded-[9px] border border-[#2b3527] bg-[#172014]">
              <ShieldCheck size={20} />
            </span>
            <h3 className="mb-2.5 text-[1.12rem] leading-[1.3] font-semibold tracking-tight">One-click server setup &amp; automatic HTTPS.</h3>
            <p className="text-sm leading-[1.6] text-[#939f8e]">Turn a fresh Linux VPS into a production host. Install essentials, configure your firewall, and enable automatic HTTPS certificates.</p>
            <div className="mt-5 grid gap-2 rounded-md border border-[#303b29] bg-[#11160e] p-3">
              {['Docker installed', 'Firewall configured', 'HTTPS certificate issued'].map((label) => (
                <div key={label} className="flex items-center gap-2 text-sm text-[#b4c6a5]">
                  <CircleCheck size={14} className="text-primary" /> {label}
                </div>
              ))}
            </div>
          </article>

          <article className="flex flex-col overflow-hidden rounded-xl border border-[#232823] bg-linear-to-b from-[#131713] to-[#0f120f] p-[1.65rem]">
            <span className="text-primary mb-5 inline-flex size-9.5 items-center justify-center rounded-[9px] border border-[#2b3527] bg-[#172014]">
              <Box size={20} />
            </span>
            <h3 className="mb-2.5 text-[1.12rem] leading-[1.3] font-semibold tracking-tight">Containers &amp; files, minus the chaos.</h3>
            <p className="text-sm leading-[1.6] text-[#939f8e]">Start, stop, or restart containers in bulk. Browse folders and edit config files right inside a running container.</p>
            <div className="mt-auto pt-5">
              <div className="rounded-lg border border-[#252e23] bg-[#0d100d] p-3.5">
                <span className="mb-2.5 flex items-center gap-2 text-[0.82rem] font-semibold">
                  <Box size={15} />
                  acme-api
                  <span className="text-primary ml-auto inline-flex items-center gap-1.5 text-[0.72rem] font-medium">
                    <i className="bg-primary size-1.5 rounded-full" /> Running
                  </span>
                </span>
                <div className="mb-2.5 flex gap-5 font-mono text-[0.68rem] text-[#687364]">
                  <span>
                    CPU <b className="font-medium text-[#eef3ec]">2.1%</b>
                  </span>
                  <span>
                    MEMORY <b className="font-medium text-[#eef3ec]">128 MB</b>
                  </span>
                </div>
                <div className="h-1 overflow-hidden rounded-full bg-[#1b221b]">
                  <i className="bg-primary block h-full w-[42%]" />
                </div>
              </div>
            </div>
          </article>

          <article className="flex flex-col overflow-hidden rounded-xl border border-[#232823] bg-linear-to-b from-[#131713] to-[#0f120f] p-[1.65rem]">
            <span className="text-primary mb-5 inline-flex size-9.5 items-center justify-center rounded-[9px] border border-[#2b3527] bg-[#172014]">
              <Rocket size={20} />
            </span>
            <h3 className="mb-2.5 text-[1.12rem] leading-[1.3] font-semibold tracking-tight">From form to live stack-with one-click rollbacks.</h3>
            <p className="text-sm leading-[1.6] text-[#939f8e]">
              Build multi-service deployments visually, drop in your <code className="rounded bg-[#1b2219] px-1.5 py-0.5 font-mono text-[0.82em] text-[#cbeea6]">.env</code> file, preview the configuration, and roll back if a release goes wrong.
            </p>
            <div className="mt-5 flex flex-col gap-2.5 rounded-lg border border-[#252e23] bg-[#0d100d] px-3.5 py-3.5">
              {['Pulling images', 'Starting services', 'Deployment successful'].map((label, i) => (
                <div key={label} className="flex items-center gap-2 text-[0.78rem] text-[#b7c8ab]">
                  <CircleCheck size={15} className="text-primary shrink-0" />
                  <span>{label}</span>
                  <small className="ml-auto font-mono text-[0.68rem] text-[#687364]">{i === 2 ? 'Just now' : `${3 - i}s`}</small>
                </div>
              ))}
            </div>
          </article>

          <article className="flex flex-col overflow-hidden rounded-xl border border-[#232823] bg-linear-to-b from-[#131713] to-[#0f120f] p-[1.65rem]">
            <span className="text-primary mb-5 inline-flex size-9.5 items-center justify-center rounded-[9px] border border-[#2b3527] bg-[#172014]">
              <Terminal size={20} />
            </span>
            <h3 className="mb-2.5 text-[1.12rem] leading-[1.3] font-semibold tracking-tight">Built-in terminals &amp; live logs.</h3>
            <p className="text-sm leading-[1.6] text-[#939f8e]">Open up to five browser SSH terminal tabs or jump into a container shell, with saved command history and searchable logs.</p>
            <div className="mt-5 flex flex-col rounded-lg border border-[#252e23] bg-[#0b0e0b] p-3.5 font-mono text-[0.72rem] leading-[1.75]">
              <span>
                <b className="font-normal text-[#687364]">14:32:01</b> <i className="text-primary not-italic">INFO</i> Server listening on :3000
              </span>
              <span>
                <b className="font-normal text-[#687364]">14:32:01</b> <i className="text-primary not-italic">INFO</i> Database connected
              </span>
              <span>
                <b className="font-normal text-[#687364]">14:32:02</b> <i className="text-primary not-italic">GET</i> /api/health <em className="text-[#9be75c] not-italic">200</em>
              </span>
              <span>
                <b className="font-normal text-[#687364]">14:32:04</b> <i className="text-primary not-italic">GET</i> /api/projects <em className="text-[#9be75c] not-italic">200</em>
              </span>
              <span className="text-primary animate-pulse">■</span>
            </div>
          </article>
        </div>
      </Container>
    </section>
  )
}
