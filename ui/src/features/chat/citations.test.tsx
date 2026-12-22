import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { CitationGroup } from "@/features/chat/CitationGroup"
import { documentTitle, formatPages } from "@/features/chat/citations"
import { SourcesRow } from "@/features/chat/SourcesRow"
import { chatTexts } from "@/features/chat/texts"
import type { Reference } from "@/lib/api"
import { USER_COLOR } from "@/lib/personas"

const reference = (document: string, pages: number[]): Reference => ({ document, pages, passage: "", similarity: null })

describe("formatPages", () => {
  it.each([
    [[], ""],
    [[4], "p. 4"],
    [[17, 16], "p. 16–17"],
    [[7, 3], "pp. 3, 7"],
    [[5, 5], "p. 5"],
  ])("%j becomes %j", (pages, expected) => {
    expect(formatPages(pages, chatTexts.en)).toBe(expected)
  })

  it("uses the German abbreviation", () => {
    expect(formatPages([3, 7], chatTexts.de)).toBe("S. 3, 7")
  })
})

describe("documentTitle", () => {
  it("removes the file ending and underscores", () => {
    expect(documentTitle("2020_annual__report.pdf")).toBe("2020 annual report")
  })
})

describe("CitationGroup", () => {
  it("links to the cited page and counts from 1", () => {
    render(
      <CitationGroup ids={[0]} references={{ "0": reference("report.pdf", [3]) }} project="demo" color={USER_COLOR} />,
    )
    expect(screen.getByRole("link", { name: "1" })).toHaveAttribute(
      "href",
      "/api/projects/demo/sources/report.pdf#page=3",
    )
  })

  it("shows a missing source as unavailable instead of crashing", () => {
    render(<CitationGroup ids={[4]} references={{}} project="demo" color={USER_COLOR} />)
    expect(screen.getByTitle("Source not available")).toHaveTextContent("5")
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })
})

describe("SourcesRow", () => {
  it("shows each document once with all its pages", () => {
    const references = { "0": reference("report.pdf", [7]), "1": reference("report.pdf", [3]) }
    render(<SourcesRow references={references} project="demo" color={USER_COLOR} />)
    expect(screen.getAllByRole("link")).toHaveLength(1)
    expect(screen.getByRole("link")).toHaveTextContent("pp. 3, 7")
  })
})
