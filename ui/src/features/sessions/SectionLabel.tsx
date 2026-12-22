import type { ReactNode } from "react"

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <div className="px-5 text-[11px] font-medium tracking-wider text-sidebar-foreground/50 uppercase">{children}</div>
  )
}
