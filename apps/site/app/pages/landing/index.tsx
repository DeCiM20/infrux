import { Boxes, FolderClosed, HardDrive, Rocket, Server, ShieldCheck, Terminal } from 'lucide-react'
import Cta from './components/cta'
import Faq from './components/faq'
import Features from './components/features'
import Hero from './components/hero'
import HowItWorks from './components/how-it-works'
import InfoCards from './components/info-cards'
import WhyInfrux from './components/why-infrux'

const INFO_CONTENT_1 = [
  { title: 'Zero server agents', text: 'Infrux talks to your VPS over standard SSH. No Infrux daemon runs on your server.', icon: Server },
  { title: 'Keys stay on your disk', text: "Private SSH keys are stored locally with strict file permissions and aren't sent to third parties.", icon: HardDrive },
  { title: 'Stateless registry login', text: "Authenticate your server directly with an access token. Infrux doesn't retain the token.", icon: Boxes },
  { title: 'Verified host fingerprints', text: "Host key checks help confirm you're connecting to the right machine.", icon: ShieldCheck },
]

const INFO_CONTENT_2 = [
  { title: 'Solo builders & indie hackers', text: 'Ship apps on an affordable VPS with automatic HTTPS and simple rollbacks, without per-seat platform fees.', icon: Rocket },
  { title: 'Freelancers & small teams', text: 'Keep client servers, project folders, and environment files organized in one workspace.', icon: FolderClosed },
  { title: 'Self-hosters & homelabbers', text: 'Manage containers, browse files, check disk usage, and run quick commands without juggling windows.', icon: Terminal },
]

export default function LandingPage() {
  return (
    <main>
      <Hero />
      <Features />
      <HowItWorks />
      <InfoCards id="security" eyebrow="PRIVATE BY DEFAULT" heading="Local credentials. No extra agent on your server." subtitle="Built for developers who care where their keys, tokens, and server credentials live." items={INFO_CONTENT_1} />
      <InfoCards id="use-cases" eyebrow="WHO IT'S FOR" heading="A calm control panel for people who own their stack." items={INFO_CONTENT_2} />
      <WhyInfrux />
      <Faq />
      <Cta />
    </main>
  )
}
