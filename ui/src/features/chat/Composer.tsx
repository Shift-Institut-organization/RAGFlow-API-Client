import { AtSign, CornerDownLeft, SendHorizontal } from "lucide-react"
import { useId, useImperativeHandle, type ChangeEvent, type KeyboardEvent, type Ref } from "react"

import { Button } from "@/components/ui/button"
import { MentionList } from "@/features/chat/MentionList"
import {
  cutOut,
  hasTextBesidesMentions,
  isTagUnfinished,
  mentionOptionId,
  takeMention,
} from "@/features/chat/mentions"
import { RecipientTag } from "@/features/chat/RecipientTag"
import { chatTexts } from "@/features/chat/texts"
import { useComposerText } from "@/features/chat/useComposerText"
import { useMentionSuggestions } from "@/features/chat/useMentionSuggestions"
import type { PersonaView } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

export interface ComposerHandle {
  focus: () => void
}

interface ComposerProps {
  ref?: Ref<ComposerHandle>
  personas: PersonaView[]
  /** Answers the message. Exactly one persona at a time. */
  recipient: PersonaView | undefined
  onRecipientChange: (persona: PersonaView) => void
  busy: boolean
  /** Resolves to false if the message was not accepted. Its text is then put back. */
  onSend: (content: string, recipient: PersonaView) => Promise<boolean>
}

export function Composer({ ref, personas, recipient, onRecipientChange, busy, onSend }: ComposerProps) {
  const t = useTexts(chatTexts)
  const { ref: fieldRef, text, setText, edit } = useComposerText()
  const mentionList = useMentionSuggestions(personas, (persona, typed) => {
    onRecipientChange(persona)
    fieldRef.current?.focus()
    if (!typed) return
    const end = typed.start + 1 + typed.query.length
    edit((current) => cutOut(current, typed.start, end, end))
  })

  const listId = useId()
  const listOpen = mentionList.suggestions.length > 0
  const canSend = !busy && recipient !== undefined && hasTextBesidesMentions(text, personas)

  useImperativeHandle(ref, () => ({ focus: () => fieldRef.current?.focus() }))

  // A finished "@Name" leaves the text and becomes the recipient
  const onChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const { value, selectionStart: caret } = event.target
    const mention = isTagUnfinished(value, caret, personas) ? null : takeMention(value, caret, personas)
    if (!mention) {
      setText(value)
      mentionList.update(value, caret)
      return
    }
    onRecipientChange(mention.persona)
    edit(() => mention)
    mentionList.close()
  }

  const submit = async () => {
    if (!canSend) return
    const mention = takeMention(text, text.length, personas)
    if (mention) onRecipientChange(mention.persona)
    const content = (mention?.text ?? text).trim()
    setText("")
    fieldRef.current?.focus()
    mentionList.close()
    const accepted = await onSend(content, mention?.persona ?? recipient)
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
          <div className="flex items-start gap-2 px-3.5 pt-3 pb-1">
            {recipient && <RecipientTag persona={recipient} />}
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
              onChange={onChange}
              onKeyDown={onKeyDown}
              onClick={(e) => mentionList.update(text, e.currentTarget.selectionStart)}
              onBlur={mentionList.close}
              className="block min-w-0 flex-1 resize-none bg-transparent text-[14.5px] leading-relaxed outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="flex items-center justify-between px-2 pb-2">
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-muted-foreground"
              title={t.choosePersona}
              aria-label={t.choosePersona}
              aria-expanded={listOpen}
              onMouseDown={(e) => e.preventDefault()} // leaving the field would close the list
              onClick={() => {
                fieldRef.current?.focus()
                mentionList.toggle()
              }}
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
