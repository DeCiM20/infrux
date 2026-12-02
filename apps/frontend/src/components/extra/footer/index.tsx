
export default function Footer() {
  return (
    <footer className="mt-24 bg-primary text-primary-foreground">
      <div className="mx-auto max-w-7xl px-6 py-14">
        {/* Main grid */}
        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 lg:grid-cols-6"></div>

        {/* Bottom bar */}
        <div className="mt-14 border-t border-white/20 pt-6 text-center text-xs opacity-60">© {new Date().getFullYear()} Reserv. All rights reserved.</div>
      </div>
    </footer>
  )
}
