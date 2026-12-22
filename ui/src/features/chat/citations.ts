import type { ChatTexts } from "@/features/chat/texts"
import type { Reference } from "@/lib/api"

const sortedUnique = (pages: number[]) => [...new Set(pages)].sort((a, b) => a - b)

/** "2020_11_19_texte_214.pdf" -> "2020 11 19 texte 214" */
export function documentTitle(document: string): string {
  return document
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
