import { useState } from "react"

import { exportTexts } from "@/features/export/texts"
import { api, type ExportResult } from "@/lib/api"
import { getTexts } from "@/lib/settings"
import { toastError } from "@/lib/toastError"

interface Report {
  open: boolean
  setOpen: (open: boolean) => void
  /** null while the report is being created */
  result: ExportResult | null
  create: () => Promise<void>
}

/** Creates the report of a session and shows it in a dialog. */
export function useReport(project: string, sessionId: string): Report {
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<ExportResult | null>(null)

  const create = async () => {
    setOpen(true)
    setResult(null)
    try {
      setResult(await api.exportSession(project, sessionId))
    } catch (e) {
      toastError(getTexts(exportTexts).createFailed, e)
      setOpen(false)
    }
  }

  return { open, setOpen, result, create }
}
