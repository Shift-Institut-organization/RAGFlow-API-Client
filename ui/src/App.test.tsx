import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import App from "@/App"
import { api, type SessionSummary } from "@/lib/api"
import { deferred } from "@/test/deferred"
import { makePersona, makeProject, makeSession, makeSessionSummary } from "@/test/factories"

beforeEach(() => {
  vi.spyOn(api, "projects").mockResolvedValue([makeProject("alpha"), makeProject("beta")])
  vi.spyOn(api, "personas").mockResolvedValue([makePersona("Sandra Keller")])
  vi.spyOn(api, "sessions").mockImplementation(async (project) => [
    makeSessionSummary({ id: `${project}-1`, title: `Session of ${project}` }),
  ])
  vi.spyOn(api, "reports").mockResolvedValue([])
  vi.spyOn(api, "session").mockImplementation(async (project, id) =>
    makeSession({ id, project, title: `Session of ${project}` }),
  )
})

describe("App", () => {
  it("opens the first project that is ready", async () => {
    vi.spyOn(api, "projects").mockResolvedValue([makeProject("draft", { ready: false }), makeProject("beta")])
    render(<App />)
    expect(await screen.findByRole("heading", { name: "beta" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /draft/ })).toBeDisabled()
  })

  it("reopens the session from the address", async () => {
    window.location.hash = "#/beta/beta-1"
    render(<App />)
    expect(await screen.findByRole("heading", { name: "Session of beta" })).toBeInTheDocument()
  })

  it("creates and opens a new session", async () => {
    vi.spyOn(api, "createSession").mockResolvedValue(makeSession({ id: "new-1" }))
    render(<App />)
    await screen.findByText("Session of alpha")
    await userEvent.click(screen.getAllByRole("button", { name: "New session" })[0])
    expect(await screen.findByRole("textbox")).toBeInTheDocument()
    expect(window.location.hash).toBe("#/alpha/new-1")
  })

  it("says so when the projects can't be loaded", async () => {
    vi.spyOn(api, "projects").mockRejectedValue(new Error("Backend not reachable"))
    render(<App />)
    expect(await screen.findByText("Could not load projects")).toBeInTheDocument()
    expect(screen.getByText("Backend not reachable")).toBeInTheDocument()
  })

  it("ignores a late answer for the previous project", async () => {
    const lateAlpha = deferred<SessionSummary[]>()
    vi.spyOn(api, "sessions").mockImplementation((project) =>
      project === "alpha"
        ? lateAlpha.promise
        : Promise.resolve([makeSessionSummary({ id: "beta-1", title: "Session of beta" })]),
    )
    render(<App />)
    await screen.findByRole("heading", { name: "alpha" })
    await userEvent.click(screen.getByRole("button", { name: /beta/ }))
    await screen.findByText("Session of beta")

    await act(async () => lateAlpha.resolve([makeSessionSummary({ id: "alpha-1", title: "Session of alpha" })]))
    expect(screen.getByText("Session of beta")).toBeInTheDocument()
  })

  it("shows only the error of the current project", async () => {
    const lateAlpha = deferred<SessionSummary[]>()
    vi.spyOn(api, "sessions").mockImplementation((project) =>
      project === "alpha" ? lateAlpha.promise : Promise.resolve([]),
    )
    render(<App />)
    await screen.findByRole("heading", { name: "alpha" })
    await userEvent.click(screen.getByRole("button", { name: /beta/ }))

    await act(async () => lateAlpha.reject(new Error("Backend not reachable")))
    expect(screen.queryByText("Could not load sessions")).not.toBeInTheDocument()
  })

  it("deletes a session after asking, and closes it", async () => {
    window.location.hash = "#/alpha/alpha-1"
    const deleteSession = vi.spyOn(api, "deleteSession").mockResolvedValue()
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole("button", { name: 'Options for "Session of alpha"' }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete session" }))
    await user.click(await screen.findByRole("button", { name: "Cancel" }))
    expect(deleteSession).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: 'Options for "Session of alpha"' }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete session" }))
    vi.spyOn(api, "sessions").mockResolvedValue([])
    await user.click(await screen.findByRole("button", { name: "Delete session" }))
    expect(deleteSession).toHaveBeenCalledExactlyOnceWith("alpha", "alpha-1")
    expect(await screen.findByText("No sessions yet.")).toBeInTheDocument()
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
  })

  it("says why a session can't be deleted", async () => {
    vi.spyOn(api, "deleteSession").mockRejectedValue(new Error("A persona is still answering"))
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole("button", { name: 'Options for "Session of alpha"' }))
    await user.click(await screen.findByRole("menuitem", { name: "Delete session" }))
    await user.click(await screen.findByRole("button", { name: "Delete session" }))
    expect(await screen.findByText("A persona is still answering")).toBeInTheDocument()
    expect(screen.getByText("Session of alpha")).toBeInTheDocument()
  })
})
