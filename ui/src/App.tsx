import { FolderOpen, MessageSquarePlus } from "lucide-react"
import { useCallback, useEffect, useMemo, useState } from "react"

import { ChatView } from "@/features/chat/ChatView"
import { Sidebar } from "@/features/sessions/Sidebar"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { sessionTexts } from "@/features/sessions/texts"
import { SettingsDialog } from "@/features/settings/SettingsDialog"
import { api, type Persona, type Project, type SessionSummary } from "@/lib/api"
import { decoratePersonas } from "@/lib/personas"
import { getTexts, useLanguage, useTexts } from "@/lib/settings"
import { toastError } from "@/lib/toastError"

/** Selection lives in the URL hash (#/<project>/<session>) so a reload keeps your place. */
function readHash(): { project: string | null; session: string | null } {
  const [project, session] = window.location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent)
  return { project: project || null, session: session || null }
}

function writeHash(project: string | null, session: string | null) {
  const parts = [project, session].filter(Boolean).map((p) => encodeURIComponent(p as string))
  const next = parts.length ? `#/${parts.join("/")}` : ""
  if (window.location.hash !== next) history.replaceState(null, "", next || window.location.pathname)
}

export default function App() {
  const language = useLanguage()
  const initial = useMemo(readHash, [])
  const [projects, setProjects] = useState<Project[]>([])
  const [project, setProject] = useState<string | null>(initial.project)
  const [sessionId, setSessionId] = useState<string | null>(initial.session)
  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [personas, setPersonas] = useState<Persona[]>([])
  const [creating, setCreating] = useState(false)

  const personaViews = useMemo(() => decoratePersonas(personas), [personas])

  useEffect(() => {
    api
      .projects()
      .then((list) => {
        setProjects(list)
        setProject((current) => {
          if (current && list.some((p) => p.name === current && p.ready)) return current
          setSessionId(null)
          return list.find((p) => p.ready)?.name ?? null
        })
      })
      .catch((e) => toastError(getTexts(sessionTexts).projectsFailed, e))
  }, [])

  const refreshSessions = useCallback(() => {
    if (!project) return
    api
      .sessions(project)
      .then(setSessions)
      .catch((e) => toastError(getTexts(sessionTexts).sessionsFailed, e))
  }, [project])

  useEffect(() => {
    setSessions([])
    setPersonas([])
    if (!project) return
    refreshSessions()
    api
      .personas(project)
      .then(setPersonas)
      .catch((e) => toastError(getTexts(sessionTexts).personasFailed, e))
  }, [project, refreshSessions])

  useEffect(() => writeHash(project, sessionId), [project, sessionId])

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const selectProject = (name: string) => {
    if (name === project) return
    setProject(name)
    setSessionId(null)
  }

  const newSession = async () => {
    if (!project) return
    setCreating(true)
    try {
      const session = await api.createSession(project)
      setSessionId(session.id)
      refreshSessions()
    } catch (e) {
      toastError(getTexts(sessionTexts).createFailed, e)
    } finally {
      setCreating(false)
    }
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-full bg-white">
        <Sidebar
          projects={projects}
          activeProject={project}
          sessions={sessions}
          activeSession={sessionId}
          creating={creating}
          onSelectProject={selectProject}
          onSelectSession={setSessionId}
          onNewSession={newSession}
          headerAction={<SettingsDialog />}
        />
        {project && sessionId ? (
          <ChatView
            key={`${project}/${sessionId}`}
            project={project}
            sessionId={sessionId}
            personas={personaViews}
            onSessionChanged={refreshSessions}
          />
        ) : (
          <Welcome project={project} personaCount={personas.length} creating={creating} onNewSession={newSession} />
        )}
      </div>
      <Toaster position="top-right" richColors />
    </TooltipProvider>
  )
}

interface WelcomeProps {
  project: string | null
  personaCount: number
  creating: boolean
  onNewSession: () => void
}

function Welcome({ project, personaCount, creating, onNewSession }: WelcomeProps) {
  const t = useTexts(sessionTexts)
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        {project ? <MessageSquarePlus className="size-6" /> : <FolderOpen className="size-6" />}
      </div>
      {project ? (
        <>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">{project}</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            {t.welcome(personaCount)}
          </p>
          <Button className="mt-5" onClick={onNewSession} disabled={creating}>
            <MessageSquarePlus className="size-4" /> {t.newSession}
          </Button>
        </>
      ) : (
        <>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">{t.selectProject}</h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            {t.selectProjectHint}
          </p>
        </>
      )}
    </main>
  )
}
