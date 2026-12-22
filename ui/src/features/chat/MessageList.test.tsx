import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { TooltipProvider } from "@/components/ui/tooltip"
import { MessageList } from "@/features/chat/MessageList"
import type { ChatMessage } from "@/lib/api"
import { makeMessage, makePersonaViews } from "@/test/factories"

const personas = makePersonaViews("Sandra Keller", "Martin Albrecht")

const list = (messages: ChatMessage[], typing: string | null = null) => (
  <TooltipProvider>
    <MessageList project="demo" messages={messages} personas={personas} typing={typing} notices={[]} />
  </TooltipProvider>
)

const at = (id: string, time: string, overrides: Partial<ChatMessage> = {}) =>
  makeMessage({ id, content: `Text ${id}`, timestamp: `2026-01-15T${time}:00.000Z`, ...overrides })

const sandra = { role: "assistant", persona: "sandra_keller" } as const

describe("message groups", () => {
  it("shows the author once for messages in a row", () => {
    render(list([at("1", "10:00"), at("2", "10:04")]))
    expect(screen.getAllByText("You")).toHaveLength(1)
  })

  it("shows the author again after a break or another author", () => {
    render(list([at("1", "10:00"), at("2", "10:05"), at("3", "10:06", sandra), at("4", "10:07")]))
    expect(screen.getAllByText("You")).toHaveLength(3)
    expect(screen.getAllByText("Sandra Keller")).toHaveLength(1)
  })

  it("separates days", () => {
    render(list([at("1", "10:00"), makeMessage({ id: "2", timestamp: "2026-01-17T10:00:00.000Z" })]))
    expect(screen.getByText(/15 January|January 15/)).toBeInTheDocument()
    expect(screen.getByText(/17 January|January 17/)).toBeInTheDocument()
  })

  it("shows a persona that no longer exists by its key", () => {
    render(list([at("1", "10:00", { role: "assistant", persona: "old_persona" })]))
    expect(screen.getByText("old_persona")).toBeInTheDocument()
  })
})

describe("message text", () => {
  it("highlights tags and turns citations into sources", () => {
    const references = { "0": { document: "report.pdf", pages: [3], passage: "", similarity: null } }
    render(
      list([
        at("1", "10:00", { content: "@Sandra Keller agree?" }),
        at("2", "10:01", { ...sandra, content: "Yes [ID:0][ID:4].", references }),
      ]),
    )
    expect(screen.getByText("@Sandra Keller")).toHaveAttribute(
      "style",
      expect.stringContaining(personas[0].color.fg),
    )
    expect(screen.getByRole("link", { name: "1" })).toHaveAttribute("href", expect.stringContaining("report.pdf"))
    expect(screen.getByTitle("Source not available")).toHaveTextContent("5")
  })

  it("opens links from answers in a new tab", () => {
    render(list([at("1", "10:00", { ...sandra, content: "[site](https://example.com)" })]))
    expect(screen.getByRole("link", { name: "site" })).toHaveAttribute("target", "_blank")
  })
})

describe("scrolling", () => {
  /** The simulated browser has no layout, so the sizes are set by hand. */
  function renderScrollable(scrollHeight: number) {
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(scrollHeight)
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400)
    const { container, rerender } = render(list([at("1", "10:00")]))
    const area = container.querySelector(".overflow-y-auto")
    if (!area) throw new Error("No scrolling area found")
    const addMessage = () => {
      vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(scrollHeight + 200)
      rerender(list([at("1", "10:00"), at("2", "10:01")]))
    }
    return { area, addMessage }
  }

  it("starts at the end and follows new messages", () => {
    const { area, addMessage } = renderScrollable(1000)
    expect(area.scrollTop).toBe(1000)
    addMessage()
    expect(area.scrollTop).toBe(1200)
  })

  it("stays in place while the user reads older messages", () => {
    const { area, addMessage } = renderScrollable(1000)
    area.scrollTop = 100
    fireEvent.scroll(area)
    addMessage()
    expect(area.scrollTop).toBe(100)
  })
})
