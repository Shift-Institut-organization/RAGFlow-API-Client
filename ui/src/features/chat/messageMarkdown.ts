import { replaceMentions } from "@/features/chat/mentions"
import type { ChatMessage } from "@/lib/api"
import type { PersonaView } from "@/lib/personas"

const CITATION_PREFIX = "#cite-"
const MENTION_PREFIX = "#mention-"
/** Lists, headings, quotes, tables and code only work at the start of a line. */
const STARTS_WITH_BLOCK = /^\s*([-*+] |\d+[.)] |#|>|\||```)/

/** Adjacent citations like "[ID:0][ID:1]" become one link "#cite-0,1". */
function linkCitations(text: string): string {
  return text.replace(/\[ID:\d+\](?:\s*\[ID:\d+\])*/g, (group) => {
    const ids = [...group.matchAll(/\[ID:(\d+)\]/g)].map((match) => match[1])
    return `[cite](${CITATION_PREFIX}${ids.join(",")})`
  })
}

/** Markdown of a message, with tags and citations as special links that `parseLink` recognizes. */
export function toMarkdown(message: ChatMessage, personas: PersonaView[]): string {
  const text = linkCitations(message.content)
  if (message.role !== "user") return text
  const link = (p: PersonaView) => `[@${p.name}](${MENTION_PREFIX}${p.key})`
  const recipient = personas.find((p) => p.key === message.to)
  // Messages from before there was exactly one recipient have their tags in the text
  if (!recipient) return replaceMentions(text, personas, link)
  return link(recipient) + (STARTS_WITH_BLOCK.test(text) ? "\n\n" : " ") + text
}

export type MessageLink =
  | { type: "citations"; ids: number[] }
  | { type: "mention"; persona: string }
  | { type: "external" }

export function parseLink(href = ""): MessageLink {
  if (href.startsWith(CITATION_PREFIX)) {
    return { type: "citations", ids: href.slice(CITATION_PREFIX.length).split(",").map(Number) }
  }
  if (href.startsWith(MENTION_PREFIX)) return { type: "mention", persona: href.slice(MENTION_PREFIX.length) }
  return { type: "external" }
}
