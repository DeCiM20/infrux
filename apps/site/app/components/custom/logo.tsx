import { Layers3 } from 'lucide-react'

export default function Logo({ size = 25, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`text-foreground inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <Layers3 size={size} strokeWidth={2.2} className="text-primary" />
      <span>
        infrux<span className="text-primary">.</span>
      </span>
    </span>
  )
}
