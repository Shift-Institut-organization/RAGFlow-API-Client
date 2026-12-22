import { Sparkles } from "lucide-react"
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
        <div className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <Sparkles className="size-4" />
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
