import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { formatDay, formatRelative } from "@/lib/format"

const daysAgo = (days: number) => new Date(2026, 0, 15 - days, 12).toISOString()
const minutesAgo = (minutes: number) => new Date(2026, 0, 15, 12, -minutes).toISOString()

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 0, 15, 12))
})
afterEach(() => {
  vi.useRealTimers()
})

describe("formatDay", () => {
  it.each([
    [0, "Today", "Heute"],
    [1, "Yesterday", "Gestern"],
    [5, /10 January/, /10\. Januar/],
  ])("%i days ago", (days, english, german) => {
    expect(formatDay(daysAgo(days), "en-GB")).toMatch(english)
    expect(formatDay(daysAgo(days), "de-DE")).toMatch(german)
  })
})

describe("formatRelative", () => {
  it.each([
    [0, "now", "jetzt"],
    [5, /^5 min.* ago$/, /^vor 5 Min/],
    [120, /^2 h.* ago$/, /^vor 2 Std/],
    [60 * 24 * 30, "16/12/2025", "16.12.2025"],
  ])("%i minutes ago", (minutes, english, german) => {
    expect(formatRelative(minutesAgo(minutes), "en-GB")).toMatch(english)
    expect(formatRelative(minutesAgo(minutes), "de-DE")).toMatch(german)
  })

  it("does not show the future when the clocks differ", () => {
    expect(formatRelative(minutesAgo(-3), "en-GB")).toBe("now")
  })
})
