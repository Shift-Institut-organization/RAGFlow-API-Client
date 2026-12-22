import { ErrorBoundary } from "@/components/ErrorBoundary"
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

/** The chat workspace: puts the features together. */
export function Workspace() {
  const projects = useProjects()
  const { project, sessionId, selectProject, selectSession, closeSession } = useSelection(projects)
  const personas = usePersonas(project)
  const { sessions, reload, creating, create, remove } = useSessions(project, selectSession, closeSession)

  return (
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
            exportButton={(conversation) => (
              <ExportButton project={project} sessionId={sessionId} {...conversation} />
            )}
          />
        </ErrorBoundary>
      ) : (
        <Welcome project={project} personaCount={personas.length} creating={creating} onCreate={create} />
      )}
    </div>
  )
}
