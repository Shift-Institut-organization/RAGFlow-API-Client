import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ChatView } from "@/features/chat/ChatView"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { api, type ChatEvent, type Session } from "@/lib/api"
import { deferred } from "@/test/deferred"
import { makeMessage, makePersonaViews, makeSession } from "@/test/factories"

const personas = makePersonaViews("Sandra Keller", "Martin Albrecht")

function renderChat() {
  const onSessionChanged = vi.fn()
  render(
    <TooltipProvider>
      <ChatView project="demo" sessionId="session-1" personas={personas} onSessionChanged={onSessionChanged} />
      <Toaster />
    </TooltipProvider>,
  )
  return { onSessionChanged, user: userEvent.setup() }
}

/** Opens a chat and sends "Hello". The returned functions play the backend's part. */
async function sendHello(session: Session = makeSession()) {
  vi.spyOn(api, "session").mockResolvedValue(session)
  const stream = deferred<void>()
  let emit: (event: ChatEvent) => void = () => {}
  vi.spyOn(api, "sendMessage").mockImplementation((_project, _id, _content, _mentions, onEvent) => {
    emit = onEvent
    return stream.promise
  })
  const { user, onSessionChanged } = renderChat()
  await user.type(await screen.findByRole("textbox"), "Hello{Enter}")
  return {
    onSessionChanged,
    receive: (event: ChatEvent) => act(() => emit(event)),
    finish: () => act(async () => stream.resolve()),
    fail: (message: string) => act(async () => stream.reject(new Error(message))),
  }
}

describe("ChatView", () => {
  it("shows the messages of the session", async () => {
    vi.spyOn(api, "session").mockResolvedValue(
      makeSession({ messages: [makeMessage({ content: "What matters most?" })] }),
    )
    renderChat()
    expect(await screen.findByText("What matters most?")).toBeInTheDocument()
  })

  it("explains how to start when the session is empty", async () => {
    vi.spyOn(api, "session").mockResolvedValue(makeSession())
    renderChat()
    expect(await screen.findByRole("heading", { name: "Start the discussion" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Export" })).toBeDisabled()
  })

  it("shows who is typing until the answer arrives", async () => {
    const chat = await sendHello()
    chat.receive({ type: "message", message: makeMessage() })
    chat.receive({ type: "typing", persona: "martin_albrecht" })
    expect(screen.getByText(/is typing/)).toBeInTheDocument()

    chat.receive({
      type: "message",
      message: makeMessage({ id: "message-2", role: "assistant", persona: "martin_albrecht", content: "I agree." }),
    })
    expect(screen.getByText("I agree.")).toBeInTheDocument()
    expect(screen.queryByText(/is typing/)).not.toBeInTheDocument()
  })

  it("keeps going when one persona can't reply", async () => {
    const chat = await sendHello()
    chat.receive({ type: "message", message: makeMessage() })
    chat.receive({ type: "error", persona: "sandra_keller", error: "Model not available" })
    chat.receive({
      type: "message",
      message: makeMessage({ id: "message-2", role: "assistant", persona: "martin_albrecht", content: "I agree." }),
    })
    expect(screen.getByText("Sandra Keller could not reply")).toBeInTheDocument()
    expect(screen.getByText("Model not available")).toBeInTheDocument()
    expect(screen.getByText("I agree.")).toBeInTheDocument()
  })

  it("refreshes the session list when all answers are in", async () => {
    const chat = await sendHello()
    expect(chat.onSessionChanged).not.toHaveBeenCalled()
    await chat.finish()
    expect(chat.onSessionChanged).toHaveBeenCalledOnce()
  })

  it("shows why sending failed", async () => {
    const chat = await sendHello()
    await chat.fail("Backend not reachable")
    expect(await screen.findByText("Backend not reachable")).toBeInTheDocument()
  })
})

// it.fails: passes as long as the bug exists. After fixing the bug, change it to a normal `it`.
describe("ChatView known bugs", () => {
  it.fails("offers a retry when the session can't be loaded", async () => {
    vi.spyOn(api, "session").mockRejectedValue(new Error("Backend not reachable"))
    renderChat()
    await screen.findByText("Backend not reachable")
    expect(screen.getByRole("button", { name: /try again|retry/i })).toBeInTheDocument()
  })

  it.fails("keeps the typed text when sending fails", async () => {
    const chat = await sendHello()
    await chat.fail("Backend not reachable")
    expect(screen.getByRole("textbox")).toHaveValue("Hello")
  })
})
