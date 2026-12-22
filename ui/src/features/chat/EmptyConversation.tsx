import { Users } from "lucide-react"

import { PersonaAvatar } from "@/features/chat/PersonaAvatar"
import { chatTexts } from "@/features/chat/texts"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

interface EmptyConversationProps {
  personas: PersonaView[]
  /** Answers the first message */
  recipient: PersonaView | undefined
  onPick: (persona: PersonaView) => void
}

export function EmptyConversation({ personas, recipient, onPick }: EmptyConversationProps) {
  const t = useTexts(chatTexts)
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Users className="size-5" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-foreground">{t.emptyTitle}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{t.emptyHint}</p>
      <div className="mt-5 flex max-w-xl flex-wrap justify-center gap-2">
        {personas.map((p) => (
          <button
            key={p.key}
            onClick={() => onPick(p)}
            aria-pressed={p.key === recipient?.key}
            className="flex items-center gap-2 rounded-full border bg-card py-1 pr-3 pl-1 text-sm transition-colors hover:border-ring/60 hover:bg-muted/60 aria-pressed:border-ring aria-pressed:bg-muted"
          >
            <PersonaAvatar initials={p.initials} color={p.color} size="xs" className="rounded-full" />
            <span style={{ color: p.color.fg }} className="font-medium">
              @{p.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
