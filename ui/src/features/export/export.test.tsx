import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import App from "@/App"
import { api, type ExportResult } from "@/lib/api"
import { deferred } from "@/test/deferred"
import { makeMessage, makePersona, makeProject, makeSession } from "@/test/factories"

const report: ExportResult = { path: "C:/reports/report.md", markdown: "# Summary of the talk" }

beforeEach(() => {
  vi.spyOn(api, "projects").mockResolvedValue([makeProject("demo")])
  vi.spyOn(api, "personas").mockResolvedValue([makePersona("Sandra Keller")])
  vi.spyOn(api, "sessions").mockResolvedValue([])
  vi.spyOn(api, "session").mockResolvedValue(makeSession({ messages: [makeMessage()] }))
  window.location.hash = "#/demo/session-1"
})

async function clickExport() {
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole("button", { name: "Export" }))
  return user
}

describe("conversation report", () => {
  it("is not available for an empty conversation", async () => {
    vi.spyOn(api, "session").mockResolvedValue(makeSession())
    render(<App />)
    expect(await screen.findByRole("button", { name: "Export" })).toBeDisabled()
  })

  it("shows the report when it is ready", async () => {
    const answer = deferred<ExportResult>()
    vi.spyOn(api, "exportSession").mockReturnValue(answer.promise)
    await clickExport()
    expect(screen.getByText("Generating report…")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Open .md file" })).toBeDisabled()

    await act(async () => answer.resolve(report))
    expect(screen.getByRole("heading", { name: "Summary of the talk" })).toBeInTheDocument()
    expect(screen.getByText("C:/reports/report.md")).toBeInTheDocument()
  })

  it("closes and says why when it fails", async () => {
    vi.spyOn(api, "exportSession").mockRejectedValue(new Error("Disk full"))
    await clickExport()
    expect(await screen.findByText("The report could not be created")).toBeInTheDocument()
    expect(screen.getByText("Disk full")).toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })

  it("opens the file and its folder", async () => {
    vi.spyOn(api, "exportSession").mockResolvedValue(report)
    const open = vi.spyOn(api, "openExport").mockResolvedValue({ path: report.path })
    const reveal = vi.spyOn(api, "revealExport").mockRejectedValue(new Error("No file manager"))
    const user = await clickExport()

    await user.click(await screen.findByRole("button", { name: "Open .md file" }))
    expect(open).toHaveBeenCalledExactlyOnceWith("demo", "session-1")

    await user.click(screen.getByRole("button", { name: "Show in folder" }))
    expect(reveal).toHaveBeenCalledOnce()
    expect(await screen.findByText("The report could not be opened")).toBeInTheDocument()
  })
})
