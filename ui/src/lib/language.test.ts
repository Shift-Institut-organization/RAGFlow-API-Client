import { describe, expect, it } from "vitest"

import { resolveLanguage, resolveLocale } from "@/lib/language"

describe("resolveLanguage", () => {
  it.each([
    [["de-DE", "en"], "de"],
    [["en-US", "de"], "en"],
    [["fr-FR", "de-AT", "en"], "de"],
    [["fr-FR", "es"], "en"],
    [[], "en"],
  ])("browser languages %j give %s", (browserLanguages, expected) => {
    expect(resolveLanguage("auto", browserLanguages)).toBe(expected)
  })

  it("prefers the user's choice over the browser", () => {
    expect(resolveLanguage("en", ["de-DE"])).toBe("en")
  })
})

describe("resolveLocale", () => {
  it("keeps the browser's region if the language fits", () => {
    expect(resolveLocale("de", ["en-US", "de-AT"])).toBe("de-AT")
  })

  it("uses a default region otherwise", () => {
    expect(resolveLocale("en", ["de-DE"])).toBe("en-GB")
  })
})
