import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ReportItem } from "@/features/export/ReportItem"
import { exportTexts } from "@/features/export/texts"
import type { ReportSummary } from "@/lib/api"
import { useTexts } from "@/lib/settings"
import { sharedTexts } from "@/lib/sharedTexts"

interface ReportsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: string
  sessionId: string
  reports: ReportSummary[]
  onDelete: (id: string) => void
}

export function ReportsDialog({ open, onOpenChange, project, sessionId, reports, onDelete }: ReportsDialogProps) {
  const t = useTexts(exportTexts)
  const shared = useTexts(sharedTexts)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={shared.close} className="flex max-h-[85vh] flex-col">
        <DialogHeader>
          <DialogTitle>{t.reports}</DialogTitle>
          <DialogDescription>{t.reportsHint}</DialogDescription>
        </DialogHeader>
        {reports.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">{t.noReports}</p>
        ) : (
          <ul className="min-h-0 divide-y overflow-y-auto">
            {reports.map((report) => (
              <ReportItem
                key={report.id}
                report={report}
                project={project}
                sessionId={sessionId}
                onDelete={() => onDelete(report.id)}
              />
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  )
}
