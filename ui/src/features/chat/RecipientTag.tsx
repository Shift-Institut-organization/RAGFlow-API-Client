import { chatTexts } from "@/features/chat/texts"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

/** Who will answer. Stands in front of the message. */
export function RecipientTag({ persona }: { persona: PersonaView }) {
  const t = useTexts(chatTexts)
  return (
    <span
      title={t.answers(persona.name)}
      className="max-w-56 shrink-0 truncate rounded-md px-1.5 text-[14.5px] leading-relaxed font-medium"
      style={{ backgroundColor: persona.color.soft, color: persona.color.fg }}
    >
      <span className="sr-only">{t.answers(persona.name)}</span>
      <span aria-hidden>@{persona.name}</span>
    </span>
  )
}
