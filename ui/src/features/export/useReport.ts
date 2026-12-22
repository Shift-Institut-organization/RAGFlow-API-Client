import { useEffect, useState } from "react"

import type { ReportLink } from "@/features/export/reportLink"
import { api, type Report } from "@/lib/api"
import { errorReason } from "@/lib/toastError"

type ReportState = { status: "loading" } | { status: "error"; reason: string } | { status: "ready"; report: Report }

export function useReport({ project, sessionId, reportId }: ReportLink): { state: ReportState; retry: () => void } {
  const [state, setState] = useState<ReportState>({ status: "loading" })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api
      .report(project, sessionId, reportId, controller.signal)
      .then((report) => {
        if (!controller.signal.aborted) setState({ status: "ready", report })
      })
      .catch((e) => {
        if (!controller.signal.aborted) setState({ status: "error", reason: errorReason(e) })
      })
    return () => controller.abort()
  }, [project, sessionId, reportId, attempt])

  const retry = () => {
    setState({ status: "loading" })
    setAttempt((n) => n + 1)
  }

  return { state, retry }
}
