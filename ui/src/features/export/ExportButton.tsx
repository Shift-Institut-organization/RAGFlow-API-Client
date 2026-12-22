import { Download } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ExportDialog } from "@/features/export/ExportDialog"
import { exportTexts } from "@/features/export/texts"
import { useReport } from "@/features/export/useReport"
import { useTexts } from "@/lib/settings"

interface ExportButtonProps {
  project: string
  sessionId: string
  disabled: boolean
}

export function ExportButton({ project, sessionId, disabled }: ExportButtonProps) {
  const t = useTexts(exportTexts)
  const report = useReport(project, sessionId)
  return (
    <>
      <Button variant="outline" size="sm" onClick={report.create} disabled={disabled}>
        <Download className="size-4" /> {t.export}
      </Button>
      <ExportDialog
        open={report.open}
        onOpenChange={report.setOpen}
        project={project}
        sessionId={sessionId}
        result={report.result}
      />
    </>
  )
}
