import { FileText } from "lucide-react"

import { citedDocuments, documentTitle, formatPages } from "@/features/chat/citations"
import { chatTexts } from "@/features/chat/texts"
import { sourceUrl, type Reference } from "@/lib/api"
import type { PersonaColor } from "@/lib/personas"
import { useTexts } from "@/lib/settings"

interface SourcesRowProps {
  references: Record<string, Reference>
  project: string
  color: PersonaColor
}

/** One chip per cited document, shown under a reply. */
export function SourcesRow({ references, project, color }: SourcesRowProps) {
  const t = useTexts(chatTexts)
  const documents = citedDocuments(references)
  if (documents.length === 0) return null

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">{t.sources}</span>
      {documents.map(({ document, pages }) => (
        <a
          key={document}
          href={sourceUrl(project, document, pages[0])}
          target="_blank"
          rel="noreferrer"
          title={document}
          className="inline-flex max-w-xs items-center gap-1.5 rounded-md border bg-white px-2 py-0.5 text-xs text-slate-600 no-underline! transition-colors hover:border-slate-300 hover:bg-slate-50"
        >
          <FileText className="size-3.5 shrink-0" style={{ color: color.fg }} />
          <span className="truncate">{documentTitle(document)}</span>
          {pages.length > 0 && <span className="shrink-0 text-slate-400">· {formatPages(pages, t)}</span>}
        </a>
      ))}
    </div>
  )
}
