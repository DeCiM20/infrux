import { ArrowUpRight } from 'lucide-react'
import { Separator } from '../ui/separator'
import Container from './container'
import Logo from './logo'

export default function Footer() {
  return (
    <footer className="border-t border-[#1c211c] py-10">
      <Container className="grid gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <a href="#home" aria-label="Infrux home">
            <Logo className="text-[1.2rem]" />
          </a>
          <p className="text-sm text-[#687364]">A little less terminal chaos. A lot more clarity.</p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <a href="#features" className="text-sm text-[#939f8e] transition-colors hover:text-[#eef3ec]">
            Features
          </a>
          <a href="#how-it-works" className="text-sm text-[#939f8e] transition-colors hover:text-[#eef3ec]">
            How it works
          </a>
          <a href="#security" className="text-sm text-[#939f8e] transition-colors hover:text-[#eef3ec]">
            Security
          </a>
          <a href="#faq" className="text-sm text-[#939f8e] transition-colors hover:text-[#eef3ec]">
            FAQ
          </a>
          <a href="#get-started" className="inline-flex items-center gap-1 text-sm text-[#939f8e] transition-colors hover:text-[#eef3ec]">
            Get started <ArrowUpRight size={12} />
          </a>
        </div>

        <Separator className="bg-[#181c18]" />

        <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-xs text-[#687364]">
          <span>© {new Date().getFullYear()} Infrux. Built for the builders.</span>
          <span className="inline-flex items-center gap-2">
            <span className="bg-primary inline-block size-[7px] shrink-0 rounded-full shadow-[0_0_10px_rgba(167,240,82,0.75)]" /> INFRUX / COMMAND CENTER
          </span>
        </div>
      </Container>
    </footer>
  )
}
