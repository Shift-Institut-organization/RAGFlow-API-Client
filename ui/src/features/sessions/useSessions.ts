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
}

const loadSessions = (project: string, signal: AbortSignal) => api.sessions(project, signal)
const onLoadError = (error: unknown) => toastError(getTexts(sessionTexts).sessionsFailed, error)

export function useSessions(
  project: string | null,
  onCreated: (project: string, sessionId: string) => void,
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

  return { sessions: items, reload, creating, create }
}
