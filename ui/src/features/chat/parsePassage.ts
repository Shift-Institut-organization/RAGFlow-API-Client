export type PassageBlock = { type: "text"; text: string } | { type: "table"; rows: string[][] }

const TABLE = /(<table[\s\S]*?(?:<\/table>|$))/i

/** Splits the raw text of a PDF passage into paragraphs and tables. */
export function parsePassage(passage: string): PassageBlock[] {
  return passage.split(TABLE).flatMap((part): PassageBlock[] => {
    if (!TABLE.test(part)) return joinLines(part).map((text) => ({ type: "text", text }))
    const rows = parseTable(part)
    return rows.length > 0 ? [{ type: "table", rows }] : []
  })
}

/** A line that starts in lower case continues the one before, unless that one is a finished sentence. */
function joinLines(text: string): string[] {
  const paragraphs: string[] = []
  for (const line of text.split("\n").map((l) => l.replace(/\s+/g, " ").trim())) {
    if (!line) continue
    const previous = paragraphs[paragraphs.length - 1]
    if (previous && /^\p{Ll}/u.test(line) && !/[.:!?]$/.test(previous)) {
      paragraphs[paragraphs.length - 1] = `${previous} ${line}`
    } else {
      paragraphs.push(line)
    }
  }
  return paragraphs
}

/** Only the text of the cells is used, so nothing from the document can run in the page. */
function parseTable(html: string): string[][] {
  const table = new DOMParser().parseFromString(html, "text/html")
  return [...table.querySelectorAll("tr")]
    .map((row) => [...row.querySelectorAll("td, th")].map((cell) => (cell.textContent ?? "").trim()))
    .filter((cells) => cells.some((cell) => cell !== ""))
}
