import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import App from "@/App"
import { api } from "@/lib/api"
import { makePersona, makeProject, makeSession, makeSessionSummary } from "@/test/factories"

beforeEach(() => {
  vi.spyOn(api, "projects").mockResolvedValue([makeProject("alpha")])
  vi.spyOn(api, "personas").mockResolvedValue([makePersona("Sandra Keller")])
  vi.spyOn(api, "sessions").mockResolvedValue([makeSessionSummary()])
  vi.spyOn(api, "session").mockResolvedValue(makeSession())
})

const setBrowserLanguages = (...languages: string[]) =>
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages)

describe("appearance", () => {
  it("switches between light and dark", async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(document.documentElement).not.toHaveClass("dark")

    await user.click(await screen.findByRole("button", { name: "Settings" }))
    await user.click(screen.getByRole("radio", { name: "Dark" }))
    expect(document.documentElement).toHaveClass("dark")

    await user.click(screen.getByRole("radio", { name: "Light" }))
    expect(document.documentElement).not.toHaveClass("dark")
  })
})

describe("language", () => {
  it("follows the browser", async () => {
    setBrowserLanguages("de-DE")
    render(<App />)
    expect(await screen.findByText("1 Personas sind bereit", { exact: false })).toBeInTheDocument()
    expect(document.documentElement).toHaveAttribute("lang", "de")
  })

  it("changes immediately, is saved, and can go back to the browser default", async () => {
    setBrowserLanguages("en-US")
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole("button", { name: "Settings" }))
    expect(screen.getByRole("radio", { name: "Browser default (English)" })).toBeChecked()

    await user.click(screen.getByRole("radio", { name: "Deutsch" }))
    expect(screen.getByRole("dialog", { name: "Einstellungen" })).toBeInTheDocument()
    expect(localStorage.getItem("converser.settings")).toBe('{"language":"de","theme":"auto"}')

    await user.click(screen.getByRole("radio", { name: "Browser-Standard (English)" }))
    expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument()
  })

  it("keeps the open chat and a half-typed message", async () => {
    window.location.hash = "#/alpha/session-1"
    const user = userEvent.setup()
    render(<App />)
    await user.type(await screen.findByRole("textbox"), "Half a mess")

    await user.click(screen.getByRole("button", { name: "Settings" }))
    await user.click(screen.getByRole("radio", { name: "Deutsch" }))
    await user.click(screen.getByRole("button", { name: "Schließen" }))

    expect(screen.getByRole("textbox")).toHaveValue("Half a mess")
    expect(screen.getByRole("button", { name: "Senden" })).toBeEnabled()
    expect(api.session).toHaveBeenCalledOnce()
    expect(api.projects).toHaveBeenCalledOnce()
  })

  it("follows a change in another tab", async () => {
    render(<App />)
    await screen.findByRole("button", { name: "Settings" })
    localStorage.setItem("converser.settings", '{"language":"de"}')
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "converser.settings" }))
    })
    expect(screen.getByRole("button", { name: "Einstellungen" })).toBeInTheDocument()
  })
})
