import Container from '~/components/custom/container'
import SectionHeading from '~/components/custom/section-heading'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '~/components/ui/accordion'

const faqs = [
  {
    q: 'Is Infrux really free?',
    a: 'Yes. Infrux is free to run locally, with no server limits, feature paywalls, or account required. You still pay your VPS provider for infrastructure.',
  },
  {
    q: 'Where does Infrux run and store my data?',
    a: 'The local edition runs in a lightweight container on your computer. Connection settings, SSH keys, and deployment history stay on your machine.',
  },
  {
    q: 'Does it install anything on my VPS?',
    a: 'Infrux uses standard SSH without a background agent. Docker, firewall rules, and HTTPS routing are only set up if you choose those optional steps.',
  },
  {
    q: 'Can I use it with servers and projects I already have?',
    a: 'Connect an existing Linux server with Docker installed and point Infrux to your apps folder to see running containers, images, and Compose projects.',
  },
  {
    q: 'How do private images and environment variables work?',
    a: 'Connect GitHub Container Registry, Docker Hub, or a custom registry from Settings using an access token. Drop a .env file into the deployment builder or project tab to import variables.',
  },
  {
    q: 'Can I still use a terminal or edit files if something breaks?',
    a: 'The local edition includes a multi-tab browser SSH terminal with command history, container shells, and a file browser for inspecting and editing configuration files.',
  },
  {
    q: 'What if a deployment goes wrong?',
    a: 'Review the recorded configuration and output logs, then roll back to a previous working release in one click.',
  },
  {
    q: 'Does the demo connect to real servers?',
    a: 'No. This interactive preview uses realistic mock data. All connections, deployments, and container operations are simulated locally, so you can explore safely. It does not open SSH connections or modify real infrastructure.',
  },
]

export default function Faq() {
  return (
    <section className="py-20" id="faq">
      <Container className="grid grid-cols-1 gap-10 min-[900px]:grid-cols-[0.8fr_1.2fr] min-[900px]:gap-16">
        <SectionHeading eyebrow="GOOD QUESTIONS" title="A little more" mutedTitle="under the hood." description="The things you might be wondering." />

        <Accordion type="single" collapsible className="flex flex-col">
          {faqs.map(({ q, a }) => (
            <AccordionItem key={q} value={q}>
              <AccordionTrigger>{q}</AccordionTrigger>
              <AccordionContent>{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Container>
    </section>
  )
}
