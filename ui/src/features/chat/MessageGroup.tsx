import { User } from "lucide-react"
import type { ReactNode } from "react"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { MessageGroup as Group } from "@/features/chat/groupMessages"
import { MessageText } from "@/features/chat/MessageText"
import { PersonaAvatar } from "@/features/chat/PersonaAvatar"
import { SourcesRow } from "@/features/chat/SourcesRow"
import { chatTexts } from "@/features/chat/texts"
import type { ChatMessage } from "@/lib/api"
import { formatFull, formatTime } from "@/lib/format"
import { USER_COLOR, type PersonaView } from "@/lib/personas"
import { useLocale, useTexts } from "@/lib/settings"
import { cn } from "@/lib/utils"

interface MessageGroupProps {
  group: Group
  personas: PersonaView[]
  project: string
}

/** The first message shows the author, the others only their time on hover. */
export function MessageGroup({ group, personas, project }: MessageGroupProps) {
  const [first, ...others] = group.messages
  const persona = personas.find((p) => p.key === first.persona)
  const color = persona?.color ?? USER_COLOR
  const content = (message: ChatMessage) => ({ message, personas, project, color })

  return (
    <>
      <Row className="mt-3 pt-2 pb-1" aside={<AuthorAvatar message={first} persona={persona} />}>
        <AuthorLine message={first} persona={persona} />
        <MessageContent {...content(first)} />
      </Row>
      {others.map((message) => (
        <Row key={message.id} className="py-0.5" aside={<HoverTime timestamp={message.timestamp} />}>
          <MessageContent {...content(message)} />
        </Row>
      ))}
    </>
  )
}

function Row({ aside, className, children }: { aside: ReactNode; className: string; children: ReactNode }) {
  return (
    <div className={cn("group relative -mx-3 flex gap-3 rounded-lg px-3 hover:bg-muted/60", className)}>
      <div className="w-9 shrink-0">{aside}</div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

function MessageContent({ message, ...props }: Parameters<typeof MessageText>[0]) {
  return (
    <>
      <MessageText message={message} {...props} />
      {message.role === "assistant" && message.references && (
        <SourcesRow references={message.references} project={props.project} color={props.color} />
      )}
    </>
  )
}

interface AuthorProps {
  message: ChatMessage
  /** Missing for the user, and for personas that no longer exist */
  persona?: PersonaView
}

function AuthorAvatar({ message, persona }: AuthorProps) {
  if (message.role === "assistant") {
    return <PersonaAvatar initials={persona?.initials ?? "?"} color={persona?.color ?? USER_COLOR} />
  }
  return (
    <div
      className="flex size-9 items-center justify-center rounded-lg text-white"
      style={{ backgroundColor: USER_COLOR.bg }}
    >
      <User className="size-4.5" />
    </div>
  )
}

function AuthorLine({ message, persona }: AuthorProps) {
  const t = useTexts(chatTexts)
  const locale = useLocale()
  const name = message.role === "user" ? t.you : (persona?.name ?? message.persona ?? t.assistant)
  return (
    <div className="mb-0.5 flex items-baseline gap-2">
      <span
        className="shrink-0 text-sm font-semibold whitespace-nowrap"
        style={{ color: (persona?.color ?? USER_COLOR).fg }}
      >
        {name}
      </span>
      {persona?.role && <span className="min-w-0 truncate text-xs text-muted-foreground">{persona.role}</span>}
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
            {formatTime(message.timestamp, locale)}
          </span>
        </TooltipTrigger>
        <TooltipContent>{formatFull(message.timestamp, locale)}</TooltipContent>
      </Tooltip>
    </div>
  )
}

function HoverTime({ timestamp }: { timestamp: string }) {
  const locale = useLocale()
  return (
    <span className="hidden pt-1 text-right text-[10px] text-muted-foreground tabular-nums group-hover:block">
      {formatTime(timestamp, locale)}
    </span>
  )
}
