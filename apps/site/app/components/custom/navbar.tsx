import { useEffect, useState } from 'react'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import Container from './container'
import Logo from './logo'

const links = [
  ['Features', '#features'],
  ['How it works', '#how-it-works'],
  ['Security', '#security'],
  ['Why Infrux', '#why-infrux'],
  ['FAQ', '#faq'],
] as const

export default function Navbar() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const closeMenu = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', closeMenu)
    return () => window.removeEventListener('keydown', closeMenu)
  }, [open])

  return (
    <header className="sticky top-0 z-40 border-b border-[#1b201b] bg-[#0a0c0a]/85 backdrop-blur-md">
      <Container>
        <div className="flex h-[68px] items-center justify-between gap-6">
          <a href="#home" aria-label="Infrux home">
            <Logo className="text-[1.2rem]" />
          </a>

          <nav
            aria-label="Main navigation"
            className={
              open
                ? 'absolute top-[68px] right-0 left-0 flex flex-col items-start gap-4 border-b border-[#232823] bg-[#0d100d] p-5 min-[900px]:static min-[900px]:flex-row min-[900px]:items-center min-[900px]:gap-8 min-[900px]:border-0 min-[900px]:bg-transparent min-[900px]:p-0'
                : 'hidden items-center gap-8 min-[900px]:flex'
            }
          >
            {links.map(([label, href]) => (
              <a key={href} href={href} onClick={() => setOpen(false)} className="text-sm text-[#939f8e] transition-colors hover:text-[#eef3ec]">
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-2 font-mono text-[0.72rem] text-[#939f8e] lg:inline-flex">
              <span className="bg-primary inline-block size-[7px] shrink-0 rounded-full shadow-[0_0_10px_rgba(167,240,82,0.75)]" /> Free. Local. Yours.
            </span>
            <a href="#get-started" className="bg-primary text-primary-foreground inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-[0.8125rem] font-semibold tracking-tight transition-all hover:-translate-y-px hover:brightness-110">
              Get Started <ArrowUpRight size={14} />
            </a>
            <button type="button" className="inline-flex size-9 items-center justify-center rounded-lg border border-[#232823] bg-[#111411] text-[#eef3ec] min-[900px]:hidden" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
      </Container>
    </header>
  )
}
