import { cn } from "@/lib/utils"
import type { PersonaColor } from "@/lib/personas"

interface Props {
  initials: string
  color: PersonaColor
  size?: "xs" | "sm" | "md"
  className?: string
  ring?: boolean
}

const SIZES = {
  xs: "size-5 text-[9px]",
  sm: "size-7 text-[11px]",
  md: "size-9 text-[13px]",
}

export function PersonaAvatar({ initials, color, size = "md", className, ring }: Props) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg font-semibold tracking-wide text-white select-none",
        SIZES[size],
        ring && "ring-2 ring-background",
        className,
      )}
      style={{ backgroundColor: color.bg }}
      aria-hidden
    >
      {initials}
    </div>
  )
}
