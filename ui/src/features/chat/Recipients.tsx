import { ArrowRight } from "lucide-react"

import { PersonaAvatar } from "@/features/chat/PersonaAvatar"
import { chatTexts } from "@/features/chat/texts"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

/** Who will answer the message, in order. */
export function Recipients({ personas }: { personas: PersonaView[] }) {
  const t = useTexts(chatTexts)
  return (
    <div className="flex items-center gap-1.5 border-b px-3.5 py-2 text-xs text-muted-foreground">
      <ArrowRight className="size-3.5" />
      <span>{personas.length > 1 ? t.repliesInOrder : t.replying}</span>
      {personas.map((p, index) => (
        <span key={p.key} className="flex items-center gap-1.5">
          {index > 0 && <span className="text-muted-foreground/60">→</span>}
          <span
            className="flex items-center gap-1.5 rounded-md py-0.5 pr-2 pl-0.5 font-medium"
            style={{ backgroundColor: p.color.soft, color: p.color.fg }}
          >
            <PersonaAvatar initials={p.initials} color={p.color} size="xs" className="rounded" />
            {p.name}
          </span>
        </span>
      ))}
    </div>
  )
}
