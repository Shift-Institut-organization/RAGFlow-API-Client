import { Ellipsis, Trash2 } from "lucide-react"
import { useState } from "react"

import { ConfirmDialog } from "@/components/ConfirmDialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { sessionTexts } from "@/features/sessions/texts"
import { useTexts } from "@/lib/settings"

interface SessionMenuProps {
  title: string
  onDelete: () => void
}

/** "..." of a session. Appears on hover and keyboard focus, and is always there on touch screens. */
export function SessionMenu({ title, onDelete }: SessionMenuProps) {
  const t = useTexts(sessionTexts)
  const [confirming, setConfirming] = useState(false)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={t.sessionOptions(title)}
            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 hover:bg-sidebar-foreground/15 focus-visible:opacity-100 data-[state=open]:opacity-100 pointer-coarse:opacity-100"
          >
            <Ellipsis className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
            <Trash2 /> {t.deleteSession}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t.deleteSessionTitle(title)}
        description={t.deleteSessionHint}
        confirmLabel={t.deleteSession}
        onConfirm={onDelete}
      />
    </>
  )
}
