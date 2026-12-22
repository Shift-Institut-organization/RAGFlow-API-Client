import { useEffect, useLayoutEffect } from "react"

import { ErrorBoundary } from "@/components/ErrorBoundary"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { ChatView } from "@/features/chat/ChatView"
import { ExportButton } from "@/features/export/ExportButton"
import { ProjectList } from "@/features/sessions/ProjectList"
import { SessionList } from "@/features/sessions/SessionList"
import { Sidebar } from "@/features/sessions/Sidebar"
import { usePersonas } from "@/features/sessions/usePersonas"
import { useProjects } from "@/features/sessions/useProjects"
import { useSelection } from "@/features/sessions/useSelection"
import { useSessions } from "@/features/sessions/useSessions"
import { Welcome } from "@/features/sessions/Welcome"
import { SettingsDialog } from "@/features/settings/SettingsDialog"
import { useLanguage, useTheme } from "@/lib/settings"

export default function App() {
  const language = useLanguage()
  const theme = useTheme()
  const projects = useProjects()
  const { project, sessionId, selectProject, selectSession, closeSession } = useSelection(projects)
  const personas = usePersonas(project)
  const { sessions, reload, creating, create, remove } = useSessions(project, selectSession, closeSession)

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  // Before the first paint, so dark mode does not start with a white flash
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
  }, [theme])

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-full bg-background">
        <Sidebar headerAction={<SettingsDialog />}>
          <ErrorBoundary>
            <ProjectList projects={projects ?? []} activeProject={project} onSelect={selectProject} />
            {project && (
              <SessionList
                sessions={sessions}
                activeSession={sessionId}
                creating={creating}
                onSelect={(id) => selectSession(project, id)}
                onCreate={create}
                onDelete={remove}
              />
            )}
          </ErrorBoundary>
        </Sidebar>
        {project && sessionId ? (
          <ErrorBoundary key={`${project}/${sessionId}`}>
            <ChatView
              project={project}
              sessionId={sessionId}
              personas={personas}
              onSessionChanged={reload}
              exportButton={(disabled) => (
                <ExportButton project={project} sessionId={sessionId} disabled={disabled} />
              )}
            />
          </ErrorBoundary>
        ) : (
          <Welcome project={project} personaCount={personas.length} creating={creating} onCreate={create} />
        )}
      </div>
      <Toaster position="top-right" richColors theme={theme} />
    </TooltipProvider>
  )
}
