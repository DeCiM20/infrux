import { ArrowRight, Check } from 'lucide-react'
import Container from '~/components/custom/container'
import Logo from '~/components/custom/logo'
import SectionHeading from '~/components/custom/section-heading'

const features = [
  'Multi-server workspace',
  'One-click Docker, firewall & HTTPS setup',
  'Guided deployments, .env import & one-click rollbacks',
  'Containers, images & in-container file browser',
  'Multi-tab browser SSH & container terminals',
  'Private GitHub & Docker Hub registry support',
  'Runs locally on port 7420',
]

export default function WhyInfrux() {
  return (
    <section className="border-b border-[#1c211c] py-20" id="why-infrux">
      <Container className="grid grid-cols-1 items-center gap-10 min-[900px]:grid-cols-[1.1fr_0.9fr] min-[900px]:gap-16">
        <div>
          <SectionHeading eyebrow="BUILT FOR THE WAY YOU WORK" title="Not another platform." mutedTitle="Your own home base." className="mb-5" />
          <p className="mb-4 text-[0.96rem] leading-[1.65] text-[#939f8e]">You chose a VPS for the freedom. Your management tool should keep it that way.</p>
          <p className="mb-4 text-[0.96rem] leading-[1.65] text-[#939f8e]">Infrux gives solo builders, freelancers, and small teams a self-hosted VPS manager and local Docker dashboard for their infrastructure. Without turning a simple server setup into another monthly subscription.</p>
          <div className="mt-6 flex flex-col gap-2.5">
            {['No per-server pricing', 'No vendor lock-in', 'No unnecessary complexity'].map((tag) => (
              <span key={tag} className="inline-flex items-center gap-2 text-[0.88rem] text-[#eef3ec]">
                <Check size={13} className="text-primary" /> {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#2d3e24] bg-[#101410] bg-[radial-gradient(circle_at_50%_0%,rgba(167,240,82,0.08),transparent_60%)] p-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <Logo className="text-[1.2rem]" />
            <span className="rounded-md border border-[#2a3425] px-2.5 py-1 font-mono text-[0.65rem] tracking-[0.08em] text-[#939f8e]">THE WHOLE TOOLKIT</span>
          </div>

          <h3 className="mb-1.5 text-[1.2rem] font-semibold">Yours. For free.</h3>
          <div className="mb-3.5 text-[3.1rem] leading-none font-bold tracking-[-0.04em]">
            $0<span className="ml-1.5 text-[0.95rem] font-normal text-[#939f8e]">/ forever</span>
          </div>
          <p className="text-[0.86rem] leading-[1.55] text-[#939f8e]">
            Not a trial. Not a stripped-back plan.
            <br />
            Just a better way to manage your VPS.
          </p>

          <div className="my-5.5 h-px bg-[#232b21]" />

          {features.map((item) => (
            <div key={item} className="mb-2.5 flex items-center gap-2.5 text-[0.86rem] text-[#cdd8c8]">
              <Check size={14} className="text-primary shrink-0" />
              {item}
            </div>
          ))}

          <a href="#get-started" className="bg-primary text-primary-foreground mt-5.5 inline-flex w-full items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold tracking-tight transition-all hover:-translate-y-px hover:brightness-110">
            Run Infrux Locally <ArrowRight size={15} />
          </a>
          <small className="mt-3 block text-center text-[0.74rem] text-[#687364]">No signup. No credit card.</small>
        </div>
      </Container>
    </section>
  )
}
