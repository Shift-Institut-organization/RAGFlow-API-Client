import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import App from "@/App"
import { parseReportHash, reportHash } from "@/features/export/reportLink"
import { api, type ReportSummary } from "@/lib/api"
import { deferred } from "@/test/deferred"
import { makeMessage, makePersona, makeProject, makeSession } from "@/test/factories"

const message = makeMessage({ timestamp: "2026-01-15T10:00:00.000Z" })
const older: ReportSummary = { id: "older", created_at: "2026-01-15T09:00:00.000Z" }
const newer: ReportSummary = { id: "newer", created_at: "2026-01-15T11:00:00.000Z" }

beforeEach(() => {
  vi.spyOn(api, "projects").mockResolvedValue([makeProject("demo")])
  vi.spyOn(api, "personas").mockResolvedValue([makePersona("Sandra Keller")])
  vi.spyOn(api, "sessions").mockResolvedValue([])
  vi.spyOn(api, "session").mockResolvedValue(makeSession({ messages: [message] }))
  vi.spyOn(api, "reports").mockResolvedValue([])
  window.location.hash = "#/demo/session-1"
})

const exportButton = () => screen.findByRole("button", { name: "Export" })

describe("Export button", () => {
  it("is not available for an empty conversation", async () => {
    vi.spyOn(api, "session").mockResolvedValue(makeSession())
    render(<App />)
    expect(await exportButton()).toBeDisabled()
  })

  it("creates a report and shows it in the list", async () => {
    vi.spyOn(api, "reports").mockResolvedValue([older])
    const answer = deferred<ReportSummary>()
    vi.spyOn(api, "createReport").mockReturnValue(answer.promise)
    const user = userEvent.setup()
    render(<App />)
    expect(await screen.findByRole("button", { name: "Show 1 report" })).toBeInTheDocument()

    const button = await exportButton()
    await user.click(button)
    expect(button).toBeDisabled()
    await act(async () => answer.resolve(newer))
    const links = within(screen.getByRole("dialog")).getAllByRole("link", { name: /Report from/ })
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "#/demo/session-1/reports/newer",
      "#/demo/session-1/reports/older",
    ])
    // Nothing changed since, so there is nothing new to export
    expect(button).toBeDisabled()
  })

  it("says why when it fails", async () => {
    vi.spyOn(api, "createReport").mockRejectedValue(new Error("Disk full"))
    render(<App />)
    await userEvent.click(await exportButton())
    expect(await screen.findByText("The report could not be created")).toBeInTheDocument()
    expect(screen.getByText("Disk full")).toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(await exportButton()).toBeEnabled()
  })
})

describe("list of reports", () => {
  it("offers a download, and deletes after asking", async () => {
    vi.spyOn(api, "reports").mockResolvedValue([newer])
    const remove = vi.spyOn(api, "deleteReport").mockResolvedValue()
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole("button", { name: "Show 1 report" }))
    expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute(
      "href",
      "/api/projects/demo/sessions/session-1/reports/newer/download",
    )

    await user.click(screen.getByRole("button", { name: "Delete report" }))
    const question = await screen.findByRole("alertdialog")
    expect(remove).not.toHaveBeenCalled()
    await user.click(within(question).getByRole("button", { name: "Delete report" }))
    expect(remove).toHaveBeenCalledExactlyOnceWith("demo", "session-1", "newer")
    expect(await screen.findByText("There are no reports.")).toBeInTheDocument()
  })
})

describe("report page", () => {
  const link = { project: "my project", sessionId: "session-1", reportId: "newer" }

  it("shows the report instead of the chat", async () => {
    window.location.hash = reportHash(link)
    const load = vi.spyOn(api, "report").mockResolvedValue({ ...newer, markdown: "# Summary of the talk" })
    render(<App />)
    expect(await screen.findByRole("heading", { name: "Summary of the talk" })).toBeInTheDocument()
    expect(load.mock.calls[0].slice(0, 3)).toEqual(["my project", "session-1", "newer"])
    expect(screen.getByRole("link", { name: "Download" })).toBeInTheDocument()
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
  })

  it("says why it can't be opened", async () => {
    window.location.hash = reportHash(link)
    vi.spyOn(api, "report").mockRejectedValue(new Error("This report does not exist anymore."))
    render(<App />)
    expect(await screen.findByText("This report does not exist anymore.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument()
  })

  it("has its own address", () => {
    expect(parseReportHash(reportHash(link))).toEqual(link)
    expect(parseReportHash("#/demo/session-1")).toBeNull()
    expect(parseReportHash("#/50%/a/reports/b")).toBeNull()
  })
})
