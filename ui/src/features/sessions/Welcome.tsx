import { FolderOpen, MessageSquarePlus, type LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { sessionTexts } from "@/features/sessions/texts"
import { useTexts } from "@/lib/settings"

interface WelcomeProps {
  project: string | null
  personaCount: number
  creating: boolean
  onCreate: () => void
}

/** Shown while no session is open. */
export function Welcome({ project, personaCount, creating, onCreate }: WelcomeProps) {
  const t = useTexts(sessionTexts)
  if (!project) return <Hint icon={FolderOpen} title={t.selectProject} text={t.selectProjectHint} />
  return (
    <Hint icon={MessageSquarePlus} title={project} text={t.welcome(personaCount)}>
      <Button className="mt-5" onClick={onCreate} disabled={creating}>
        <MessageSquarePlus className="size-4" /> {t.newSession}
      </Button>
    </Hint>
  )
}

interface HintProps {
  icon: LucideIcon
  title: string
  text: string
  children?: ReactNode
}

function Hint({ icon: Icon, title, text, children }: HintProps) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Icon className="size-6" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-foreground">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>
      {children}
    </main>
  )
}
