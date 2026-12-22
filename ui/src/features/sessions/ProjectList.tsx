import { FolderClosed, FolderOpen } from "lucide-react"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { SectionLabel } from "@/features/sessions/SectionLabel"
import { sessionTexts } from "@/features/sessions/texts"
import type { Project } from "@/lib/api"
import { useTexts } from "@/lib/settings"
import { cn } from "@/lib/utils"

interface ProjectListProps {
  projects: Project[]
  activeProject: string | null
  onSelect: (name: string) => void
}

export function ProjectList({ projects, activeProject, onSelect }: ProjectListProps) {
  const t = useTexts(sessionTexts)
  return (
    <>
      <SectionLabel>{t.projects}</SectionLabel>
      <nav aria-label={t.projects} className="mt-1.5 space-y-0.5 px-3">
        {projects.map((project) =>
          project.ready ? (
            <ProjectButton
              key={project.name}
              project={project}
              active={project.name === activeProject}
              onSelect={onSelect}
            />
          ) : (
            <UnavailableProject key={project.name} project={project} />
          ),
        )}
      </nav>
    </>
  )
}

const ITEM_CLASS = "flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors"

interface ProjectButtonProps {
  project: Project
  active: boolean
  onSelect: (name: string) => void
}

function ProjectButton({ project, active, onSelect }: ProjectButtonProps) {
  const Icon = active ? FolderOpen : FolderClosed
  return (
    <button
      onClick={() => onSelect(project.name)}
      aria-current={active}
      className={cn(
        ITEM_CLASS,
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className={cn("size-4 shrink-0", active && "text-sidebar-primary")} />
      <span className="truncate">{project.name}</span>
      <span className="ml-auto text-[11px] text-sidebar-foreground/70 tabular-nums">{project.persona_count}</span>
    </button>
  )
}

/** A project without personas. It can't be opened, the tooltip says why. */
function UnavailableProject({ project }: { project: Project }) {
  const t = useTexts(sessionTexts)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div>
          <button disabled className={cn(ITEM_CLASS, "cursor-not-allowed opacity-40")}>
            <FolderClosed className="size-4 shrink-0" />
            <span className="truncate">{project.name}</span>
          </button>
        </div>
      </TooltipTrigger>
      <TooltipContent side="right">{t.projectNotReady}</TooltipContent>
    </Tooltip>
  )
}
