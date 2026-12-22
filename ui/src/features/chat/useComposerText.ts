import { useLayoutEffect, useRef, useState, type RefObject } from "react"

import type { TextEdit } from "@/features/chat/mentions"

const MAX_HEIGHT_PX = 220

interface ComposerText {
  ref: RefObject<HTMLTextAreaElement | null>
  text: string
  setText: (text: string) => void
  /** Changes text and caret at once, based on the latest of both. */
  edit: (change: (text: string, caret: number) => TextEdit) => void
}

/** Text of the message field. The field grows with its content. */
export function useComposerText(): ComposerText {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [text, setTextState] = useState("")
  // Latest text, so rapid clicks on a persona never act on a stale render
  const latest = useRef("")

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`
  }, [text])

  const setText = (next: string) => {
    latest.current = next
    setTextState(next)
  }

  const edit: ComposerText["edit"] = (change) => {
    const el = ref.current
    const next = change(latest.current, el?.selectionStart ?? latest.current.length)
    setText(next.text)
    // The caret can only be placed after React has written the new text
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(next.caret, next.caret)
    })
  }

  return { ref, text, setText, edit }
}
