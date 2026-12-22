import { Loader2 } from "lucide-react"
import { useRef, useState, type ReactNode } from "react"

import { LoadError } from "@/components/LoadError"
import { ChatHeader } from "@/features/chat/ChatHeader"
import { Composer, type ComposerHandle } from "@/features/chat/Composer"
import { EmptyConversation } from "@/features/chat/EmptyConversation"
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
  /** Comes from the export feature */
  exportButton: (conversation: { lastMessageAt: string | null; busy: boolean }) => ReactNode
}

export function ChatView({ project, sessionId, personas, onSessionChanged, exportButton }: ChatViewProps) {
  const t = useTexts(chatTexts)
  const { state, send, retry } = useConversation(project, sessionId, onSessionChanged)
  const composerRef = useRef<ComposerHandle>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const choose = (persona: PersonaView) => {
    setChosen(persona.key)
    composerRef.current?.focus()
  }

  if (state.status === "loading") {
    return (
      <div role="status" className="flex flex-1 items-center justify-center text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
        <span className="sr-only">{t.loading}</span>
      </div>
    )
  }

  if (state.status === "error") return <LoadError title={t.loadFailed} reason={state.reason} onRetry={retry} />

  const { session, typing, notices, busy } = state.conversation
  const hasMessages = session.messages.length > 0
  const lastMessageAt = hasMessages ? session.messages[session.messages.length - 1].timestamp : null
  // Until someone else is chosen, the persona that answered last keeps answering
  const recipient = personas.find((p) => p.key === (chosen ?? session.active_persona))

  return (
    <div className="flex min-w-0 flex-1">
      <main className="flex min-w-0 flex-1 flex-col">
        <ChatHeader project={project} title={session.title} personas={personas}>
          {exportButton({ lastMessageAt, busy })}
        </ChatHeader>
        {hasMessages ? (
          <MessageList project={project} messages={session.messages} personas={personas} typing={typing} notices={notices} />
        ) : (
          <EmptyConversation personas={personas} recipient={recipient} onPick={choose} />
        )}
        <Composer
          ref={composerRef}
          personas={personas}
          recipient={recipient}
          onRecipientChange={(persona) => setChosen(persona.key)}
          busy={busy}
          onSend={(content, persona) => send(content, persona.key)}
        />
      </main>
      <ParticipantsPanel personas={personas} recipient={recipient} typing={typing} onPick={choose} />
    </div>
  )
}
