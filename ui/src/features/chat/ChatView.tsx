import { Loader2 } from "lucide-react"
import { useRef, type ReactNode } from "react"

import { ChatHeader } from "@/features/chat/ChatHeader"
import { Composer, type ComposerHandle } from "@/features/chat/Composer"
import { EmptyConversation } from "@/features/chat/EmptyConversation"
import { LoadError } from "@/features/chat/LoadError"
import { MessageList } from "@/features/chat/MessageList"
import { ParticipantsPanel } from "@/features/chat/ParticipantsPanel"
import { chatTexts } from "@/features/chat/texts"
import { useConversation } from "@/features/chat/useConversation"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

interface ChatViewProps {
  project: string
  sessionId: string
  personas: PersonaView[]
  onSessionChanged: () => void
  /** Comes from the export feature. Disabled while there is nothing to export. */
  exportButton: (disabled: boolean) => ReactNode
}

export function ChatView({ project, sessionId, personas, onSessionChanged, exportButton }: ChatViewProps) {
  const t = useTexts(chatTexts)
  const { state, send, retry } = useConversation(project, sessionId, onSessionChanged)
  const composerRef = useRef<ComposerHandle>(null)
  const mention = (persona: PersonaView) => composerRef.current?.insertMention(persona)

  if (state.status === "loading") {
    return (
      <div role="status" className="flex flex-1 items-center justify-center text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
        <span className="sr-only">{t.loading}</span>
      </div>
    )
  }

  if (state.status === "error") return <LoadError reason={state.reason} onRetry={retry} />

  const { session, typing, notices, busy } = state.conversation
  const hasMessages = session.messages.length > 0

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col">
        <ChatHeader project={project} title={session.title} personas={personas}>
          {exportButton(!hasMessages || busy)}
        </ChatHeader>
        {hasMessages ? (
          <MessageList project={project} messages={session.messages} personas={personas} typing={typing} notices={notices} />
        ) : (
          <EmptyConversation personas={personas} onPick={mention} />
        )}
        <Composer
          ref={composerRef}
          personas={personas}
          activePersona={session.active_persona}
          busy={busy}
          onSend={send}
        />
      </main>
      <ParticipantsPanel
        personas={personas}
        activePersona={session.active_persona}
        typing={typing}
        onMention={mention}
      />
    </div>
  )
}
