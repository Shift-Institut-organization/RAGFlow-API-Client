import { useState, type KeyboardEvent } from "react"

import { findMentionQuery, suggestPersonas, type MentionQuery } from "@/features/chat/mentions"
import type { PersonaView } from "@/lib/personas"

/** Opened with the @ button, or by typing a tag. */
type OpenList = { typed: MentionQuery | null }

interface MentionSuggestions {
  suggestions: PersonaView[]
  highlighted: number
  highlight: (index: number) => void
  /** Opens or closes the list, depending on whether the caret is in a tag. */
  update: (text: string, caret: number) => void
  /** Opens the list with all personas, or closes it. */
  toggle: () => void
  close: () => void
  pick: (persona: PersonaView) => void
  /** Returns true if the key was used for the list. */
  onKeyDown: (event: KeyboardEvent) => boolean
}

/** List to choose who answers. `onPick` gets the persona and what was typed of the tag, if anything. */
export function useMentionSuggestions(
  personas: PersonaView[],
  onPick: (persona: PersonaView, typed: MentionQuery | null) => void,
): MentionSuggestions {
  const [list, setList] = useState<OpenList | null>(null)
  const [highlighted, setHighlighted] = useState(0)
  const suggestions = list ? suggestPersonas(list.typed?.query ?? "", personas) : []

  const show = (next: OpenList | null) => {
    setList(next)
    setHighlighted(0)
  }
  const close = () => show(null)
  const pick = (persona: PersonaView) => {
    onPick(persona, list?.typed ?? null)
    close()
  }
  const move = (step: number) =>
    setHighlighted((current) => (current + step + suggestions.length) % suggestions.length)

  const keys: Record<string, () => void> = {
    ArrowDown: () => move(1),
    ArrowUp: () => move(-1),
    Enter: () => pick(suggestions[highlighted]),
    Tab: () => pick(suggestions[highlighted]),
    Escape: close,
  }

  return {
    suggestions,
    highlighted,
    highlight: setHighlighted,
    update: (text, caret) => {
      const typed = findMentionQuery(text, caret, personas)
      show(typed && { typed })
    },
    toggle: () => show(list ? null : { typed: null }),
    close,
    pick,
    onKeyDown: (event) => {
      const action = keys[event.key]
      if (suggestions.length === 0 || !action) return false
      event.preventDefault()
      action()
      return true
    },
  }
}
