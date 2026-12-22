import { AlertTriangle } from "lucide-react"

import type { Notice } from "@/features/chat/chatState"
import { chatTexts } from "@/features/chat/texts"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

/** Shown in the conversation when a persona could not reply. */
export function ErrorNotice({ notice, personas }: { notice: Notice; personas: PersonaView[] }) {
  const t = useTexts(chatTexts)
  const name = personas.find((p) => p.key === notice.persona)?.name ?? notice.persona
  return (
    <div
      role="alert"
      className="mt-3 flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">
        <div className="font-medium">{name ? t.couldNotReply(name) : t.somethingWentWrong}</div>
        <div className="mt-0.5 text-xs break-words text-foreground/80">{notice.error}</div>
      </div>
    </div>
  )
}
