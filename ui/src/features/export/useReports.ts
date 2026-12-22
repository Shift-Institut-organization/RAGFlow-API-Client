import { useEffect, useState } from "react"

import { exportTexts } from "@/features/export/texts"
import { api, type ReportSummary } from "@/lib/api"
import { getTexts } from "@/lib/settings"
import { toastError } from "@/lib/toastError"

interface Reports {
  /** Newest first */
  reports: ReportSummary[]
  creating: boolean
  /** Resolves to false if it failed. */
  create: () => Promise<boolean>
  remove: (id: string) => Promise<void>
}

/** The reports of a session. */
export function useReports(project: string, sessionId: string): Reports {
  const [reports, setReports] = useState<ReportSummary[]>([])
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    api
      .reports(project, sessionId, controller.signal)
      .then((loaded) => {
        if (!controller.signal.aborted) setReports(loaded)
      })
      .catch((e) => {
        if (!controller.signal.aborted) toastError(getTexts(exportTexts).loadFailed, e)
      })
    return () => controller.abort()
  }, [project, sessionId])

  const create = async () => {
    setCreating(true)
    try {
      const report = await api.createReport(project, sessionId)
      setReports((current) => [report, ...current])
      return true
    } catch (e) {
      toastError(getTexts(exportTexts).createFailed, e)
      return false
    } finally {
      setCreating(false)
    }
  }

  const remove = async (id: string) => {
    try {
      await api.deleteReport(project, sessionId, id)
      setReports((current) => current.filter((report) => report.id !== id))
    } catch (e) {
      toastError(getTexts(exportTexts).deleteFailed, e)
    }
  }

  return { reports, creating, create, remove }
}
