import { ExternalLink, FileText } from "lucide-react"
import { useState } from "react"

import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { chatTexts, type ChatTexts } from "@/features/chat/texts"
import { sourceUrl, type Reference } from "@/lib/api"
import type { PersonaColor } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

/** "2020_11_19_texte_214_2020_personenbefoerderung_tb_3.pdf" -> "2020 11 19 texte 214 2020 personenbefoerderung tb 3" */
export function documentTitle(document: string): string {
  return document
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

type PageTexts = Pick<ChatTexts, "onePage" | "severalPages">

/** [16, 17] -> "p. 16–17", [3, 7] -> "pp. 3, 7" */
export function formatPages(pages: number[], t: PageTexts): string {
  if (pages.length === 0) return ""
  const sorted = [...new Set(pages)].sort((a, b) => a - b)
  if (sorted.length === 1) return t.onePage(String(sorted[0]))
  const contiguous = sorted.every((page, i) => i === 0 || page === sorted[i - 1] + 1)
  return contiguous ? t.onePage(`${sorted[0]}–${sorted[sorted.length - 1]}`) : t.severalPages(sorted.join(", "))
}

interface GroupProps {
  ids: number[]
  references: Record<string, Reference>
  project: string
  color: PersonaColor
}

/** Adjacent "[ID:0][ID:1]" citations, rendered as one compact group of chips. */
export function CitationGroup({ ids, references, project, color }: GroupProps) {
  return (
    <span className="mx-0.5 inline-flex gap-0.5 align-[1px]">
      {ids.map((id) => (
        <CitationChip key={id} id={id} reference={references[String(id)]} project={project} color={color} />
      ))}
    </span>
  )
}

interface ChipProps {
  id: number
  reference?: Reference
  project: string
  color: PersonaColor
}

function CitationChip({ id, reference, project, color }: ChipProps) {
  const t = useTexts(chatTexts)
  const label = id + 1
  const chipClass =
    "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-md px-1 text-[10px] font-semibold tabular-nums"

  if (!reference) {
    return (
      <span className={`${chipClass} cursor-default bg-slate-100 text-slate-400`} title={t.sourceNotAvailable}>
        {label}
      </span>
    )
  }

  return (
    <HoverCard openDelay={150} closeDelay={150}>
      <HoverCardTrigger asChild>
        <a
          href={sourceUrl(project, reference.document, reference.pages[0])}
          target="_blank"
          rel="noreferrer"
          className={`${chipClass} cursor-pointer no-underline! transition-shadow hover:ring-1`}
          style={{ backgroundColor: color.soft, color: color.fg, ["--tw-ring-color" as string]: color.bg }}
        >
          {label}
        </a>
      </HoverCardTrigger>
      <HoverCardContent side="top" align="start" className="w-[26rem] p-0">
        <ReferenceCard label={label} reference={reference} project={project} color={color} />
      </HoverCardContent>
    </HoverCard>
  )
}

function ReferenceCard({
  label,
  reference,
  project,
  color,
}: {
  label: number
  reference: Reference
  project: string
  color: PersonaColor
}) {
  const t = useTexts(chatTexts)
  const [expanded, setExpanded] = useState(false)
  const pages = formatPages(reference.pages, t)
  const long = reference.passage.length > 320

  return (
    <div className="text-sm">
      <div className="flex items-start gap-3 border-b px-4 py-3">
        <div
          className="flex size-8 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: color.soft, color: color.fg }}
        >
          <FileText className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 leading-snug font-medium text-slate-900" title={reference.document}>
            {documentTitle(reference.document)}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold" style={{ color: color.fg }}>
              {t.source(label)}
            </span>
            {pages && <span>· {pages}</span>}
          </div>
        </div>
      </div>

      {reference.passage && (
        <div className="px-4 py-3">
          <blockquote
            className={`max-h-64 overflow-y-auto border-l-2 pl-3 text-[13px] leading-relaxed text-slate-600 ${expanded ? "" : "line-clamp-4"}`}
            style={{ borderColor: color.bg }}
          >
            {reference.passage}
          </blockquote>
          {long && (
            <button
              onClick={() => setExpanded((e) => !e)}
              className="mt-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              {expanded ? t.showLess : t.showMore}
            </button>
          )}
        </div>
      )}

      <div className="flex justify-end border-t bg-slate-50/70 px-4 py-2.5">
        <a
          href={sourceUrl(project, reference.document, reference.pages[0])}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white no-underline! hover:bg-slate-700"
        >
          <ExternalLink className="size-3.5" />
          {reference.pages[0] ? t.openPdfAtPage(reference.pages[0]) : t.openPdf}
        </a>
      </div>
    </div>
  )
}

interface SourcesRowProps {
  references: Record<string, Reference>
  project: string
  color: PersonaColor
}

/** One chip per cited document (with all cited pages), shown under a reply. */
export function SourcesRow({ references, project, color }: SourcesRowProps) {
  const t = useTexts(chatTexts)
  const documents = new Map<string, number[]>()
  for (const ref of Object.values(references)) {
    documents.set(ref.document, [...(documents.get(ref.document) ?? []), ...ref.pages])
  }
  if (documents.size === 0) return null

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">{t.sources}</span>
      {[...documents.entries()].map(([document, pages]) => {
        const sortedPages = [...new Set(pages)].sort((a, b) => a - b)
        return (
          <a
            key={document}
            href={sourceUrl(project, document, sortedPages[0])}
            target="_blank"
            rel="noreferrer"
            title={document}
            className="inline-flex max-w-xs items-center gap-1.5 rounded-md border bg-white px-2 py-0.5 text-xs text-slate-600 no-underline! transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <FileText className="size-3.5 shrink-0" style={{ color: color.fg }} />
            <span className="truncate">{documentTitle(document)}</span>
            {sortedPages.length > 0 && (
              <span className="shrink-0 text-slate-400">· {formatPages(sortedPages, t)}</span>
            )}
          </a>
        )
      })}
    </div>
  )
}
