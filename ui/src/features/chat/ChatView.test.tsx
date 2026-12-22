import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ChatView } from "@/features/chat/ChatView"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { api, type ChatEvent, type Session } from "@/lib/api"
import { decoratePersonas } from "@/lib/personas"
import { deferred } from "@/test/deferred"
import { makeMessage, makePersona, makePersonaViews, makeSession } from "@/test/factories"

const personas = makePersonaViews("Sandra Keller", "Martin Albrecht")

function renderChat(people = personas) {
  const onSessionChanged = vi.fn()
  render(
    <TooltipProvider>
      <ChatView project="demo" sessionId="session-1" personas={people} onSessionChanged={onSessionChanged} exportButton={() => null} />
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
  vi.spyOn(api, "sendMessage").mockImplementation((_project, _id, _content, _persona, onEvent) => {
    emit = onEvent
    return stream.promise
  })
  const { user, onSessionChanged } = renderChat()
  await user.type(await screen.findByRole("textbox"), "Hello{Enter}")
  return {
    user,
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

  it("shows when a persona can't reply", async () => {
    const chat = await sendHello()
    chat.receive({ type: "message", message: makeMessage() })
    chat.receive({ type: "error", persona: "sandra_keller", error: "Model not available" })
    expect(screen.getByText("Sandra Keller could not reply")).toBeInTheDocument()
    expect(screen.getByText("Model not available")).toBeInTheDocument()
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

  it("offers a retry when the session can't be loaded", async () => {
    vi.spyOn(api, "session")
      .mockRejectedValueOnce(new Error("Backend not reachable"))
      .mockResolvedValue(makeSession({ messages: [makeMessage({ content: "What matters most?" })] }))
    const { user } = renderChat()
    expect(await screen.findByText("Backend not reachable")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByText("What matters most?")).toBeInTheDocument()
  })

  it("keeps the typed text when sending fails, also what was typed since", async () => {
    const chat = await sendHello()
    await chat.user.type(screen.getByRole("textbox"), "And more")
    await chat.fail("Backend not reachable")
    expect(screen.getByRole("textbox")).toHaveValue("Hello\nAnd more")
  })

  it("does not offer a message again that the backend already has", async () => {
    const chat = await sendHello()
    chat.receive({ type: "message", message: makeMessage() })
    await chat.fail("network error")
    expect(await screen.findByText("The connection was lost while the persona was answering")).toBeInTheDocument()
    expect(screen.getByRole("textbox")).toHaveValue("")
  })

  it("lets exactly one persona answer: the one clicked last", async () => {
    vi.spyOn(api, "session").mockResolvedValue(makeSession({ messages: [makeMessage()] }))
    const send = vi.spyOn(api, "sendMessage").mockResolvedValue()
    const { user } = renderChat()
    const field = await screen.findByRole("textbox")
    await user.click(screen.getByRole("button", { name: /Martin Albrecht/ }))
    await user.click(screen.getByRole("button", { name: /Sandra Keller/ }))
    await user.click(screen.getByRole("button", { name: /Martin Albrecht/ }))
    expect(field).toHaveValue("")
    expect(screen.getByRole("button", { pressed: true })).toHaveTextContent("Martin Albrecht")

    await user.keyboard("Agree?{Enter}")
    expect(send).toHaveBeenCalledExactlyOnceWith("demo", "session-1", "Agree?", "martin_albrecht", expect.any(Function))
  })

  it("shows age and role of the personas", async () => {
    vi.spyOn(api, "session").mockResolvedValue(makeSession({ messages: [makeMessage()] }))
    const ages = ["52", "38 & 36", "~45 Jahre", ""]
    const people = decoratePersonas(ages.map((age, i) => makePersona(`Person ${"ABCD"[i]}`, `Role ${i}`, age)))
    renderChat(people)
    await screen.findByRole("textbox")
    const cards = people.map((p) => screen.getByRole("button", { name: new RegExp(p.name) }).textContent)
    expect(cards[0]).toContain("52 years oldRole 0")
    expect(cards[1]).toContain("38 & 36 years old")
    expect(cards[2]).toContain("~45 JahreRole 2")
    expect(cards[3]).not.toContain("years")
  })
})
