import type { PersonaView } from "@/lib/personas"

/** A tag that is being typed: "@Dr. Tho" */
export interface MentionQuery {
  /** Position of the "@" */
  start: number
  query: string
}

export interface TextEdit {
  text: string
  caret: number
}

/** Id of an entry in the suggestion list, for `aria-activedescendant` of the message field. */
export const mentionOptionId = (listId: string, index: number) => `${listId}-${index}`

const tag = (persona: PersonaView) => `@${persona.name}`

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Replaces every tag in the text. */
export function replaceMentions(
  text: string,
  personas: PersonaView[],
  replacement: (persona: PersonaView, position: number) => string,
): string {
  if (personas.length === 0) return text
  // Longest names first, so "@Anna Meier" is not read as "@Anna"
  const byLength = [...personas].sort((a, b) => b.name.length - a.name.length)
  const pattern = new RegExp(byLength.map((p) => escapeRegExp(tag(p))).join("|"), "g")
  return text.replace(pattern, (match, position: number) => {
    const persona = byLength.find((p) => tag(p) === match)
    return persona ? replacement(persona, position) : match
  })
}

/** Tags only choose who answers, so a message with only tags has nothing to send. */
export function hasTextBesidesMentions(text: string, personas: PersonaView[]): boolean {
  return /[^\s,;:]/.test(replaceMentions(text, personas, () => ""))
}

/** The tag the caret is in, or null. */
export function findMentionQuery(text: string, caret: number, personas: PersonaView[]): MentionQuery | null {
  const match = /(?:^|\s)@([^\n@]{0,40})$/.exec(text.slice(0, caret))
  if (!match) return null
  const query = match[1]
  // Spaces are fine ("@Dr. Tho") as long as a name still starts like this
  if (/\s/.test(query) && !personas.some((p) => startsWith(p, query))) return null
  return { start: caret - query.length - 1, query }
}

const startsWith = (persona: PersonaView, query: string) => persona.name.toLowerCase().startsWith(query.toLowerCase())

/** True while the tag at the caret can still become a longer name: "@Anna" could become "@Anna Meier". */
export function isTagUnfinished(text: string, caret: number, personas: PersonaView[]): boolean {
  const mention = findMentionQuery(text, caret, personas)
  if (!mention) return false
  return personas.some((p) => p.name.length > mention.query.length && startsWith(p, mention.query))
}

/** Personas whose name or role contains the query. */
export function suggestPersonas(query: string, personas: PersonaView[]): PersonaView[] {
  const search = query.toLowerCase()
  return personas.filter((p) => p.name.toLowerCase().includes(search) || p.role.toLowerCase().includes(search))
}

/** Removes the text from `start` to `end`, and the space or comma that would be left over. */
export function cutOut(text: string, start: number, end: number, caret: number): TextEdit {
  let before = text.slice(0, start)
  let after = text.slice(end)
  if (!before.trim()) after = after.replace(/^[,:;]?\s*/, "")
  else if (/^[\s,.;:!?]/.test(after)) before = before.replace(/ $/, "")
  const next = before + after
  const fromEnd = text.length - Math.max(caret, end)
  return { text: next, caret: caret <= start ? Math.min(caret, before.length) : Math.max(0, next.length - fromEnd) }
}

/** Takes all tags out of the text. The last one decides who answers. Null if there is none. */
export function takeMention(
  text: string,
  caret: number,
  personas: PersonaView[],
): (TextEdit & { persona: PersonaView }) | null {
  const found: { persona: PersonaView; start: number }[] = []
  replaceMentions(text, personas, (persona, start) => {
    found.push({ persona, start })
    return ""
  })
  const last = found.pop()
  if (!last) return null
  const { persona, start } = last
  const rest = cutOut(text, start, start + tag(persona).length, caret)
  const earlier = takeMention(rest.text, rest.caret, personas)
  return { ...(earlier ?? rest), persona }
}
