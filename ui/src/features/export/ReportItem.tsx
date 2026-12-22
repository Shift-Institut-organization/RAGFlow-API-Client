import { Download, ExternalLink, Trash2 } from "lucide-react"
import { useState } from "react"

import { ConfirmDialog } from "@/components/ConfirmDialog"
import { Button } from "@/components/ui/button"
import { reportHash } from "@/features/export/reportLink"
import { exportTexts } from "@/features/export/texts"
import { reportDownloadUrl, type ReportSummary } from "@/lib/api"
import { formatDateTime } from "@/lib/format"
import { useLocale, useTexts } from "@/lib/settings"

interface ReportItemProps {
  report: ReportSummary
  project: string
  sessionId: string
  onDelete: () => void
}

export function ReportItem({ report, project, sessionId, onDelete }: ReportItemProps) {
  const t = useTexts(exportTexts)
  const createdAt = formatDateTime(report.created_at, useLocale())
  const [confirming, setConfirming] = useState(false)
  return (
    <li className="flex items-center gap-1 py-2">
      <a
        href={reportHash({ project, sessionId, reportId: report.id })}
        target="_blank"
        rel="noreferrer"
        title={t.openInNewTab}
        className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
      >
        {t.reportFrom(createdAt)} <ExternalLink className="size-3.5 text-muted-foreground" />
      </a>
      <Button variant="ghost" size="icon-sm" asChild>
        <a href={reportDownloadUrl(project, sessionId, report.id)} download title={t.download} aria-label={t.download}>
          <Download />
        </a>
      </Button>
      <Button variant="ghost" size="icon-sm" title={t.delete} aria-label={t.delete} onClick={() => setConfirming(true)}>
        <Trash2 />
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t.deleteTitle(createdAt)}
        description={t.deleteHint}
        confirmLabel={t.delete}
        onConfirm={onDelete}
      />
    </li>
  )
}
