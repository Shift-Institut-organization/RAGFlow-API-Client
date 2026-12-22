import { useMemo, type ReactNode } from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"

import { CitationGroup } from "@/features/chat/CitationGroup"
import { parseLink, toMarkdown } from "@/features/chat/messageMarkdown"
import type { ChatMessage } from "@/lib/api"
import type { PersonaColor, PersonaView } from "@/lib/personas"

interface MessageTextProps {
  message: ChatMessage
  personas: PersonaView[]
  project: string
  color: PersonaColor
}

/** Text of a message, with tags highlighted and citations as chips. */
export function MessageText({ message, personas, project, color }: MessageTextProps) {
  const { references } = message

  // Stable components, so an open source card doesn't close when the chat updates
  const components = useMemo<Components>(
    () => ({
      a: ({ href, children }) => {
        const link = parseLink(href)
        switch (link.type) {
          case "citations":
            return <CitationGroup ids={link.ids} references={references ?? {}} project={project} color={color} />
          case "mention":
            return <Mention persona={personas.find((p) => p.key === link.persona)}>{children}</Mention>
          case "external":
            return (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            )
        }
      },
    }),
    [references, personas, project, color],
  )

  return (
    <div className="message-body text-[14.5px] text-foreground">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {toMarkdown(message, personas)}
      </ReactMarkdown>
    </div>
  )
}

function Mention({ persona, children }: { persona?: PersonaView; children: ReactNode }) {
  return (
    <span
      className="rounded px-0.5 font-medium"
      style={persona && { color: persona.color.fg, backgroundColor: persona.color.soft }}
    >
      {children}
    </span>
  )
}
