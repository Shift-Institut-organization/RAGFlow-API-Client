import type { ChatEvent, Session } from "@/lib/api"

/** A persona that could not reply. */
export interface Notice {
  id: string
  persona?: string
  error: string
}

export interface Conversation {
  session: Session
  /** Key of the persona that is answering now */
  typing: string | null
  /** Errors of the current round */
  notices: Notice[]
  /** True from sending until all personas have answered */
  busy: boolean
}

export type ChatState =
  | { status: "loading" }
  | { status: "error"; reason: string }
  | { status: "ready"; conversation: Conversation }

type LoadAction =
  | { type: "loadStarted" }
  | { type: "loadFailed"; reason: string }
  | { type: "loaded"; session: Session }

type ConversationAction =
  | { type: "sendStarted" }
  | { type: "sendEnded" }
  | { type: "received"; event: ChatEvent }

export type ChatAction = LoadAction | ConversationAction

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "loadStarted":
      return { status: "loading" }
    case "loadFailed":
      return { status: "error", reason: action.reason }
    case "loaded":
      return { status: "ready", conversation: { session: action.session, typing: null, notices: [], busy: false } }
    default:
      if (state.status !== "ready") return state
      return { status: "ready", conversation: updateConversation(state.conversation, action) }
  }
}

function updateConversation(conversation: Conversation, action: ConversationAction): Conversation {
  switch (action.type) {
    case "sendStarted":
      return { ...conversation, busy: true, notices: [] }
    case "sendEnded":
      return { ...conversation, busy: false, typing: null }
    case "received":
      return applyEvent(conversation, action.event)
  }
}

function applyEvent(conversation: Conversation, event: ChatEvent): Conversation {
  const { session, typing, notices } = conversation
  switch (event.type) {
    case "message":
      return {
        ...conversation,
        session: { ...session, messages: [...session.messages, event.message] },
        typing: event.message.role === "assistant" ? null : typing,
      }
    case "typing":
      return { ...conversation, session: { ...session, active_persona: event.persona }, typing: event.persona }
    case "error":
      return {
        ...conversation,
        typing: null,
        notices: [...notices, { id: `notice-${notices.length}`, persona: event.persona, error: event.error }],
      }
    case "done":
      return { ...conversation, session: { ...session, ...event.session } }
    default: {
      const unhandled: never = event // type error here = an event type is missing
      console.warn("Unhandled chat event", unhandled)
      return conversation
    }
  }
}
