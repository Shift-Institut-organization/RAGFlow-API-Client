import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { CitationGroup } from "@/features/chat/CitationGroup"
import { documentTitle, formatPages, originalPages, partOf } from "@/features/chat/citations"
import { parsePassage } from "@/features/chat/parsePassage"
import { SourceCard } from "@/features/chat/SourceCard"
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

describe("parts of split PDFs", () => {
  it("shows the pages of the original document", () => {
    expect(originalPages("report_p021-040.pdf", [1, 5])).toEqual([21, 25])
    expect(originalPages("report.pdf", [5])).toEqual([5])
    expect(partOf("report.pdf")).toBeNull()
    expect(documentTitle("annual_report_p021-040.pdf")).toBe("annual report")
  })

  it("opens the part at its own page, and says which pages it has", () => {
    render(
      <SourceCard label={1} reference={reference("report_p021-040.pdf", [5])} project="demo" color={USER_COLOR} />,
    )
    expect(screen.getByText("· p. 25")).toBeInTheDocument()
    expect(screen.getByText("The PDF contains pages 21–40 of the document.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Open PDF" })).toHaveAttribute(
      "href",
      "/api/projects/demo/sources/report_p021-040.pdf#page=5",
    )
  })
})

describe("parsePassage", () => {
  it("keeps paragraphs and joins broken lines", () => {
    expect(parsePassage("Title\nA sentence that\ncontinues here.\n\nNext one.\nlist entry")).toEqual([
      { type: "text", text: "Title" },
      { type: "text", text: "A sentence that continues here." },
      { type: "text", text: "Next one." },
      { type: "text", text: "list entry" },
    ])
  })

  it("reads tables, also cut off ones", () => {
    expect(parsePassage("Before <table> <tr><td>A &amp; B</td><td >1</td></tr><tr><td></td></tr></table> After")).toEqual([
      { type: "text", text: "Before" },
      { type: "table", rows: [["A & B", "1"]] },
      { type: "text", text: "After" },
    ])
    expect(parsePassage("<table><tr><td>A</td><td>B")).toEqual([{ type: "table", rows: [["A", "B"]] }])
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
