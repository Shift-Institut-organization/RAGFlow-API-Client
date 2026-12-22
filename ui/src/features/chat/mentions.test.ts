import { describe, expect, it } from "vitest"

import {
  extractMentions,
  findMentionQuery,
  hasTextBesidesMentions,
  insertAt,
  insertMention,
  suggestPersonas,
} from "@/features/chat/mentions"
import { makePersonaViews } from "@/test/factories"

const personas = makePersonaViews("Sandra Keller", "Martin Albrecht", "Dr. Thomas Weigand")
const [sandra] = personas

describe("extractMentions", () => {
  it("returns personas in the order they are tagged", () => {
    expect(extractMentions("@Martin Albrecht and @Sandra Keller, agree?", personas)).toEqual([
      "martin_albrecht",
      "sandra_keller",
    ])
  })

  it("does not mix up names that start the same", () => {
    const similar = makePersonaViews("Anna", "Anna Meier")
    expect(extractMentions("@Anna Meier why?", similar)).toEqual(["anna_meier"])
    expect(extractMentions("@Anna Meier and @Anna", similar)).toEqual(["anna_meier", "anna"])
  })

  it("ignores names without @", () => {
    expect(extractMentions("What did Sandra Keller say?", personas)).toEqual([])
  })
})

describe("hasTextBesidesMentions", () => {
  it.each([
    ["", false],
    ["@Sandra Keller, @Martin Albrecht: ", false],
    ["@Sandra Keller why?", true],
    ["@Sandra", true],
  ])("%j: %s", (text, expected) => {
    expect(hasTextBesidesMentions(text, personas)).toBe(expected)
  })
})

describe("findMentionQuery", () => {
  it.each([
    ["@", { start: 0, query: "" }],
    ["Hi @san", { start: 3, query: "san" }],
    ["@Dr. Tho", { start: 0, query: "Dr. Tho" }],
    ["@dr. nobody", null],
    ["mail@san", null],
    ["Hi\n@san", { start: 3, query: "san" }],
    ["no tag", null],
  ])("%j", (text, expected) => {
    expect(findMentionQuery(text, text.length, personas)).toEqual(expected)
  })

  it("looks only at the text before the caret", () => {
    expect(findMentionQuery("@san and more", 4, personas)).toEqual({ start: 0, query: "san" })
  })
})

describe("suggestPersonas", () => {
  it("leaves out personas that are already tagged", () => {
    expect(suggestPersonas("", "@Sandra Keller @", personas).map((p) => p.key)).toEqual([
      "martin_albrecht",
      "dr_thomas_weigand",
    ])
  })
})

describe("insertMention", () => {
  it("replaces what was typed of the tag", () => {
    expect(insertMention("Hi @san, ok?", { start: 3, end: 7 }, sandra, personas)).toEqual({ text: "Hi @Sandra Keller , ok?", caret: 18 })
  })

  it("adds a space before the tag if needed", () => {
    expect(insertMention("Hi", { start: 2, end: 2 }, sandra, personas)).toEqual({ text: "Hi @Sandra Keller ", caret: 18 })
  })

  it("does not tag a persona twice", () => {
    expect(insertMention("@Sandra Keller ", { start: 15, end: 15 }, sandra, personas)).toEqual({ text: "@Sandra Keller ", caret: 15 })
  })
})

describe("insertAt", () => {
  it("adds a space before the @ if needed", () => {
    expect(insertAt("Hi", 2)).toEqual({ text: "Hi @", caret: 4 })
    expect(insertAt("", 0)).toEqual({ text: "@", caret: 1 })
  })
})
