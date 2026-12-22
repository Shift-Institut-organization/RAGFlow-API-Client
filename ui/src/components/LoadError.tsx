import { AlertTriangle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useTexts } from "@/lib/settings"
import { sharedTexts } from "@/lib/sharedTexts"

interface LoadErrorProps {
  /** Says what could not be loaded */
  title: string
  reason: string
  onRetry: () => void
}

/** Shown instead of a view that can't be loaded. */
export function LoadError({ title, reason, onRetry }: LoadErrorProps) {
  const t = useTexts(sharedTexts)
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <AlertTriangle className="size-6 text-destructive" />
      <h2 className="mt-3 text-base font-semibold">{title}</h2>
      <p className="mt-1 max-w-md text-sm break-words text-muted-foreground">{reason}</p>
      <Button variant="outline" className="mt-5" onClick={onRetry}>
        {t.tryAgain}
      </Button>
    </div>
  )
}
