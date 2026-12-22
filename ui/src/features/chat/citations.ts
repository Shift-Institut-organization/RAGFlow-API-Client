import type { ChatTexts } from "@/features/chat/texts"
import type { Reference } from "@/lib/api"

const sortedUnique = (pages: number[]) => [...new Set(pages)].sort((a, b) => a - b)

/** Large PDFs are split into parts for RAGFlow: "report_p021-040.pdf" has the pages 21 to 40. */
export function partOf(document: string): { first: number; last: number } | null {
  const match = /_p(\d{3,})-(\d{3,})\.pdf$/i.exec(document)
  return match && { first: Number(match[1]), last: Number(match[2]) }
}

/** RAGFlow counts the pages of a part from 1. */
export function originalPages(document: string, pages: number[]): number[] {
  const offset = (partOf(document)?.first ?? 1) - 1
  return pages.map((page) => page + offset)
}

/** "2020_11_19_texte_214_p021-040.pdf" -> "2020 11 19 texte 214" */
export function documentTitle(document: string): string {
  return document
    .replace(/_p\d{3,}-\d{3,}(?=\.pdf$)/i, "")
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[_\s]+/g, " ")
    .trim()
}

type PageTexts = Pick<ChatTexts, "onePage" | "severalPages">

/** [16, 17] -> "p. 16–17", [3, 7] -> "pp. 3, 7" */
export function formatPages(pages: number[], t: PageTexts): string {
  if (pages.length === 0) return ""
  const sorted = sortedUnique(pages)
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  if (first === last) return t.onePage(String(first))
  const contiguous = last - first === sorted.length - 1
  return contiguous ? t.onePage(`${first}–${last}`) : t.severalPages(sorted.join(", "))
}

export interface CitedDocument {
  document: string
  pages: number[]
}

/** Each cited document once, with all its cited pages in order. */
export function citedDocuments(references: Record<string, Reference>): CitedDocument[] {
  const pagesByDocument = new Map<string, number[]>()
  for (const { document, pages } of Object.values(references)) {
    pagesByDocument.set(document, [...(pagesByDocument.get(document) ?? []), ...pages])
  }
  return [...pagesByDocument].map(([document, pages]) => ({ document, pages: sortedUnique(pages) }))
}
