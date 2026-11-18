import { ExternalLink, FileText, FolderOpen, Loader2 } from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { api, type ExportResult } from "@/lib/api"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  project: string
  sessionId: string
  result: ExportResult | null
  loading: boolean
}

export function ExportDialog({ open, onOpenChange, project, sessionId, result, loading }: Props) {
  const run = (action: () => Promise<unknown>) => action().catch((e: Error) => toast.error(e.message))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle className="flex items-center gap-2">
            <FileText className="size-4" /> Conversation report
          </DialogTitle>
          <DialogDescription className="truncate font-mono text-xs" title={result?.path}>
            {loading ? "Generating report…" : result?.path}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <Loader2 className="size-4 animate-spin" /> Collecting messages and references…
            </div>
          ) : (
            result && (
              <div className="message-body text-sm text-slate-700">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.markdown}</ReactMarkdown>
              </div>
            )
          )}
        </div>
        <div className="flex justify-end gap-2 border-t px-6 py-3">
          <Button
            variant="outline"
            disabled={loading || !result}
            onClick={() => run(() => api.revealExport(project, sessionId))}
          >
            <FolderOpen className="size-4" /> Show in folder
          </Button>
          <Button disabled={loading || !result} onClick={() => run(() => api.openExport(project, sessionId))}>
            <ExternalLink className="size-4" /> Open .md file
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
