import * as React from "react"
import { Check, MoreHorizontal } from "lucide-react"
import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"

export type MenuOption = {
  label: string
  onClick: () => void
  icon?: React.ReactNode
  danger?: boolean
  checked?: boolean
  separator?: boolean
  disabled?: boolean
}

export function Menu({
  children,
  items,
  align = "end",
  label = "Open actions",
}: {
  children?: React.ReactNode
  items: MenuOption[]
  align?: "start" | "end"
  label?: string
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {children || (
          <Button variant="ghost" size="icon-sm" aria-label={label}>
            <MoreHorizontal className="size-4" />
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align}>
        {items.map((item, i) => (
          <React.Fragment key={i}>
            {item.separator && <DropdownMenuSeparator />}
            <DropdownMenuItem
              disabled={item.disabled}
              variant={item.danger ? "destructive" : "default"}
              onSelect={item.onClick}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.checked && <Check className="ml-auto size-3.5" />}
            </DropdownMenuItem>
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
