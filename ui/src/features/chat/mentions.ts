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
const needsSpaceAfter = (text: string) => text.length > 0 && !/\s$/.test(text)

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Replaces every tag in the text. */
export function replaceMentions(
  text: string,
  personas: PersonaView[],
  replacement: (persona: PersonaView) => string,
): string {
  if (personas.length === 0) return text
  // Longest names first, so "@Anna Meier" is not read as "@Anna"
  const byLength = [...personas].sort((a, b) => b.name.length - a.name.length)
  const pattern = new RegExp(byLength.map((p) => escapeRegExp(tag(p))).join("|"), "g")
  return text.replace(pattern, (match) => {
    const persona = byLength.find((p) => tag(p) === match)
    return persona ? replacement(persona) : match
  })
}

/** Personas tagged with "@Name" in the text, in order of first appearance. */
export function extractMentions(text: string, personas: PersonaView[]): string[] {
  const keys = new Set<string>()
  replaceMentions(text, personas, (p) => {
    keys.add(p.key)
    return ""
  })
  return [...keys]
}

/** Tags are removed before the text reaches a persona, so a message with only tags has nothing to send. */
export function hasTextBesidesMentions(text: string, personas: PersonaView[]): boolean {
  return /[^\s,;:]/.test(replaceMentions(text, personas, () => ""))
}

/** The tag the caret is in, or null. */
export function findMentionQuery(text: string, caret: number, personas: PersonaView[]): MentionQuery | null {
  const match = /(?:^|\s)@([^\n@]{0,40})$/.exec(text.slice(0, caret))
  if (!match) return null
  const query = match[1]
  // Spaces are fine ("@Dr. Tho") as long as a name still starts like this
  const isName = personas.some((p) => p.name.toLowerCase().startsWith(query.toLowerCase()))
  if (/\s/.test(query) && !isName) return null
  return { start: caret - query.length - 1, query }
}

/** Personas whose name or role contains the query and who are not tagged yet. */
export function suggestPersonas(query: string, text: string, personas: PersonaView[]): PersonaView[] {
  const search = query.toLowerCase()
  const tagged = extractMentions(text, personas)
  return personas.filter(
    (p) => !tagged.includes(p.key) && (p.name.toLowerCase().includes(search) || p.role.toLowerCase().includes(search)),
  )
}

/** Replaces the text from `start` to `end` with a tag. Each persona can be tagged only once. */
export function insertMention(
  text: string,
  { start, end }: { start: number; end: number },
  persona: PersonaView,
  personas: PersonaView[],
): TextEdit {
  const before = text.slice(0, start)
  const alreadyTagged = extractMentions(text, personas).includes(persona.key)
  const insert = alreadyTagged ? "" : `${needsSpaceAfter(before) ? " " : ""}${tag(persona)} `
  return { text: before + insert + text.slice(end), caret: before.length + insert.length }
}

/** Starts a new tag at the caret. */
export function insertAt(text: string, caret: number): TextEdit {
  const before = text.slice(0, caret)
  const insert = needsSpaceAfter(before) ? " @" : "@"
  return { text: before + insert + text.slice(caret), caret: caret + insert.length }
}
