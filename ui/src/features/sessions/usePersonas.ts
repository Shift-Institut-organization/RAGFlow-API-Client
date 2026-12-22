import { useMemo } from "react"

import { sessionTexts } from "@/features/sessions/texts"
import { useProjectList } from "@/features/sessions/useProjectList"
import { api } from "@/lib/api"
import { decoratePersonas, type PersonaView } from "@/lib/personas"
import { getTexts } from "@/lib/settings"
import { toastError } from "@/lib/toastError"

const loadPersonas = (project: string, signal: AbortSignal) => api.personas(project, signal)
const onLoadError = (error: unknown) => toastError(getTexts(sessionTexts).personasFailed, error)

export function usePersonas(project: string | null): PersonaView[] {
  const { items } = useProjectList(project, loadPersonas, onLoadError)
  return useMemo(() => decoratePersonas(items), [items])
}
