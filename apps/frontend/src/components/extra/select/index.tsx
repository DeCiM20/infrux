import {
  Select as ShadcnSelect,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select"

export function Select({
  value,
  onChange,
  options,
  className,
  label,
}: {
  value: string
  onChange: (value: string) => void
  options: (string | { value: string; label: string })[]
  className?: string
  label?: string
}) {
  return (
    <ShadcnSelect value={value} onValueChange={onChange}>
      <SelectTrigger className={className} aria-label={label || "Select option"}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) =>
          typeof option === "string" ? (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ) : (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ),
        )}
      </SelectContent>
    </ShadcnSelect>
  )
}
