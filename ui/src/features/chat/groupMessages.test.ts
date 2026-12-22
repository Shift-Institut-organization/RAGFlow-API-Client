import { describe, expect, it } from "vitest"

import { groupMessages } from "@/features/chat/groupMessages"
import { makeMessage } from "@/test/factories"

const at = (id: string, day: number, hour: number, minute: number, persona?: string) =>
  makeMessage({
    id,
    persona,
    role: persona ? "assistant" : "user",
    timestamp: new Date(2026, 0, day, hour, minute).toISOString(),
  })

const summary = (...messages: Parameters<typeof groupMessages>[0]) =>
  groupMessages(messages).map((group) => [group.startsDay, group.messages.map((m) => m.id).join("")])

describe("groupMessages", () => {
  it("returns nothing for an empty chat", () => {
    expect(groupMessages([])).toEqual([])
  })

  it("measures the pause from the previous message, not from the first", () => {
    expect(summary(at("a", 15, 10, 0), at("b", 15, 10, 4), at("c", 15, 10, 8))).toEqual([[true, "abc"]])
  })

  it("starts a new group after five minutes", () => {
    expect(summary(at("a", 15, 10, 0), at("b", 15, 10, 5))).toEqual([
      [true, "a"],
      [false, "b"],
    ])
  })

  it("separates personas", () => {
    expect(summary(at("a", 15, 10, 0, "sandra_keller"), at("b", 15, 10, 1, "martin_albrecht"))).toEqual([
      [true, "a"],
      [false, "b"],
    ])
  })

  it("starts a new group at midnight", () => {
    expect(summary(at("a", 15, 23, 59), at("b", 16, 0, 1))).toEqual([
      [true, "a"],
      [true, "b"],
    ])
  })
})
