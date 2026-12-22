import { Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { SectionLabel } from "@/features/sessions/SectionLabel"
import { SessionItem } from "@/features/sessions/SessionItem"
import { sessionTexts } from "@/features/sessions/texts"
import type { SessionSummary } from "@/lib/api"
import { useTexts } from "@/lib/settings"

interface SessionListProps {
  sessions: SessionSummary[]
  activeSession: string | null
  creating: boolean
  onSelect: (id: string) => void
  onCreate: () => void
  onDelete: (id: string) => void
}

export function SessionList({ sessions, activeSession, creating, onSelect, onCreate, onDelete }: SessionListProps) {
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
        {sessions.length === 0 && <p className="px-2.5 py-2 text-xs text-sidebar-foreground/70">{t.noSessions}</p>}
        {sessions.map((session) => (
          <SessionItem
            key={session.id}
            session={session}
            active={session.id === activeSession}
            onSelect={onSelect}
            onDelete={onDelete}
          />
        ))}
      </nav>
    </>
  )
}
