import { formatDay } from "@/lib/format"
import { useLocale } from "@/lib/settings"

export function DayDivider({ timestamp }: { timestamp: string }) {
  const locale = useLocale()
  return (
    <div className="relative my-5 flex items-center justify-center">
      <div className="absolute inset-x-0 top-1/2 h-px bg-slate-200" />
      <span className="relative rounded-full border border-slate-200 bg-white px-3 py-0.5 text-[11px] font-medium text-slate-500">
        {formatDay(timestamp, locale)}
      </span>
    </div>
  )
}
