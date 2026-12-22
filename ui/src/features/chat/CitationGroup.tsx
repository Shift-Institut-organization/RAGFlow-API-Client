import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"
import { SourceCard } from "@/features/chat/SourceCard"
import { chatTexts } from "@/features/chat/texts"
import { sourceUrl, type Reference } from "@/lib/api"
import type { PersonaColor } from "@/lib/personas"
import { useTexts } from "@/lib/settings"
import { cn } from "@/lib/utils"

interface CitationGroupProps {
  ids: number[]
  references: Record<string, Reference>
  project: string
  color: PersonaColor
}

/** Adjacent "[ID:0][ID:1]" citations, rendered as one compact group of chips. */
export function CitationGroup({ ids, references, project, color }: CitationGroupProps) {
  return (
    <span className="mx-0.5 inline-flex gap-0.5 align-[1px]">
      {ids.map((id) => (
        <CitationChip key={id} id={id} reference={references[String(id)]} project={project} color={color} />
      ))}
    </span>
  )
}

const CHIP_CLASS =
  "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-md px-1 text-[10px] font-semibold tabular-nums"

interface ChipProps {
  id: number
  reference?: Reference
  project: string
  color: PersonaColor
}

function CitationChip({ id, reference, project, color }: ChipProps) {
  const t = useTexts(chatTexts)
  const label = id + 1

  if (!reference) {
    return (
      <span className={cn(CHIP_CLASS, "cursor-default bg-muted text-muted-foreground")} title={t.sourceNotAvailable}>
        {label}
      </span>
    )
  }

  return (
    <HoverCard openDelay={150} closeDelay={150}>
      <HoverCardTrigger asChild>
        <a
          href={sourceUrl(project, reference.document, reference.pages[0])}
          target="_blank"
          rel="noreferrer"
          className={cn(CHIP_CLASS, "cursor-pointer no-underline! transition-shadow hover:ring-1")}
          style={{ backgroundColor: color.soft, color: color.fg, ["--tw-ring-color" as string]: color.bg }}
        >
          {label}
        </a>
      </HoverCardTrigger>
      <HoverCardContent side="top" align="start" collisionPadding={16} className="w-[36rem] max-w-[calc(100vw-2rem)] overflow-hidden p-0">
        <SourceCard label={label} reference={reference} project={project} color={color} />
      </HoverCardContent>
    </HoverCard>
  )
}
