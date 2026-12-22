import { describe, expect, it } from "vitest"

import { DEFAULT_SETTINGS, parseSettings } from "@/lib/settings"

describe("parseSettings", () => {
  it("reads saved settings", () => {
    const settings = { language: "de", theme: "dark" }
    expect(parseSettings(JSON.stringify(settings))).toEqual(settings)
  })

  it("keeps the language of settings saved before there were themes", () => {
    expect(parseSettings('{"language":"de"}')).toEqual({ language: "de", theme: "auto" })
  })

  it.each([null, "", "not json", "null", "[]", "{}", '{"language":"fr","theme":1}'])("falls back to the default for %j", (saved) => {
    expect(parseSettings(saved)).toEqual(DEFAULT_SETTINGS)
  })
})
