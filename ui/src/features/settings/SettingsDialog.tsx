import { Settings as SettingsIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { LanguageSelect } from "@/features/settings/LanguageSelect"
import { settingsTexts } from "@/features/settings/texts"
import { ThemeSelect } from "@/features/settings/ThemeSelect"
import { useTexts } from "@/lib/settings"
import { sharedTexts } from "@/lib/sharedTexts"

/** Gear button that opens the settings on top of the current view. */
export function SettingsDialog() {
  const t = useTexts(settingsTexts)
  const shared = useTexts(sharedTexts)

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          aria-label={t.settings}
          title={t.settings}
          className="size-7 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <SettingsIcon />
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={shared.close} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.settings}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>
        <LanguageSelect />
        <ThemeSelect />
      </DialogContent>
    </Dialog>
  )
}
