import { describe, expect, it } from "vitest"

import { decoratePersonas, initials } from "@/lib/personas"
import { makePersona } from "@/test/factories"

describe("initials", () => {
  it.each([
    ["Sandra Keller", "SK"],
    ["Dr. Thomas Weigand", "TW"],
    ["Anna Maria Müller", "AM"],
    ["Karl-Heinz Özer", "KÖ"],
    ["Sandra Keller (Vorstand)", "SK"],
    ["Sandra", "SA"],
  ])("%s becomes %s", (name, expected) => {
    expect(initials(name)).toBe(expected)
  })
})

describe("decoratePersonas", () => {
  it("gives neighbouring personas different colors", () => {
    const [first, second] = decoratePersonas([makePersona("Sandra Keller"), makePersona("Martin Albrecht")])
    expect(first.color).not.toEqual(second.color)
  })

  it("starts over when there are more personas than colors", () => {
    const personas = decoratePersonas(Array.from({ length: 9 }, () => makePersona("Sandra Keller")))
    expect(personas[8].color).toEqual(personas[0].color)
  })
})
