import { MessagesSquare, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { SectionLabel } from "@/features/sessions/SectionLabel"
import { sessionTexts } from "@/features/sessions/texts"
import type { SessionSummary } from "@/lib/api"
import { formatRelative } from "@/lib/format"
import { useLocale, useTexts } from "@/lib/settings"
import { cn } from "@/lib/utils"

interface SessionListProps {
  sessions: SessionSummary[]
  activeSession: string | null
  creating: boolean
  onSelect: (id: string) => void
  onCreate: () => void
}

export function SessionList({ sessions, activeSession, creating, onSelect, onCreate }: SessionListProps) {
  const t = useTexts(sessionTexts)
  return (
    <>
      <div className="mt-6 flex items-center justify-between pr-3">
        <SectionLabel>{t.sessions}</SectionLabel>
        <Button
          size="icon"
          variant="ghost"
          onClick={onCreate}
          disabled={creating}
          className="size-7 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          title={t.newSession}
          aria-label={t.newSession}
        >
          <Plus className="size-4" />
        </Button>
      </div>
      <nav aria-label={t.sessions} className="mt-2 min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {sessions.length === 0 && <p className="px-2.5 py-2 text-xs text-sidebar-foreground/50">{t.noSessions}</p>}
        {sessions.map((session) => (
          <SessionButton
            key={session.id}
            session={session}
            active={session.id === activeSession}
            onSelect={onSelect}
          />
        ))}
      </nav>
    </>
  )
}

interface SessionButtonProps {
  session: SessionSummary
  active: boolean
  onSelect: (id: string) => void
}

function SessionButton({ session, active, onSelect }: SessionButtonProps) {
  const t = useTexts(sessionTexts)
  const locale = useLocale()
  return (
    <button
      onClick={() => onSelect(session.id)}
      aria-current={active}
      className={cn(
        "flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
      )}
    >
      <MessagesSquare className="mt-0.5 size-4 shrink-0 opacity-60" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{session.title}</span>
        <span className="block text-[11px] text-sidebar-foreground/50">
          {t.messageCount(session.message_count)} · {formatRelative(session.updated_at, locale)}
        </span>
      </span>
    </button>
  )
}
