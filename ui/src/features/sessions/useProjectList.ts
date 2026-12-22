import { useCallback, useEffect, useState } from "react"

interface Loaded<T> {
  project: string
  items: T[]
}

interface ProjectList<T> {
  items: T[]
  reload: () => void
}

/**
 * Loads a list that belongs to a project, and again when the project changes.
 * `load` and `onError` must be stable, so define them outside of the component.
 */
export function useProjectList<T>(
  project: string | null,
  load: (project: string, signal: AbortSignal) => Promise<T[]>,
  onError: (error: unknown) => void,
): ProjectList<T> {
  const [loaded, setLoaded] = useState<Loaded<T> | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!project) return
    const controller = new AbortController()
    load(project, controller.signal)
      .then((items) => {
        // A late answer for the previous project must not replace the current one
        if (!controller.signal.aborted) setLoaded({ project, items })
      })
      .catch((e) => {
        if (!controller.signal.aborted) onError(e)
      })
    return () => controller.abort()
  }, [project, version, load, onError])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  // Never show the list of another project while loading
  const items = loaded && loaded.project === project ? loaded.items : []
  return { items, reload }
}
