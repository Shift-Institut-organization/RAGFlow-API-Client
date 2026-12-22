import type { Project } from "@/lib/api"

export interface Selection {
  project: string | null
  sessionId: string | null
}

const NOTHING_SELECTED: Selection = { project: null, sessionId: null }

/** "#/<project>/<session>" -> selection */
export function parseHash(hash: string): Selection {
  try {
    const [project, sessionId] = hash.replace(/^#\/?/, "").split("/").map((part) => decodeURIComponent(part))
    return { project: project || null, sessionId: sessionId || null }
  } catch {
    // an address changed by hand, e.g. "#/50%"
    return NOTHING_SELECTED
  }
}

export function toHash({ project, sessionId }: Selection): string {
  const parts = [project, sessionId].filter((part) => part !== null).map(encodeURIComponent)
  return parts.length > 0 ? `#/${parts.join("/")}` : ""
}

/** Falls back to the first ready project if the selected one can't be opened. */
export function resolveSelection(selection: Selection, projects: Project[]): Selection {
  if (projects.some((p) => p.name === selection.project && p.ready)) return selection
  return { project: projects.find((p) => p.ready)?.name ?? null, sessionId: null }
}
