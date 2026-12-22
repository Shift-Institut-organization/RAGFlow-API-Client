import { PersonaAvatar } from "@/features/chat/PersonaAvatar"
import { chatTexts } from "@/features/chat/texts"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

export function TypingIndicator({ persona }: { persona: PersonaView }) {
  const t = useTexts(chatTexts)
  return (
    <div className="mt-3 flex items-center gap-3 py-1">
      <PersonaAvatar initials={persona.initials} color={persona.color} size="sm" className="ml-1" />
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="font-medium" style={{ color: persona.color.fg }}>
          {persona.name}
        </span>
        {t.isTyping}
        <span className="flex gap-0.5">
          <span className="typing-dot size-1 rounded-full bg-muted-foreground" />
          <span className="typing-dot size-1 rounded-full bg-muted-foreground" />
          <span className="typing-dot size-1 rounded-full bg-muted-foreground" />
        </span>
      </div>
    </div>
  )
}
