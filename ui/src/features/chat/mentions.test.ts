import { describe, expect, it } from "vitest"

import {
  cutOut,
  findMentionQuery,
  hasTextBesidesMentions,
  isTagUnfinished,
  suggestPersonas,
  takeMention,
} from "@/features/chat/mentions"
import { makePersonaViews } from "@/test/factories"

const personas = makePersonaViews("Sandra Keller", "Martin Albrecht", "Dr. Thomas Weigand")
const similar = makePersonaViews("Anna", "Anna Meier")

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
  it("finds personas by a part of their name", () => {
    expect(suggestPersonas("KEL", personas).map((p) => p.key)).toEqual(["sandra_keller"])
    expect(suggestPersonas("", personas)).toHaveLength(3)
  })
})

describe("takeMention", () => {
  const take = (text: string, from = personas) => {
    const result = takeMention(text, text.length, from)
    return result && [result.text, result.persona.key]
  }

  it.each([
    ["@Martin Albrecht", ["", "martin_albrecht"]],
    ["@Martin Albrecht, agree?", ["agree?", "martin_albrecht"]],
    ["Hi @Martin Albrecht, agree?", ["Hi, agree?", "martin_albrecht"]],
    ["Do you @Martin Albrecht agree?", ["Do you agree?", "martin_albrecht"]],
    ["What did Sandra Keller say?", null],
  ])("%j", (text, expected) => {
    expect(take(text)).toEqual(expected)
  })

  it("keeps only the last of several personas", () => {
    expect(take("@Martin Albrecht and @Sandra Keller agree?")).toEqual(["and agree?", "sandra_keller"])
  })

  it("does not mix up names that start the same", () => {
    expect(take("@Anna Meier why?", similar)).toEqual(["why?", "anna_meier"])
    expect(take("@Anna why?", similar)).toEqual(["why?", "anna"])
  })
})

describe("isTagUnfinished", () => {
  it.each([
    ["@Ann", true],
    ["@Anna", true],
    ["@Anna M", true],
    ["@Anna w", false],
    ["@Anna Meier", false],
  ])("%j: %s", (text, expected) => {
    expect(isTagUnfinished(text, text.length, similar)).toBe(expected)
  })
})

describe("cutOut", () => {
  it("keeps the caret where it was in the text", () => {
    expect(cutOut("Hi @san, ok?", 3, 7, 7)).toEqual({ text: "Hi, ok?", caret: 2 })
    expect(cutOut("@san ok?", 0, 4, 8)).toEqual({ text: "ok?", caret: 3 })
  })
})
