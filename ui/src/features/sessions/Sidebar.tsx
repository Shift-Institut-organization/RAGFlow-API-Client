import type { ReactNode } from "react"

import { sessionTexts } from "@/features/sessions/texts"
import { useTexts } from "@/lib/settings"

interface SidebarProps {
  /** Shown next to the app name */
  headerAction: ReactNode
  children: ReactNode
}

export function Sidebar({ headerAction, children }: SidebarProps) {
  const t = useTexts(sessionTexts)
  return (
    <aside className="flex h-full w-72 shrink-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
        {/* White in both modes, because the logo is dark red */}
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white">
          <img src="/shift-logo.svg" alt="" className="h-7" />
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-sm font-semibold text-sidebar-accent-foreground">RAGFlow Converser</div>
          <div className="text-[11px] text-sidebar-foreground/70">{t.appSubtitle}</div>
        </div>
        {headerAction}
      </div>
      {children}
    </aside>
  )
}
