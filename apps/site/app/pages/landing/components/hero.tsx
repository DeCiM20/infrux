import { ArrowRight, Check, Play } from 'lucide-react'
import { Badge } from '~/components/ui/badge'
import Button from '~/components/ui/button'
import { Separator } from '~/components/ui/separator'

export default function Hero() {
  return (
    <section className="relative flex min-h-[calc(100vh-68px)] items-center justify-center overflow-hidden py-16" id="home">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_50%,#000_40%,transparent_100%)] bg-[size:64px_64px]"
      />
      <div className="relative z-[1] mx-auto max-w-[780px] px-5 text-center">
        <a href="#why-infrux" className="mb-7 inline-block">
          <Badge variant="pill" className="gap-2 font-normal transition-colors hover:border-[#3a4a33] hover:text-[#eef3ec]">
            <span className="bg-primary inline-block size-[7px] shrink-0 rounded-full shadow-[0_0_10px_rgba(167,240,82,0.75)]" /> Big control. Small footprint.
            <Separator orientation="vertical" className="h-3 bg-[#2b3329]" /> Meet Infrux <ArrowRight size={12} />
          </Badge>
        </a>

        <h1 className="mb-5 text-[clamp(2.5rem,6vw,4.35rem)] leading-[1.06] font-bold tracking-[-0.04em]">
          Your servers.
          <br />
          Your <span className="text-primary">peace of mind.</span>
        </h1>

        <p className="mb-8 text-[1.05rem] leading-[1.65] text-[#939f8e]">
          One calm place for your VPS, containers, and deployments.
          <br className="hidden sm:inline" /> Runs on your machine. Connects straight to your servers. Costs you nothing.
        </p>

        <div className="mb-6 flex flex-wrap items-center justify-center gap-3.5">
          <Button href="#get-started" showArrow>
            Run Infrux Locally
          </Button>
          <Button href="#how-it-works" variant="secondary" icon={Play}>
            See how it works
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 text-[0.78rem] text-[#687364]">
          <span className="inline-flex items-center gap-1.5">
            <Check size={12} className="text-primary" /> Free forever
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Check size={12} className="text-primary" /> No cloud account
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Check size={12} className="text-primary" /> No VPS agent
          </span>
        </div>
      </div>
    </section>
  )
}
