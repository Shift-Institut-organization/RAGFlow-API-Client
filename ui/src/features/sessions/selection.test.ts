import { describe, expect, it } from "vitest"

import { parseHash, resolveSelection, toHash } from "@/features/sessions/selection"
import { makeProject } from "@/test/factories"

describe("hash", () => {
  it.each([
    ["", { project: null, sessionId: null }],
    ["#/P%2BR", { project: "P+R", sessionId: null }],
    ["#/my%20project/session-1", { project: "my project", sessionId: "session-1" }],
  ])("%j can be read and written", (hash, selection) => {
    expect(parseHash(hash)).toEqual(selection)
    expect(toHash(selection)).toBe(hash)
  })
})

it("ignores a broken hash", () => {
  expect(parseHash("#/50%")).toEqual({ project: null, sessionId: null })
})

describe("resolveSelection", () => {
  const projects = [makeProject("draft", { ready: false }), makeProject("alpha"), makeProject("beta")]

  it("keeps a project that is ready", () => {
    const selection = { project: "beta", sessionId: "session-1" }
    expect(resolveSelection(selection, projects)).toBe(selection)
  })

  it.each(["draft", "deleted", null])("replaces %j with the first ready project", (project) => {
    expect(resolveSelection({ project, sessionId: "session-1" }, projects)).toEqual({
      project: "alpha",
      sessionId: null,
    })
  })

  it("selects nothing if no project is ready", () => {
    expect(resolveSelection({ project: null, sessionId: null }, [])).toEqual({ project: null, sessionId: null })
  })
})
