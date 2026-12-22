import { Button } from "@/components/ui/button"
import { useTexts } from "@/lib/settings"
import { sharedTexts } from "@/lib/sharedTexts"

interface CrashNoticeProps {
  reason: string
  onRetry: () => void
}

export function CrashNotice({ reason, onRetry }: CrashNoticeProps) {
  const t = useTexts(sharedTexts)
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-1 px-6 text-center text-sm">
      <p className="font-medium">{t.areaCrashed}</p>
      <p className="max-w-md break-words opacity-70">{reason}</p>
      <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
        {t.tryAgain}
      </Button>
    </div>
  )
}
