import { MessagesSquare } from "lucide-react"

import { SessionMenu } from "@/features/sessions/SessionMenu"
import { sessionTexts } from "@/features/sessions/texts"
import type { SessionSummary } from "@/lib/api"
import { formatRelative } from "@/lib/format"
import { useLocale, useTexts } from "@/lib/settings"
import { cn } from "@/lib/utils"

interface SessionItemProps {
  session: SessionSummary
  active: boolean
  onSelect: (id: string) => void
  onDelete: (id: string) => void
}

export function SessionItem({ session, active, onSelect, onDelete }: SessionItemProps) {
  const t = useTexts(sessionTexts)
  const locale = useLocale()
  return (
    <div className="group relative">
      <button
        onClick={() => onSelect(session.id)}
        aria-current={active}
        className={cn(
          "flex w-full items-start gap-2.5 rounded-md py-2 pr-9 pl-2.5 text-left transition-colors",
          active
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "group-hover:bg-sidebar-accent/60 group-hover:text-sidebar-accent-foreground",
        )}
      >
        <MessagesSquare className="mt-0.5 size-4 shrink-0 opacity-60" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{session.title}</span>
          <span className="block text-[11px] text-sidebar-foreground/70">
            {t.messageCount(session.message_count)} · {formatRelative(session.updated_at, locale)}
          </span>
        </span>
      </button>
      <SessionMenu title={session.title} onDelete={() => onDelete(session.id)} />
    </div>
  )
}
