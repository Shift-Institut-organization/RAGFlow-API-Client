import { describe, expect, it } from "vitest"

import { chatReducer, type ChatAction, type Conversation } from "@/features/chat/chatState"
import type { ChatEvent } from "@/lib/api"
import { makeMessage, makeSession, makeSessionSummary } from "@/test/factories"

const received = (event: ChatEvent): ChatAction => ({ type: "received", event })
const reply = makeMessage({ id: "message-2", role: "assistant", persona: "sandra_keller" })

function conversationAfter(...actions: ChatAction[]): Conversation {
  const state = [{ type: "loaded", session: makeSession() } as const, ...actions].reduce(chatReducer, {
    status: "loading",
  })
  if (state.status !== "ready") throw new Error(`Expected a conversation, got "${state.status}"`)
  return state.conversation
}

describe("chatReducer", () => {
  it("makes the typing persona the active one", () => {
    const { typing, session } = conversationAfter(received({ type: "typing", persona: "martin_albrecht" }))
    expect(typing).toBe("martin_albrecht")
    expect(session.active_persona).toBe("martin_albrecht")
  })

  it("stops typing when the reply arrives", () => {
    const typing = received({ type: "typing", persona: "sandra_keller" })
    expect(conversationAfter(typing, received({ type: "message", message: makeMessage() })).typing).toBe("sandra_keller")

    const { typing: nobody, session } = conversationAfter(typing, received({ type: "message", message: reply }))
    expect(nobody).toBeNull()
    expect(session.messages).toEqual([reply])
  })

  it("collects errors of one round and clears them with the next message", () => {
    const error = received({ type: "error", persona: "sandra_keller", error: "Model not available" })
    const { notices } = conversationAfter(error, error)
    expect(new Set(notices.map((n) => n.id)).size).toBe(2)
    expect(conversationAfter(error, { type: "sendStarted" }).notices).toEqual([])
  })

  it("is busy from sending until the end, also if the last reply is missing", () => {
    const typing = received({ type: "typing", persona: "sandra_keller" })
    expect(conversationAfter({ type: "sendStarted" }).busy).toBe(true)
    expect(conversationAfter({ type: "sendStarted" }, typing, { type: "sendEnded" })).toMatchObject({
      busy: false,
      typing: null,
    })
  })

  it("takes over the title and keeps the messages when all is done", () => {
        const { session } = conversationAfter(
      received({ type: "message", message: reply }),
      received({ type: "done", session: { ...makeSessionSummary({ title: "New title" }), project: "demo", active_persona: "" } }),
    )
    expect(session.title).toBe("New title")
    expect(session.messages).toEqual([reply])
  })
})
