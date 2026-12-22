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

const tag = (persona: PersonaView) => `@${persona.name}`
const needsSpaceAfter = (text: string) => text.length > 0 && !/\s$/.test(text)

/** Personas tagged with "@Name" in the text, in order of first appearance. */
export function extractMentions(text: string, personas: PersonaView[]): string[] {
  return personas
    .map((p) => ({ key: p.key, position: text.indexOf(tag(p)) }))
    .filter((mention) => mention.position >= 0)
    .sort((a, b) => a.position - b.position)
    .map((mention) => mention.key)
}

/** Tags are removed before the text reaches a persona, so a message with only tags has nothing to send. */
export function hasTextBesidesMentions(text: string, personas: PersonaView[]): boolean {
  const rest = personas.reduce((result, p) => result.split(tag(p)).join(""), text)
  return /[^\s,;:]/.test(rest)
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
export function insertMention(text: string, start: number, end: number, persona: PersonaView): TextEdit {
  const before = text.slice(0, start)
  const alreadyTagged = text.includes(tag(persona))
  const insert = alreadyTagged ? "" : `${needsSpaceAfter(before) ? " " : ""}${tag(persona)} `
  return { text: before + insert + text.slice(end), caret: before.length + insert.length }
}

/** Starts a new tag at the caret. */
export function insertAt(text: string, caret: number): TextEdit {
  const before = text.slice(0, caret)
  const insert = needsSpaceAfter(before) ? " @" : "@"
  return { text: before + insert + text.slice(caret), caret: caret + insert.length }
}
