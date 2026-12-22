import { PersonaAvatar } from "@/features/chat/PersonaAvatar"
import { chatTexts } from "@/features/chat/texts"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"
import { cn } from "@/lib/utils"

interface MentionListProps {
  personas: PersonaView[]
  highlighted: number
  onHighlight: (index: number) => void
  onPick: (persona: PersonaView) => void
}

/** Suggestions above the message field while a tag is typed. */
export function MentionList({ personas, highlighted, onHighlight, onPick }: MentionListProps) {
  const t = useTexts(chatTexts)
  return (
    <div className="absolute bottom-full left-0 z-20 mb-2 w-80 overflow-hidden rounded-xl border bg-popover p-1 shadow-lg">
      <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
        {t.tagParticipant}
      </div>
      {personas.map((p, index) => (
        <button
          key={p.key}
          onMouseDown={(e) => {
            e.preventDefault() // keeps the focus in the message field
            onPick(p)
          }}
          onMouseEnter={() => onHighlight(index)}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left",
            index === highlighted && "bg-accent",
          )}
        >
          <PersonaAvatar initials={p.initials} color={p.color} size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium">{p.name}</span>
            {p.role && <span className="block truncate text-xs text-muted-foreground">{p.role}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}
