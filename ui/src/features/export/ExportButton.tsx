import { Download, Files, Loader2 } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { ReportsDialog } from "@/features/export/ReportsDialog"
import { exportTexts } from "@/features/export/texts"
import { useReports } from "@/features/export/useReports"
import { useTexts } from "@/lib/settings"

interface ExportButtonProps {
  project: string
  sessionId: string
  /** Time of the last message, null if there is none */
  lastMessageAt: string | null
  /** True while the conversation is changing */
  busy: boolean
}

/** Creates a report, unless there is one of the current conversation. The number next to it opens all reports. */
export function ExportButton({ project, sessionId, lastMessageAt, busy }: ExportButtonProps) {
  const t = useTexts(exportTexts)
  const { reports, creating, create, remove } = useReports(project, sessionId)
  const [open, setOpen] = useState(false)

  const upToDate = lastMessageAt !== null && reports.length > 0 && isAfter(reports[0].created_at, lastMessageAt)
  const createAndShow = async () => {
    if (await create()) setOpen(true)
  }

  return (
    <div className="flex items-center gap-1.5">
      <span title={upToDate ? t.upToDate : undefined}>
        <Button
          variant="outline"
          size="sm"
          onClick={createAndShow}
          disabled={lastMessageAt === null || busy || creating || upToDate}
        >
          {creating ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />} {t.export}
        </Button>
      </span>
      {reports.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          title={t.showReports(reports.length)}
          aria-label={t.showReports(reports.length)}
          onClick={() => setOpen(true)}
        >
          <Files className="size-4" /> {reports.length}
        </Button>
      )}
      <ReportsDialog
        open={open}
        onOpenChange={setOpen}
        project={project}
        sessionId={sessionId}
        reports={reports}
        onDelete={remove}
      />
    </div>
  )
}

const isAfter = (a: string, b: string) => new Date(a).getTime() >= new Date(b).getTime()
