type SectionHeadingProps = {
  eyebrow: string
  title: string
  mutedTitle?: string
  description?: React.ReactNode
  align?: 'left' | 'center'
  className?: string
}

export default function SectionHeading({ eyebrow, title, mutedTitle, description, align = 'left', className = '' }: SectionHeadingProps) {
  const centered = align === 'center'

  return (
    <div className={`${centered ? 'mx-auto max-w-[680px] text-center' : ''} ${className}`}>
      <div className="mb-4 inline-flex items-center gap-2 font-mono text-[0.7rem] tracking-[0.14em] text-[#939f8e] uppercase">
        <span className="bg-primary size-1.5 rounded-[2px] shadow-[0_0_8px_rgba(167,240,82,0.7)]" /> {eyebrow}
      </div>
      <h2 className="mb-4 text-[clamp(1.9rem,4vw,3rem)] leading-[1.1] font-bold tracking-[-0.03em]">
        {title}
        {mutedTitle && (
          <>
            <br />
            <span className="text-[#7a8675]">{mutedTitle}</span>
          </>
        )}
      </h2>
      {description && <p className="text-[0.98rem] leading-[1.6] text-[#939f8e]">{description}</p>}
    </div>
  )
}
