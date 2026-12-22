import { Fragment } from "react"

import type { Notice } from "@/features/chat/chatState"
import { DayDivider } from "@/features/chat/DayDivider"
import { ErrorNotice } from "@/features/chat/ErrorNotice"
import { groupMessages } from "@/features/chat/groupMessages"
import { MessageGroup } from "@/features/chat/MessageGroup"
import { chatTexts } from "@/features/chat/texts"
import { TypingIndicator } from "@/features/chat/TypingIndicator"
import { useStickToBottom } from "@/features/chat/useStickToBottom"
import type { ChatMessage } from "@/lib/api"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

interface MessageListProps {
  project: string
  messages: ChatMessage[]
  personas: PersonaView[]
  typing: string | null
  notices: Notice[]
}

export function MessageList({ project, messages, personas, typing, notices }: MessageListProps) {
  const t = useTexts(chatTexts)
  const { ref, onScroll } = useStickToBottom(messages, typing, notices)
  const typingPersona = personas.find((p) => p.key === typing)

  return (
    // role="log": screen readers announce new messages
    <div
      ref={ref}
      onScroll={onScroll}
      role="log"
      aria-label={t.conversation}
      tabIndex={0}
      className="min-h-0 flex-1 overflow-y-auto"
    >
      <div className="mx-auto max-w-4xl px-6 py-6">
        {groupMessages(messages).map((group) => (
          <Fragment key={group.id}>
            {group.startsDay && <DayDivider timestamp={group.messages[0].timestamp} />}
            <MessageGroup group={group} personas={personas} project={project} />
          </Fragment>
        ))}
        {notices.map((notice) => (
          <ErrorNotice key={notice.id} notice={notice} personas={personas} />
        ))}
        {typingPersona && <TypingIndicator persona={typingPersona} />}
      </div>
    </div>
  )
}
