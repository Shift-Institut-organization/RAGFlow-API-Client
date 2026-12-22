import type { ReactNode } from "react"

import { PersonaAvatar } from "@/features/chat/PersonaAvatar"
import type { PersonaView } from "@/lib/personas"

const MAX_AVATARS = 5

interface ChatHeaderProps {
  project: string
  title: string
  personas: PersonaView[]
  children: ReactNode
}

export function ChatHeader({ project, title, personas, children }: ChatHeaderProps) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-4 border-b px-6">
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-medium tracking-wide text-muted-foreground">{project}</div>
        <h1 className="truncate text-[15px] font-semibold text-foreground">{title}</h1>
      </div>
      <PersonaStack personas={personas} />
      {children}
    </header>
  )
}

function PersonaStack({ personas }: { personas: PersonaView[] }) {
  const hidden = personas.length - MAX_AVATARS
  return (
    <div className="flex items-center -space-x-1.5" title={personas.map((p) => p.name).join(", ")}>
      {personas.slice(0, MAX_AVATARS).map((p) => (
        <PersonaAvatar key={p.key} initials={p.initials} color={p.color} size="sm" ring />
      ))}
      {hidden > 0 && (
        <div className="flex size-7 items-center justify-center rounded-lg bg-muted text-[11px] font-medium text-muted-foreground ring-2 ring-background">
          +{hidden}
        </div>
      )}
    </div>
  )
}
