import { describe, expect, it } from "vitest"

import { DEFAULT_SETTINGS, parseSettings } from "@/lib/settings"

describe("parseSettings", () => {
  it("reads a saved language", () => {
    expect(parseSettings('{"language":"de"}')).toEqual({ language: "de" })
  })

  it.each([null, "", "not json", "null", "[]", "{}", '{"language":"fr"}'])("falls back to the default for %j", (saved) => {
    expect(parseSettings(saved)).toEqual(DEFAULT_SETTINGS)
  })
})
