import { useEffect, useState } from "react"

import { parseHash, resolveSelection, toHash, type Selection } from "@/features/sessions/selection"
import type { Project } from "@/lib/api"

interface SelectionControls extends Selection {
  selectProject: (project: string) => void
  selectSession: (project: string, sessionId: string) => void
  /** Closes the session if it is the open one. */
  closeSession: (sessionId: string) => void
}

/** The open project and session. They live in the URL hash, so a reload keeps your place. */
export function useSelection(projects: Project[] | null): SelectionControls {
  const [requested, setRequested] = useState(() => parseHash(window.location.hash))
  const { project, sessionId } = projects ? resolveSelection(requested, projects) : requested

  useEffect(() => {
    const hash = toHash({ project, sessionId })
    if (window.location.hash !== hash) history.replaceState(null, "", hash || window.location.pathname)
  }, [project, sessionId])

  return {
    project,
    sessionId,
    selectProject: (name) => {
      if (name !== project) setRequested({ project: name, sessionId: null })
    },
    selectSession: (name, id) => setRequested({ project: name, sessionId: id }),
    closeSession: (id) =>
      setRequested((current) => (current.sessionId === id ? { ...current, sessionId: null } : current)),
  }
}
