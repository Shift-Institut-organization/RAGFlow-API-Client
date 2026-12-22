import { ExternalLink, FileText } from "lucide-react"
import { useState } from "react"

import { documentTitle, formatPages } from "@/features/chat/citations"
import { chatTexts } from "@/features/chat/texts"
import { sourceUrl, type Reference } from "@/lib/api"
import type { PersonaColor } from "@/lib/personas"
import { useTexts } from "@/lib/settings"
import { cn } from "@/lib/utils"

const LONG_PASSAGE = 320

interface SourceCardProps {
  label: number
  reference: Reference
  project: string
  color: PersonaColor
}

/** Details of a citation: document, pages and the cited passage. */
export function SourceCard({ label, reference, project, color }: SourceCardProps) {
  const t = useTexts(chatTexts)
  const pages = formatPages(reference.pages, t)
  const firstPage = reference.pages[0]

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

      {reference.passage && <Passage text={reference.passage} color={color} />}

      <div className="flex justify-end border-t bg-muted/40 px-4 py-2.5">
        <a
          href={sourceUrl(project, reference.document, firstPage)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground no-underline! hover:bg-primary/90"
        >
          <ExternalLink className="size-3.5" />
          {firstPage ? t.openPdfAtPage(firstPage) : t.openPdf}
        </a>
      </div>
    </div>
  )
}

function Passage({ text, color }: { text: string; color: PersonaColor }) {
  const t = useTexts(chatTexts)
  const [expanded, setExpanded] = useState(false)
  return (
    <div className="px-4 py-3">
      <blockquote
        className={cn(
          "max-h-64 overflow-y-auto border-l-2 pl-3 text-[13px] leading-relaxed text-muted-foreground",
          !expanded && "line-clamp-4",
        )}
        style={{ borderColor: color.bg }}
      >
        {text}
      </blockquote>
      {text.length > LONG_PASSAGE && (
        <button
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="mt-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {expanded ? t.showLess : t.showMore}
        </button>
      )}
    </div>
  )
}
