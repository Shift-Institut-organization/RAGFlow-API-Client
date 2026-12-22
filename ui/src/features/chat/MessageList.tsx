import { AlertTriangle, User } from "lucide-react"
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef } from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"

import { CitationGroup, SourcesRow } from "@/features/chat/Citations"
import { PersonaAvatar } from "@/features/chat/PersonaAvatar"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { chatTexts } from "@/features/chat/texts"
import type { ChatMessage } from "@/lib/api"
import { dayKey, formatDay, formatFull, formatTime } from "@/lib/format"
import { USER_COLOR, type PersonaColor, type PersonaView } from "@/lib/personas"
import { useLocale, useTexts } from "@/lib/settings"

export interface Notice {
  id: string
  persona?: string
  error: string
  timestamp: string
}

interface Props {
  project: string
  messages: ChatMessage[]
  personas: PersonaView[]
  typing: string | null
  notices: Notice[]
}

const GROUP_WINDOW_MS = 5 * 60 * 1000

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export function MessageList({ project, messages, personas, typing, notices }: Props) {
  const t = useTexts(chatTexts)
  const locale = useLocale()
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const byKey = useMemo(() => new Map(personas.map((p) => [p.key, p])), [personas])

  // Keep the view pinned to the newest message unless the user scrolled up to read
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight
  }, [messages, typing, notices])

  useEffect(() => {
    stickToBottom.current = true
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages[0]?.id])

  const onScroll = () => {
    const el = scrollRef.current
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  const typingPersona = typing ? byKey.get(typing) : undefined

  return (
    <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl px-6 py-6">
        {messages.map((msg, idx) => {
          const prev = messages[idx - 1]
          const newDay = !prev || dayKey(prev.timestamp) !== dayKey(msg.timestamp)
          const sameAuthor =
            prev &&
            !newDay &&
            prev.role === msg.role &&
            prev.persona === msg.persona &&
            new Date(msg.timestamp).getTime() - new Date(prev.timestamp).getTime() < GROUP_WINDOW_MS

          const persona = msg.persona ? byKey.get(msg.persona) : undefined
          const name = msg.role === "user" ? t.you : (persona?.name ?? msg.persona ?? t.assistant)
          const color = msg.role === "user" ? USER_COLOR : (persona?.color ?? USER_COLOR)
          const initials = persona?.initials ?? "?"

          return (
            <Fragment key={msg.id}>
              {newDay && <DayDivider label={formatDay(msg.timestamp, locale)} />}
              <div
                className={`group relative -mx-3 flex gap-3 rounded-lg px-3 hover:bg-slate-50 ${sameAuthor ? "py-0.5" : "mt-3 pt-2 pb-1"}`}
              >
                <div className="w-9 shrink-0">
                  {sameAuthor ? (
                    <span className="hidden pt-1 text-right text-[10px] text-slate-400 tabular-nums group-hover:block">
                      {formatTime(msg.timestamp, locale)}
                    </span>
                  ) : msg.role === "user" ? (
                    <div className="flex size-9 items-center justify-center rounded-lg bg-slate-700 text-white">
                      <User className="size-4.5" />
                    </div>
                  ) : (
                    <PersonaAvatar initials={initials} color={color} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {!sameAuthor && (
                    <div className="mb-0.5 flex items-baseline gap-2">
                      <span className="shrink-0 text-sm font-semibold whitespace-nowrap" style={{ color: color.fg }}>
                        {name}
                      </span>
                      {persona?.role && msg.role === "assistant" && (
                        <span className="min-w-0 truncate text-xs text-slate-400">{persona.role}</span>
                      )}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                            {formatTime(msg.timestamp, locale)}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>{formatFull(msg.timestamp, locale)}</TooltipContent>
                      </Tooltip>
                    </div>
                  )}
                  <MessageBody message={msg} personas={personas} byKey={byKey} project={project} color={color} />
                  {msg.role === "assistant" && msg.references && (
                    <SourcesRow references={msg.references} project={project} color={color} />
                  )}
                </div>
              </div>
            </Fragment>
          )
        })}

        {notices.map((n) => (
          <div
            key={n.id}
            className="mt-3 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0">
              <div className="font-medium">
                {n.persona ? t.couldNotReply(byKey.get(n.persona)?.name ?? n.persona) : t.somethingWentWrong}
              </div>
              <div className="mt-0.5 text-xs break-words text-red-700/80">{n.error}</div>
            </div>
          </div>
        ))}

        {typingPersona && (
          <div className="mt-3 flex items-center gap-3 px-0 py-1">
            <PersonaAvatar initials={typingPersona.initials} color={typingPersona.color} size="sm" className="ml-1" />
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <span className="font-medium" style={{ color: typingPersona.color.fg }}>
                {typingPersona.name}
              </span>
              {t.isTyping}
              <span className="flex gap-0.5">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="typing-dot size-1 rounded-full bg-slate-400" />
                ))}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

interface MessageBodyProps {
  message: ChatMessage
  personas: PersonaView[]
  byKey: Map<string, PersonaView>
  project: string
  color: PersonaColor
}

/** Markdown body with @mentions and "[ID:n]" citations turned into interactive chips. */
function MessageBody({ message, personas, byKey, project, color }: MessageBodyProps) {
  const references = message.references ?? {}

  const components = useMemo<Components>(
    () => ({
      a: ({ href, children }) => {
        if (href?.startsWith("#cite-")) {
          const ids = href.slice("#cite-".length).split(",").map(Number)
          return <CitationGroup ids={ids} references={references} project={project} color={color} />
        }
        if (href?.startsWith("#mention-")) {
          const persona = byKey.get(href.slice("#mention-".length))
          return (
            <span
              className="rounded px-0.5 font-medium"
              style={persona ? { color: persona.color.fg, backgroundColor: persona.color.soft } : undefined}
            >
              {children}
            </span>
          )
        }
        return (
          <a href={href} target="_blank" rel="noreferrer">
            {children}
          </a>
        )
      },
    }),
    [references, project, color, byKey],
  )

  // Adjacent citations like "[ID:0][ID:1]" become one group link "#cite-0,1"
  let text = message.content.replace(/\[ID:\d+\](?:\s*\[ID:\d+\])*/g, (group) => {
    const ids = [...group.matchAll(/\[ID:(\d+)\]/g)].map((m) => m[1])
    return `[cite](#cite-${ids.join(",")})`
  })
  if (message.role === "user") {
    // Longest names first so "@Sabine Meier" wins over a shorter overlapping name
    for (const p of [...personas].sort((a, b) => b.name.length - a.name.length)) {
      text = text.replace(new RegExp(`@${escapeRegExp(p.name)}`, "g"), `[@${p.name}](#mention-${p.key})`)
    }
  }

  return (
    <div className="message-body text-[14.5px] text-slate-800">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  )
}

function DayDivider({ label }: { label: string }) {
  return (
    <div className="relative my-5 flex items-center justify-center">
      <div className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
      <span className="relative rounded-full border border-slate-200 bg-white px-3 py-0.5 text-[11px] font-medium text-slate-500">
        {label}
      </span>
    </div>
  )
}
