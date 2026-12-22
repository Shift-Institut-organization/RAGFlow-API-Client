import { PersonaAvatar } from "@/features/chat/PersonaAvatar"
import { chatTexts } from "@/features/chat/texts"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"
import { cn } from "@/lib/utils"

interface Props {
  personas: PersonaView[]
  /** Answers the next message */
  recipient: PersonaView | undefined
  typing: string | null
  onPick: (persona: PersonaView) => void
}

export function ParticipantsPanel({ personas, recipient, typing, onPick }: Props) {
  const t = useTexts(chatTexts)
  return (
    <aside className="hidden w-80 shrink-0 flex-col border-l bg-muted/40 xl:flex">
      <div className="px-5 pt-5 pb-3">
        <div className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
          {t.participants(personas.length)}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{t.participantsHint}</p>
      </div>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {personas.map((p) => {
          const active = p.key === recipient?.key
          return (
            <button
              key={p.key}
              onClick={() => onPick(p)}
              aria-pressed={active}
              className={cn(
                "flex w-full items-start gap-3 rounded-lg border border-transparent px-2.5 py-2 text-left transition-colors hover:border-ring/60 hover:bg-card",
                active && "border-border bg-card shadow-xs",
              )}
            >
              <div className="relative">
                <PersonaAvatar initials={p.initials} color={p.color} />
                {typing === p.key && (
                  <span className="absolute -right-0.5 -bottom-0.5 size-3 animate-pulse rounded-full border-2 border-background bg-success" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium wrap-anywhere text-foreground">{p.name}</span>
                  {active && (
                    <span
                      className="mt-0.5 shrink-0 rounded px-1.5 py-px text-[10px] font-semibold"
                      style={{ color: p.color.fg, backgroundColor: p.color.soft }}
                    >
                      {t.active}
                    </span>
                  )}
                </div>
                {p.age && <div className="text-xs text-muted-foreground">{t.age(p.age)}</div>}
                {p.role && <div className="mt-1 text-xs leading-relaxed wrap-anywhere text-muted-foreground">{p.role}</div>}
              </div>
            </button>
          )
        })}
      </div>
    </aside>
  )
}
