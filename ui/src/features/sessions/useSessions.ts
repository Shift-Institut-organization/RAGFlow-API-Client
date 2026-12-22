import { useState } from "react"

import { sessionTexts } from "@/features/sessions/texts"
import { useProjectList } from "@/features/sessions/useProjectList"
import { api, type SessionSummary } from "@/lib/api"
import { getTexts } from "@/lib/settings"
import { toastError } from "@/lib/toastError"

interface Sessions {
  sessions: SessionSummary[]
  reload: () => void
  creating: boolean
  /** Creates a session and passes on its id. */
  create: () => Promise<void>
  remove: (sessionId: string) => Promise<void>
}

const loadSessions = (project: string, signal: AbortSignal) => api.sessions(project, signal)
const onLoadError = (error: unknown) => toastError(getTexts(sessionTexts).sessionsFailed, error)

export function useSessions(
  project: string | null,
  onCreated: (project: string, sessionId: string) => void,
  onDeleted: (sessionId: string) => void,
): Sessions {
  const { items, reload } = useProjectList(project, loadSessions, onLoadError)
  const [creating, setCreating] = useState(false)

  const create = async () => {
    if (!project) return
    setCreating(true)
    try {
      const session = await api.createSession(project)
      onCreated(project, session.id)
      reload()
    } catch (e) {
      toastError(getTexts(sessionTexts).createFailed, e)
    } finally {
      setCreating(false)
    }
  }

  const remove = async (sessionId: string) => {
    if (!project) return
    try {
      await api.deleteSession(project, sessionId)
      onDeleted(sessionId)
    } catch (e) {
      toastError(getTexts(sessionTexts).deleteFailed, e)
    }
    // Also after an error: someone else may have deleted it already
    reload()
  }

  return { sessions: items, reload, creating, create, remove }
}
