import { useState, type KeyboardEvent } from "react"

import { findMentionQuery, suggestPersonas, type MentionQuery } from "@/features/chat/mentions"
import type { PersonaView } from "@/lib/personas"

interface MentionSuggestions {
  suggestions: PersonaView[]
  highlighted: number
  highlight: (index: number) => void
  /** Opens or closes the list, depending on whether the caret is in a tag. */
  update: (text: string, caret: number) => void
  close: () => void
  pick: (persona: PersonaView) => void
  /** Returns true if the key was used for the list. */
  onKeyDown: (event: KeyboardEvent) => boolean
}

/** Suggestions while a tag is typed. `onPick` gets the persona and what was typed of the tag. */
export function useMentionSuggestions(
  text: string,
  personas: PersonaView[],
  onPick: (persona: PersonaView, mention: MentionQuery) => void,
): MentionSuggestions {
  const [mention, setMention] = useState<MentionQuery | null>(null)
  const [highlighted, setHighlighted] = useState(0)
  const suggestions = mention ? suggestPersonas(mention.query, text, personas) : []

  const close = () => setMention(null)
  const pick = (persona: PersonaView) => {
    if (mention) onPick(persona, mention)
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
    update: (nextText, caret) => {
      setMention(findMentionQuery(nextText, caret, personas))
      setHighlighted(0)
    },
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
