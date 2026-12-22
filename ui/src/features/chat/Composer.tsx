import { ArrowRight, AtSign, CornerDownLeft, SendHorizontal } from "lucide-react"
import { type Ref, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react"

import { PersonaAvatar } from "@/features/chat/PersonaAvatar"
import { Button } from "@/components/ui/button"
import { chatTexts } from "@/features/chat/texts"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"
import { cn } from "@/lib/utils"

export interface ComposerHandle {
  insertMention: (persona: PersonaView) => void
}

interface Props {
  ref?: Ref<ComposerHandle>
  personas: PersonaView[]
  activePersona: string | null
  busy: boolean
  /** Resolves to false if the message was not accepted. Its text is then put back. */
  onSend: (content: string, mentions: string[]) => Promise<boolean>
}

interface MentionQuery {
  start: number
  query: string
}

const MAX_HEIGHT = 220

/** Personas tagged with "@Name" in the text, in order of first appearance. */
export function extractMentions(text: string, personas: PersonaView[]): string[] {
  return personas
    .map((p) => ({ key: p.key, pos: text.indexOf(`@${p.name}`) }))
    .filter((m) => m.pos >= 0)
    .sort((a, b) => a.pos - b.pos)
    .map((m) => m.key)
}

export function Composer({ ref, personas, activePersona, busy, onSend }: Props) {
  const t = useTexts(chatTexts)
  const [text, setText] = useState("")
  const [mention, setMention] = useState<MentionQuery | null>(null)
  const [highlight, setHighlight] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  // Latest text, so rapid clicks on a persona never act on a stale render
  const textRef = useRef("")

  const updateText = (next: string) => {
    textRef.current = next
    setText(next)
  }

  const byKey = useMemo(() => new Map(personas.map((p) => [p.key, p])), [personas])
  const mentions = useMemo(() => extractMentions(text, personas), [text, personas])
  // Tags are stripped before the text reaches a persona, so a tag-only message has nothing to send
  const hasText = useMemo(
    () => personas.reduce((rest, p) => rest.split(`@${p.name}`).join(""), text).replace(/[\s,;:]/g, "").length > 0,
    [text, personas],
  )
  const recipients = (mentions.length ? mentions : activePersona ? [activePersona] : [])
    .map((k) => byKey.get(k))
    .filter((p): p is PersonaView => !!p)

  const suggestions = useMemo(() => {
    if (!mention) return []
    const q = mention.query.toLowerCase()
    return personas.filter(
      (p) => !mentions.includes(p.key) && (p.name.toLowerCase().includes(q) || p.role.toLowerCase().includes(q)),
    )
  }, [mention, personas, mentions])

  useLayoutEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`
  }, [text])

  const detectMention = (value: string, caret: number) => {
    // The query may contain spaces ("@Dr. Tho") as long as it still matches the start of a persona name
    const match = /(^|\s)@([^\n@]{0,40})$/.exec(value.slice(0, caret))
    const query = match?.[2] ?? ""
    const plausible =
      match && (!/\s/.test(query) || personas.some((p) => p.name.toLowerCase().startsWith(query.toLowerCase())))
    if (match && plausible) {
      setMention({ start: caret - query.length - 1, query })
      setHighlight(0)
    } else {
      setMention(null)
    }
  }

  const applyMention = (persona: PersonaView, query: MentionQuery | null) => {
    const el = textareaRef.current
    const current = textRef.current
    const caret = el?.selectionStart ?? current.length
    const start = query ? query.start : caret
    const end = query ? query.start + 1 + query.query.length : caret
    const before = current.slice(0, start)
    // Each persona can be tagged only once per message
    const alreadyTagged = current.includes(`@${persona.name}`)
    const needsSpace = before.length > 0 && !/\s$/.test(before)
    const insert = alreadyTagged ? "" : `${needsSpace ? " " : ""}@${persona.name} `
    const next = before + insert + current.slice(end)
    updateText(next)
    setMention(null)
    requestAnimationFrame(() => {
      if (!el) return
      el.focus()
      const pos = before.length + insert.length
      el.setSelectionRange(pos, pos)
    })
  }

  useImperativeHandle(ref, () => ({
    insertMention: (persona) => applyMention(persona, null),
  }))

  const submit = async () => {
    const content = text.trim()
    if (!hasText || busy) return
    updateText("")
    setMention(null)
    const accepted = await onSend(content, mentions)
    // Keep what was typed in the meantime
    if (!accepted) updateText([content, textRef.current].filter(Boolean).join("\n"))
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mention && suggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setHighlight((h) => (h + 1) % suggestions.length)
        return
      }
      if (e.key === "ArrowUp") {
        e.preventDefault()
        setHighlight((h) => (h - 1 + suggestions.length) % suggestions.length)
        return
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault()
        applyMention(suggestions[highlight], mention)
        return
      }
      if (e.key === "Escape") {
        e.preventDefault()
        setMention(null)
        return
      }
    }
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className="shrink-0 px-6 pb-5">
      <div className="relative mx-auto max-w-4xl">
        {mention && suggestions.length > 0 && (
          <div className="absolute bottom-full left-0 z-20 mb-2 w-80 overflow-hidden rounded-xl border bg-popover p-1 shadow-lg">
            <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              {t.tagParticipant}
            </div>
            {suggestions.map((p, idx) => (
              <button
                key={p.key}
                onMouseDown={(e) => {
                  e.preventDefault()
                  applyMention(p, mention)
                }}
                onMouseEnter={() => setHighlight(idx)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left",
                  idx === highlight && "bg-accent",
                )}
              >
                <PersonaAvatar initials={p.initials} color={p.color} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{p.name}</span>
                  {p.role && <span className="block truncate text-xs text-muted-foreground">{p.role}</span>}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="rounded-xl border bg-white shadow-sm transition-shadow focus-within:border-slate-300 focus-within:shadow-md">
          <div className="flex items-center gap-1.5 border-b border-slate-100 px-3.5 py-2 text-xs text-slate-500">
            <ArrowRight className="size-3.5" />
            <span>{mentions.length > 1 ? t.repliesInOrder : t.replying}</span>
            {recipients.map((p, idx) => (
              <span key={p.key} className="flex items-center gap-1.5">
                {idx > 0 && <span className="text-slate-300">→</span>}
                <span
                  className="flex items-center gap-1.5 rounded-md py-0.5 pr-2 pl-0.5 font-medium"
                  style={{ backgroundColor: p.color.soft, color: p.color.fg }}
                >
                  <PersonaAvatar initials={p.initials} color={p.color} size="xs" className="rounded" />
                  {p.name}
                </span>
              </span>
            ))}
          </div>
          <textarea
            ref={textareaRef}
            value={text}
            rows={1}
            autoFocus
            placeholder={t.placeholder}
            onChange={(e) => {
              updateText(e.target.value)
              detectMention(e.target.value, e.target.selectionStart)
            }}
            onKeyDown={onKeyDown}
            onClick={(e) => detectMention(text, e.currentTarget.selectionStart)}
            onBlur={() => setMention(null)}
            className="block w-full resize-none bg-transparent px-3.5 pt-3 pb-1 text-[14.5px] leading-relaxed outline-none placeholder:text-slate-400"
          />
          <div className="flex items-center justify-between px-2 pb-2">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-slate-500"
              title={t.tagParticipant}
              onClick={() => {
                const el = textareaRef.current
                const caret = el?.selectionStart ?? text.length
                const before = text.slice(0, caret)
                const insert = before.length > 0 && !/\s$/.test(before) ? " @" : "@"
                const next = before + insert + text.slice(caret)
                updateText(next)
                requestAnimationFrame(() => {
                  el?.focus()
                  const pos = caret + insert.length
                  el?.setSelectionRange(pos, pos)
                  detectMention(next, pos)
                })
              }}
            >
              <AtSign className="size-4" />
            </Button>
            <div className="flex items-center gap-3">
              <span className="hidden items-center gap-1 text-[11px] text-slate-400 sm:flex">
                <CornerDownLeft className="size-3" /> {t.keyboardHint}
              </span>
              <Button size="sm" onClick={submit} disabled={busy || !hasText} className="gap-1.5">
                {t.send} <SendHorizontal className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
