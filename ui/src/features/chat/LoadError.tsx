import { AlertTriangle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { chatTexts } from "@/features/chat/texts"
import { useTexts } from "@/lib/settings"
import { sharedTexts } from "@/lib/sharedTexts"

interface LoadErrorProps {
  reason: string
  onRetry: () => void
}

/** Shown instead of the chat if the session can't be loaded. */
export function LoadError({ reason, onRetry }: LoadErrorProps) {
  const t = useTexts(chatTexts)
  const shared = useTexts(sharedTexts)
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <AlertTriangle className="size-6 text-destructive" />
      <h2 className="mt-3 text-base font-semibold">{t.loadFailed}</h2>
      <p className="mt-1 max-w-md text-sm break-words text-muted-foreground">{reason}</p>
      <Button variant="outline" className="mt-5" onClick={onRetry}>
        {shared.tryAgain}
      </Button>
    </div>
  )
}
