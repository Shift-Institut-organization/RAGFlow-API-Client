import { FolderClosed, FolderOpen, MessagesSquare, Plus, Sparkles } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { sessionTexts } from "@/features/sessions/texts"
import type { Project, SessionSummary } from "@/lib/api"
import { formatRelative } from "@/lib/format"
import { useLocale, useTexts } from "@/lib/settings"
import { cn } from "@/lib/utils"

interface Props {
  projects: Project[]
  activeProject: string | null
  sessions: SessionSummary[]
  activeSession: string | null
  creating: boolean
  onSelectProject: (name: string) => void
  onSelectSession: (id: string) => void
  onNewSession: () => void
  /** Shown next to the app name */
  headerAction?: ReactNode
}

export function Sidebar({
  projects,
  activeProject,
  sessions,
  activeSession,
  creating,
  onSelectProject,
  onSelectSession,
  onNewSession,
  headerAction,
}: Props) {
  const t = useTexts(sessionTexts)
  const locale = useLocale()
  const project = projects.find((p) => p.name === activeProject)

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <Sparkles className="size-4" />
        </div>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-sm font-semibold text-white">RAGFlow Converser</div>
          <div className="text-[11px] text-sidebar-foreground/60">{t.appSubtitle}</div>
        </div>
        {headerAction}
      </div>

      <SectionLabel>{t.projects}</SectionLabel>
      <nav className="space-y-0.5 px-3">
        {projects.map((p) => {
          const active = p.name === activeProject
          const Icon = active ? FolderOpen : FolderClosed
          const item = (
            <button
              key={p.name}
              disabled={!p.ready}
              onClick={() => onSelectProject(p.name)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                !p.ready && "cursor-not-allowed opacity-40 hover:bg-transparent",
              )}
            >
              <Icon className={cn("size-4 shrink-0", active && "text-sidebar-primary")} />
              <span className="truncate">{p.name}</span>
              {p.ready && (
                <span className="ml-auto text-[11px] tabular-nums text-sidebar-foreground/50">
                  {p.persona_count}
                </span>
              )}
            </button>
          )
          if (p.ready) return item
          return (
            <Tooltip key={p.name}>
              <TooltipTrigger asChild>
                <div>{item}</div>
              </TooltipTrigger>
              <TooltipContent side="right">{t.projectNotReady}</TooltipContent>
            </Tooltip>
          )
        })}
      </nav>

      {project && (
        <>
          <div className="mt-6 flex items-center justify-between pr-3">
            <SectionLabel className="mb-0">{t.sessions}</SectionLabel>
            <Button
              size="icon"
              variant="ghost"
              onClick={onNewSession}
              disabled={creating}
              className="size-7 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-white"
              title={t.newSession}
            >
              <Plus className="size-4" />
            </Button>
          </div>
          <div className="mt-2 min-h-0 flex-1 overflow-y-auto px-3">
            {sessions.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-sidebar-foreground/50">{t.noSessions}</p>
            ) : (
              <div className="space-y-0.5 pb-4">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => onSelectSession(s.id)}
                    className={cn(
                      "group flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors",
                      s.id === activeSession
                        ? "bg-sidebar-accent text-sidebar-accent-foreground"
                        : "hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                    )}
                  >
                    <MessagesSquare className="mt-0.5 size-4 shrink-0 opacity-60" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{s.title}</span>
                      <span className="block text-[11px] text-sidebar-foreground/50">
                        {t.messageCount(s.message_count)} · {formatRelative(s.updated_at, locale)}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </aside>
  )
}

function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "mb-1.5 px-5 text-[11px] font-medium tracking-wider text-sidebar-foreground/50 uppercase",
        className,
      )}
    >
      {children}
    </div>
  )
}
