import { Command, Rocket, ShieldCheck } from 'lucide-react'
import Container from '~/components/custom/container'
import SectionHeading from '~/components/custom/section-heading'
import { Card, CardDescription, CardTitle } from '~/components/ui/card'
import { Separator } from '~/components/ui/separator'

const steps = [
  {
    n: '01',
    icon: Command,
    title: 'Start locally in seconds',
    text: 'Run Infrux on your computer and open it in your browser. No hosted control plane or sign-up required.',
    code: 'docker run -d -p 7420:7420 ghcr.io/decim20/infrux:latest → localhost:7420',
  },
  {
    n: '02',
    icon: ShieldCheck,
    title: 'Bring your existing servers',
    text: 'Add your VPS IP address and SSH key. Infrux connects directly over SSH without a background agent.',
    code: 'your machine → SSH → your VPS',
  },
  {
    n: '03',
    icon: Rocket,
    title: 'Set up, deploy, and stay in flow',
    text: 'Configure HTTPS, connect private GitHub or Docker Hub registries, deploy apps, and inspect logs from one dashboard.',
    code: 'less terminal juggling → more building',
  },
]

export default function HowItWorks() {
  return (
    <section className="border-y border-[#1c211c] bg-[#0c0e0c] py-20" id="how-it-works">
      <Container>
        <SectionHeading eyebrow="A SHORTER PATH TO IN CONTROL" title="Your machine. Your servers." mutedTitle="A much better workflow." description="No platform migration. No new cloud account to learn. Just a clearer view." align="center" className="mb-12" />

        <div className="mt-10 grid grid-cols-1 gap-6 min-[900px]:grid-cols-3">
          {steps.map(({ n, icon: Icon, title, text, code }) => (
            <Card key={n} className="flex flex-col border-[#202620] bg-[#101310] bg-none p-6">
              <div className="mb-4 flex items-center justify-between font-mono text-[0.78rem] text-[#687364]">
                <span>{n}</span>
                <Icon size={20} className="text-[#939f8e]" />
              </div>
              <Separator className="mb-4 bg-[#1d221d]" />
              <CardTitle className="mb-2 text-[1.08rem]">{title}</CardTitle>
              <CardDescription className="mb-5">{text}</CardDescription>
              <div className="mt-auto rounded-lg border border-[#242d22] bg-[#0a0c0a] px-3 py-2.5 font-mono text-[0.74rem] break-words whitespace-normal text-[#cbeea6]">
                <span className="text-primary mr-1.5">$</span> {code}
              </div>
            </Card>
          ))}
        </div>

        <p className="mt-8 flex items-center justify-center gap-2 text-center text-[0.8rem] text-[#687364]">
          <ShieldCheck size={13} /> Try it safely first. The interactive demo uses simulated connections and sample data.
        </p>
      </Container>
    </section>
  )
}
