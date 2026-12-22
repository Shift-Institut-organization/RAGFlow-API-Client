import { AtSign, CornerDownLeft, SendHorizontal } from "lucide-react"
import { useId, useImperativeHandle, type KeyboardEvent, type Ref } from "react"

import { Button } from "@/components/ui/button"
import { MentionList } from "@/features/chat/MentionList"
import {
  extractMentions,
  hasTextBesidesMentions,
  insertAt,
  insertMention,
  mentionOptionId,
} from "@/features/chat/mentions"
import { Recipients } from "@/features/chat/Recipients"
import { chatTexts } from "@/features/chat/texts"
import { useComposerText } from "@/features/chat/useComposerText"
import { useMentionSuggestions } from "@/features/chat/useMentionSuggestions"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

export interface ComposerHandle {
  insertMention: (persona: PersonaView) => void
}

interface ComposerProps {
  ref?: Ref<ComposerHandle>
  personas: PersonaView[]
  /** Answers if nobody is tagged */
  activePersona: string | null
  busy: boolean
  /** Resolves to false if the message was not accepted. Its text is then put back. */
  onSend: (content: string, mentions: string[]) => Promise<boolean>
}

export function Composer({ ref, personas, activePersona, busy, onSend }: ComposerProps) {
  const t = useTexts(chatTexts)
  const { ref: fieldRef, text, setText, edit } = useComposerText()
  const mentionList = useMentionSuggestions(text, personas, (persona, { start, query }) =>
    edit((current) => insertMention(current, { start, end: start + 1 + query.length }, persona, personas)),
  )

  const listId = useId()
  const listOpen = mentionList.suggestions.length > 0

  const mentions = extractMentions(text, personas)
  const recipients = (mentions.length > 0 ? mentions : [activePersona])
    .map((key) => personas.find((p) => p.key === key))
    .filter((p) => p !== undefined)
  const canSend = !busy && hasTextBesidesMentions(text, personas)

  useImperativeHandle(ref, () => ({
    insertMention: (persona) => {
      edit((current, caret) => insertMention(current, { start: caret, end: caret }, persona, personas))
      mentionList.close()
    },
  }))

  const startMention = () =>
    edit((current, caret) => {
      const next = insertAt(current, caret)
      mentionList.update(next.text, next.caret)
      return next
    })

  const submit = async () => {
    if (!canSend) return
    const content = text.trim()
    setText("")
    fieldRef.current?.focus()
    mentionList.close()
    const accepted = await onSend(content, mentions)
    if (!accepted) edit((typedSince) => putBack(content, typedSince))
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (mentionList.onKeyDown(event)) return
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      submit()
    }
  }

  return (
    <div className="shrink-0 px-6 pb-5">
      <div className="relative mx-auto max-w-4xl">
        {listOpen && (
          <MentionList
            id={listId}
            personas={mentionList.suggestions}
            highlighted={mentionList.highlighted}
            onHighlight={mentionList.highlight}
            onPick={mentionList.pick}
          />
        )}
        <div className="rounded-xl border bg-card shadow-sm transition-shadow focus-within:border-ring/60 focus-within:shadow-md">
          <Recipients personas={recipients} />
          <textarea
            ref={fieldRef}
            value={text}
            rows={1}
            autoFocus
            placeholder={t.placeholder}
            aria-label={t.message}
            aria-autocomplete="list"
            aria-controls={listOpen ? listId : undefined}
            aria-activedescendant={listOpen ? mentionOptionId(listId, mentionList.highlighted) : undefined}
            onChange={(e) => {
              setText(e.target.value)
              mentionList.update(e.target.value, e.target.selectionStart)
            }}
            onKeyDown={onKeyDown}
            onClick={(e) => mentionList.update(text, e.currentTarget.selectionStart)}
            onBlur={mentionList.close}
            className="block w-full resize-none bg-transparent px-3.5 pt-3 pb-1 text-[14.5px] leading-relaxed outline-none placeholder:text-muted-foreground"
          />
          <div className="flex items-center justify-between px-2 pb-2">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              title={t.tagParticipant}
              aria-label={t.tagParticipant}
              onClick={startMention}
            >
              <AtSign className="size-4" />
            </Button>
            <div className="flex items-center gap-3">
              <span className="hidden items-center gap-1 text-[11px] text-muted-foreground sm:flex">
                <CornerDownLeft className="size-3" /> {t.keyboardHint}
              </span>
              <Button size="sm" onClick={submit} disabled={!canSend} className="gap-1.5">
                {t.send} <SendHorizontal className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Keeps what was typed since the message was sent. */
function putBack(content: string, typedSince: string) {
  const text = [content, typedSince].filter(Boolean).join("\n")
  return { text, caret: text.length }
}
