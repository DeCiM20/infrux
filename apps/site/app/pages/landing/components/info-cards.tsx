import type { LucideIcon } from 'lucide-react'
import Container from '~/components/custom/container'
import SectionHeading from '~/components/custom/section-heading'

type InfoCardItem = {
  title: string
  text: string
  icon: LucideIcon
}

type InfoCardsProps = {
  id: string
  eyebrow: string
  heading: string
  subtitle?: string
  items: InfoCardItem[]
}

export default function InfoCards({ id, eyebrow, heading, subtitle, items }: InfoCardsProps) {
  return (
    <section id={id} className="border-b border-[#262b27] py-20">
      <Container>
        <SectionHeading eyebrow={eyebrow} title={heading} description={subtitle} className="mb-12 max-w-2xl [&_p]:text-sm" />

        <div className={`grid gap-4 sm:grid-cols-2 ${items.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
          {items.map(({ title, text, icon: Icon }) => (
            <article key={title} className="flex flex-col rounded-xl border border-[#232823] bg-gradient-to-b from-[#131713] to-[#0f120f] p-6">
              <span className="text-primary mb-5 inline-flex size-[38px] items-center justify-center rounded-[9px] border border-[#2b3527] bg-[#172014]">
                <Icon size={20} aria-hidden="true" />
              </span>
              <h3 className="mb-2.5 text-[1.12rem] leading-[1.3] font-semibold tracking-tight">{title}</h3>
              <p className="text-sm leading-[1.6] text-[#aab5a3]">{text}</p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  )
}
