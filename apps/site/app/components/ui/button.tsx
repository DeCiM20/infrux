import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight, type LucideIcon } from 'lucide-react'
import { cn } from '~/lib/utils'

const buttonVariants = cva(
  'group inline-flex items-center justify-center gap-2 rounded-lg text-sm font-semibold tracking-tight whitespace-nowrap transition-all duration-150 hover:-translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:brightness-110',
        secondary: 'border border-[#2d362c] bg-[#141814] text-[#eef3ec] hover:bg-[#1a201a]',
        outline: 'border border-border bg-background hover:bg-accent hover:text-accent-foreground',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
      },
      size: {
        default: 'px-5 py-3 text-sm',
        sm: 'px-3.5 py-2 text-[0.8125rem]',
        lg: 'px-6 py-3.5 text-base',
        icon: 'size-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    children?: ReactNode
    href?: string
    to?: string
    showArrow?: boolean
    icon?: LucideIcon
    endIcon?: LucideIcon
    target?: '_blank' | '_self'
    rel?: string
  }

export default function Button({ children, href, to, variant = 'default', size = 'default', className = '', type = 'button', onClick, showArrow = false, icon: Icon, endIcon: EndIcon, target, rel, disabled, ...props }: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className)
  const content = (
    <>
      {Icon && <Icon className="size-3.5 shrink-0" />}
      {children}
      {EndIcon ? <EndIcon className="size-3.5 shrink-0" /> : showArrow && <ArrowRight className="size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />}
    </>
  )

  const destination = to || href

  if (destination) {
    if (destination.startsWith('http') || destination.startsWith('mailto:') || destination.startsWith('tel:') || target === '_blank') {
      return (
        <a href={destination} target={target} rel={rel} className={classes}>
          {content}
        </a>
      )
    }

    if (destination.startsWith('#')) {
      const handleAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
        if (onClick) onClick(e as unknown as React.MouseEvent<HTMLButtonElement>)
        const targetElement = document.querySelector(destination)
        if (targetElement) {
          e.preventDefault()
          targetElement.scrollIntoView({ behavior: 'smooth' })
          window.history.pushState(null, '', destination)
        }
      }

      return (
        <a href={destination} onClick={handleAnchorClick} className={classes}>
          {content}
        </a>
      )
    }

    return (
      <Link to={destination} className={classes}>
        {content}
      </Link>
    )
  }

  return (
    <button className={classes} type={type} onClick={onClick} disabled={disabled} {...props}>
      {content}
    </button>
  )
}

export { buttonVariants }
