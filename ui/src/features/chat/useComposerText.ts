import { useLayoutEffect, useRef, useState, type RefObject } from "react"

import type { TextEdit } from "@/features/chat/mentions"

const MAX_HEIGHT_PX = 220

interface ComposerText {
  ref: RefObject<HTMLTextAreaElement | null>
  text: string
  setText: (text: string) => void
  /** Changes text and caret at once, based on the latest text. */
  edit: (change: (text: string) => TextEdit) => void
}

/** Text of the message field. The field grows with its content. */
export function useComposerText(): ComposerText {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [text, setTextState] = useState("")
  // Latest text, so an edit after a failed request includes what was typed since
  const latest = useRef("")
  const nextCaret = useRef<number | null>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`
    // The caret can only be placed after React has written the new text
    if (nextCaret.current === null) return
    el.focus()
    el.setSelectionRange(nextCaret.current, nextCaret.current)
    nextCaret.current = null
  }, [text])

  const setText = (next: string) => {
    latest.current = next
    setTextState(next)
  }

  const edit: ComposerText["edit"] = (change) => {
    const next = change(latest.current)
    nextCaret.current = next.caret
    setText(next.text)
  }

  return { ref, text, setText, edit }
}
