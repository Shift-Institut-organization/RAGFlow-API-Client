import { describe, expect, it } from "vitest"

import { parseLink, toMarkdown } from "@/features/chat/messageMarkdown"
import { makeMessage, makePersonaViews } from "@/test/factories"

const personas = makePersonaViews("Sandra Keller", "Dr. Thomas Weigand")

describe("toMarkdown", () => {
  it("joins citations that follow each other", () => {
    const message = makeMessage({ role: "assistant", content: "A [ID:0] [ID:12]. B [ID:3]." })
    expect(toMarkdown(message, personas)).toBe("A [cite](#cite-0,12). B [cite](#cite-3).")
  })

  it("links tags in messages of the user only", () => {
    const content = "@Dr. Thomas Weigand agree?"
    expect(toMarkdown(makeMessage({ content }), personas)).toBe(
      "[@Dr. Thomas Weigand](#mention-dr_thomas_weigand) agree?",
    )
    expect(toMarkdown(makeMessage({ role: "assistant", content }), personas)).toBe(content)
  })
})

it("links the longer of two names that start the same", () => {
  const similar = makePersonaViews("Anna", "Anna Meier")
  expect(toMarkdown(makeMessage({ content: "@Anna Meier" }), similar)).toBe("[@Anna Meier](#mention-anna_meier)")
})

describe("parseLink", () => {
  it.each([
    ["#cite-0,12", { type: "citations", ids: [0, 12] }],
    ["#mention-sandra_keller", { type: "mention", persona: "sandra_keller" }],
    ["https://example.com", { type: "external" }],
    [undefined, { type: "external" }],
  ])("%j", (href, link) => {
    expect(parseLink(href)).toEqual(link)
  })
})

it("puts the recipient in front of the message", () => {
  const [sandra] = makePersonaViews("Sandra Keller")
  const markdown = (content: string) => toMarkdown(makeMessage({ content, to: "sandra_keller" }), [sandra])
  expect(markdown("Why?")).toBe("[@Sandra Keller](#mention-sandra_keller) Why?")
  expect(markdown("- one\n- two")).toBe("[@Sandra Keller](#mention-sandra_keller)\n\n- one\n- two")
})
