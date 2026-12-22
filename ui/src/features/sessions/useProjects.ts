import { useEffect, useState } from "react"

import { sessionTexts } from "@/features/sessions/texts"
import { api, type Project } from "@/lib/api"
import { getTexts } from "@/lib/settings"
import { toastError } from "@/lib/toastError"

/** All projects, or null until they are loaded. */
export function useProjects(): Project[] | null {
  const [projects, setProjects] = useState<Project[] | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    api
      .projects(controller.signal)
      .then(setProjects)
      .catch((e) => {
        if (!controller.signal.aborted) toastError(getTexts(sessionTexts).projectsFailed, e)
      })
    return () => controller.abort()
  }, [])

  return projects
}
