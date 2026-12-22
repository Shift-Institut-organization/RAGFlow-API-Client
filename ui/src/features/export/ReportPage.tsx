import { Download, Loader2 } from "lucide-react"
import { useEffect } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { LoadError } from "@/components/LoadError"
import { Button } from "@/components/ui/button"
import type { ReportLink } from "@/features/export/reportLink"
import { exportTexts } from "@/features/export/texts"
import { useReport } from "@/features/export/useReport"
import { reportDownloadUrl } from "@/lib/api"
import { formatDateTime } from "@/lib/format"
import { useLocale, useTexts } from "@/lib/settings"

/** A report in its own browser tab. */
export function ReportPage({ link }: { link: ReportLink }) {
  const t = useTexts(exportTexts)
  const locale = useLocale()
  const { state, retry } = useReport(link)
  const title = state.status === "ready" ? t.reportFrom(formatDateTime(state.report.created_at, locale)) : t.report

  useEffect(() => {
    document.title = `${title} · ${link.project}`
  }, [title, link.project])

  if (state.status === "loading") {
    return (
      <div role="status" className="flex h-full items-center justify-center text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
        <span className="sr-only">{t.loading}</span>
      </div>
    )
  }

  if (state.status === "error") {
    return (
      <div className="flex h-full">
        <LoadError title={t.openFailed} reason={state.reason} onRetry={retry} />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col bg-background">
      <header className="flex h-16 shrink-0 items-center gap-4 border-b px-6">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-medium tracking-wide text-muted-foreground">{link.project}</div>
          <div className="truncate text-[15px] font-semibold">{title}</div>
        </div>
        <Button size="sm" asChild>
          <a href={reportDownloadUrl(link.project, link.sessionId, link.reportId)} download>
            <Download className="size-4" /> {t.download}
          </a>
        </Button>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto px-6 py-8">
        <div className="message-body report-body mx-auto max-w-3xl text-[14.5px]">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{state.report.markdown}</ReactMarkdown>
        </div>
      </main>
    </div>
  )
}
