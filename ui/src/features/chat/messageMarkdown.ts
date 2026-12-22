import type { ChatMessage } from "@/lib/api"
import type { PersonaView } from "@/lib/personas"

const CITATION_PREFIX = "#cite-"
const MENTION_PREFIX = "#mention-"

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Adjacent citations like "[ID:0][ID:1]" become one link "#cite-0,1". */
function linkCitations(text: string): string {
  return text.replace(/\[ID:\d+\](?:\s*\[ID:\d+\])*/g, (group) => {
    const ids = [...group.matchAll(/\[ID:(\d+)\]/g)].map((match) => match[1])
    return `[cite](${CITATION_PREFIX}${ids.join(",")})`
  })
}

/** "@Name" becomes a link "#mention-<key>". */
function linkMentions(text: string, personas: PersonaView[]): string {
  // Longest names first so "@Sabine Meier" wins over a shorter overlapping name
  return [...personas]
    .sort((a, b) => b.name.length - a.name.length)
    .reduce(
      (result, p) =>
        result.replace(new RegExp(`@${escapeRegExp(p.name)}`, "g"), `[@${p.name}](${MENTION_PREFIX}${p.key})`),
      text,
    )
}

/** Markdown of a message, with tags and citations as special links that `parseLink` recognizes. */
export function toMarkdown(message: ChatMessage, personas: PersonaView[]): string {
  const text = linkCitations(message.content)
  return message.role === "user" ? linkMentions(text, personas) : text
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
