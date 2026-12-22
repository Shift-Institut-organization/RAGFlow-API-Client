import { useEffect, useLayoutEffect, useState } from "react"

import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { parseReportHash } from "@/features/export/reportLink"
import { ReportPage } from "@/features/export/ReportPage"
import { useLanguage, useTheme } from "@/lib/settings"
import { Workspace } from "@/Workspace"

export default function App() {
  const language = useLanguage()
  const theme = useTheme()
  // Reports open in their own tab, so the address decides only once
  const [reportLink] = useState(() => parseReportHash(window.location.hash))

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  // Before the first paint, so dark mode does not start with a white flash
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
  }, [theme])

  return (
    <TooltipProvider delayDuration={300}>
      {reportLink ? <ReportPage link={reportLink} /> : <Workspace />}
      <Toaster position="top-right" richColors theme={theme} />
    </TooltipProvider>
  )
}
