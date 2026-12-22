import { ExternalLink, FileText } from "lucide-react"

import { documentTitle, formatPages, originalPages, partOf } from "@/features/chat/citations"
import { Passage } from "@/features/chat/Passage"
import { chatTexts } from "@/features/chat/texts"
import { sourceUrl, type Reference } from "@/lib/api"
import type { PersonaColor } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

interface SourceCardProps {
  label: number
  reference: Reference
  project: string
  color: PersonaColor
}

/** Details of a citation: document, pages and the cited passage. */
export function SourceCard({ label, reference, project, color }: SourceCardProps) {
  const t = useTexts(chatTexts)
  const pages = formatPages(originalPages(reference.document, reference.pages), t)
  const part = partOf(reference.document)
  const firstPage = reference.pages[0]

  return (
    <div className="flex max-h-[min(34rem,var(--radix-hover-card-content-available-height))] flex-col text-sm">
      <div className="flex items-start gap-3 border-b px-4 py-3">
        <div
          className="flex size-8 shrink-0 items-center justify-center rounded-lg"
          style={{ backgroundColor: color.soft, color: color.fg }}
        >
          <FileText className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 leading-snug font-medium text-foreground" title={reference.document}>
            {documentTitle(reference.document)}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <span className="font-semibold" style={{ color: color.fg }}>
              {t.source(label)}
            </span>
            {pages && <span>· {pages}</span>}
          </div>
        </div>
      </div>

      {reference.passage && (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
          <Passage text={reference.passage} color={color} />
        </div>
      )}

      <div className="flex items-center justify-between gap-4 border-t bg-muted/40 px-4 py-2.5">
        <span className="text-xs text-muted-foreground">{part && t.pdfPart(part.first, part.last)}</span>
        <a
          href={sourceUrl(project, reference.document, firstPage)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground no-underline! hover:bg-primary/90"
        >
          <ExternalLink className="size-3.5" />
          {firstPage && !part ? t.openPdfAtPage(firstPage) : t.openPdf}
        </a>
      </div>
    </div>
  )
}
