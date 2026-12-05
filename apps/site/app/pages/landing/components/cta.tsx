import { useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, Copy, Layers3 } from 'lucide-react'
import Container from '~/components/custom/container'
import Button from '~/components/ui/button'
import { Card } from '~/components/ui/card'

const dockerSetupCommand = 'docker run -d --name infrux -p 7420:7420 -v infrux_data:/app/data ghcr.io/decim20/infrux:latest'

export default function Cta() {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(dockerSetupCommand)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section className="pb-18" id="get-started">
      <Container>
        <Card className="relative overflow-hidden rounded-2xl border-[#2b3b23] bg-[#0e120d] bg-[radial-gradient(circle_at_50%_0%,rgba(167,240,82,0.11),transparent_65%)] px-6 py-15 text-center">
          <div className="relative z-[1] mb-4 inline-flex items-center gap-2 font-mono text-[0.7rem] tracking-[0.14em] text-[#939f8e] uppercase">
            <span className="bg-primary inline-block size-[7px] shrink-0 rounded-full shadow-[0_0_10px_rgba(167,240,82,0.75)]" /> YOUR NEXT DEPLOYMENT, A LITTLE CALMER.
          </div>

          <h2 className="relative z-[1] mb-3.5 text-[clamp(2rem,4.5vw,3.2rem)] leading-[1.08] font-bold tracking-[-0.03em]">
            Less terminal juggling.
            <br />
            <span className="text-primary">More building.</span>
          </h2>

          <p className="relative z-[1] text-[0.98rem] text-[#939f8e]">Your infrastructure doesn’t need to be complicated.</p>

          <details className="relative z-[1] mx-auto mt-5 max-w-2xl">
            <summary className="bg-primary text-primary-foreground inline-flex cursor-pointer list-none items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold tracking-tight transition-all hover:-translate-y-px hover:brightness-110 [&::-webkit-details-marker]:hidden">
              Start Infrux in Docker <ArrowRight size={16} />
            </summary>
            <div className="mt-4 rounded-lg border border-[#35452a] bg-[#0d0f0e] p-5 text-left text-sm text-[#aab5a3]">
              <p>
                Pull and run Infrux in a single container from GitHub Container Registry (<code className="font-mono text-[#dcf5ca]">ghcr.io/decim20/infrux:latest</code>):
              </p>
              <div className="relative my-3 rounded-md border border-[#242d22] bg-[#141a12] p-3.5 pr-12">
                <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-[#dcf5ca]">{dockerSetupCommand}</pre>
                <Button type="button" variant="secondary" size="icon" onClick={handleCopy} aria-label="Copy Docker setup commands" className="absolute top-2.5 right-2.5 size-8 rounded-md border-[#2d3828] bg-[#1a2216] text-[#b5de95] hover:bg-[#232e1e]">
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </Button>
              </div>
              <p>
                Then open <code className="font-mono text-[#dcf5ca]">http://localhost:7420</code> in your browser.
              </p>
            </div>
          </details>

          <span className="relative z-[1] mt-4 block text-[0.78rem] text-[#687364]">Free. Local-first. In your control.</span>

          <a className="relative z-[1] mt-2 inline-flex min-h-11 items-center gap-2 text-sm text-[#b5de95] transition-colors hover:text-[#dcf5ca]" href="https://github.com/DeCiM20/infrux/pkgs/container/infrux" target="_blank" rel="noopener noreferrer">
            View Docker image on GHCR <ArrowUpRight size={14} />
          </a>

          <div className="pointer-events-none absolute -right-8 -bottom-10 text-[#a7f052]/[0.05]" aria-hidden="true">
            <Layers3 className="size-60" />
          </div>
        </Card>
      </Container>
    </section>
  )
}
