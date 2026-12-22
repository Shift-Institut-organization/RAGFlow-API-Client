import type { ChatMessage } from "@/lib/api"
import { dayKey } from "@/lib/format"

const GROUP_WINDOW_MS = 5 * 60 * 1000

/** Messages of one author in a row, shown under one name. */
export interface MessageGroup {
  /** Id of the first message */
  id: string
  startsDay: boolean
  messages: ChatMessage[]
}

const isSameDay = (a: ChatMessage, b: ChatMessage) => dayKey(a.timestamp) === dayKey(b.timestamp)

function belongTogether(previous: ChatMessage, next: ChatMessage): boolean {
  const pause = new Date(next.timestamp).getTime() - new Date(previous.timestamp).getTime()
  return (
    previous.role === next.role &&
    previous.persona === next.persona &&
    pause < GROUP_WINDOW_MS &&
    isSameDay(previous, next)
  )
}

export function groupMessages(messages: ChatMessage[]): MessageGroup[] {
  const groups: MessageGroup[] = []
  let previous: ChatMessage | undefined
  for (const message of messages) {
    if (previous && belongTogether(previous, message)) {
      groups[groups.length - 1].messages.push(message)
    } else {
      groups.push({ id: message.id, startsDay: !previous || !isSameDay(previous, message), messages: [message] })
    }
    previous = message
  }
  return groups
}
