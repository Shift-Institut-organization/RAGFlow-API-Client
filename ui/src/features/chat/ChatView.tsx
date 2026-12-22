import { Download, Loader2, Users } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { Composer, type ComposerHandle } from "@/features/chat/Composer"
import { ExportDialog } from "@/features/export/ExportDialog"
import { MessageList, type Notice } from "@/features/chat/MessageList"
import { ParticipantsPanel } from "@/features/chat/ParticipantsPanel"
import { PersonaAvatar } from "@/features/chat/PersonaAvatar"
import { Button } from "@/components/ui/button"
import { chatTexts } from "@/features/chat/texts"
import { api, type ExportResult, type Session } from "@/lib/api"
import type { PersonaView } from "@/lib/personas"
import { getTexts, useTexts } from "@/lib/settings"
import { toastError } from "@/lib/toastError"

interface Props {
  project: string
  sessionId: string
  personas: PersonaView[]
  onSessionChanged: () => void
}

export function ChatView({ project, sessionId, personas, onSessionChanged }: Props) {
  const t = useTexts(chatTexts)
  const [session, setSession] = useState<Session | null>(null)
  const [typing, setTyping] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [notices, setNotices] = useState<Notice[]>([])
  const [exportOpen, setExportOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportResult, setExportResult] = useState<ExportResult | null>(null)
  const composerRef = useRef<ComposerHandle>(null)

  useEffect(() => {
    let cancelled = false
    setSession(null)
    setNotices([])
    setTyping(null)
    api
      .session(project, sessionId)
      .then((s) => !cancelled && setSession(s))
      .catch((e) => toastError(getTexts(chatTexts).loadFailed, e))
    return () => {
      cancelled = true
    }
  }, [project, sessionId])

  useEffect(() => {
    if (session) composerRef.current?.focus()
  }, [session?.id])

  const send = async (content: string, mentions: string[]) => {
    setBusy(true)
    setNotices([])
    try {
      await api.sendMessage(project, sessionId, content, mentions, (event) => {
        switch (event.type) {
          case "message":
            setSession((s) => (s ? { ...s, messages: [...s.messages, event.message] } : s))
            if (event.message.role === "assistant") setTyping(null)
            break
          case "typing":
            setTyping(event.persona)
            setSession((s) => (s ? { ...s, active_persona: event.persona } : s))
            break
          case "error":
            setTyping(null)
            setNotices((n) => [
              ...n,
              { id: crypto.randomUUID(), persona: event.persona, error: event.error, timestamp: new Date().toISOString() },
            ])
            break
          case "done":
            setSession((s) => (s ? { ...s, ...event.session } : s))
            break
        }
      })
    } catch (e) {
      toastError(getTexts(chatTexts).sendFailed, e)
    } finally {
      setTyping(null)
      setBusy(false)
      onSessionChanged()
    }
  }

  const exportReport = async () => {
    setExportOpen(true)
    setExporting(true)
    setExportResult(null)
    try {
      setExportResult(await api.exportSession(project, sessionId))
    } catch (e) {
      toastError(getTexts(chatTexts).exportFailed, e)
      setExportOpen(false)
    } finally {
      setExporting(false)
    }
  }

  if (!session) {
    return (
      <div className="flex flex-1 items-center justify-center text-slate-400">
        <Loader2 className="size-5 animate-spin" />
      </div>
    )
  }

  const hasMessages = session.messages.length > 0

  return (
    <div className="flex min-w-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-4 border-b px-6">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium tracking-wide text-slate-400">{project}</div>
            <h1 className="truncate text-[15px] font-semibold text-slate-900">{session.title}</h1>
          </div>
          <div className="flex items-center -space-x-1.5" title={personas.map((p) => p.name).join(", ")}>
            {personas.slice(0, 5).map((p) => (
              <PersonaAvatar key={p.key} initials={p.initials} color={p.color} size="sm" ring />
            ))}
            {personas.length > 5 && (
              <div className="flex size-7 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-medium text-slate-600 ring-2 ring-background">
                +{personas.length - 5}
              </div>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={exportReport} disabled={!hasMessages || busy}>
            <Download className="size-4" /> {t.export}
          </Button>
        </header>

        {hasMessages ? (
          <MessageList project={project} messages={session.messages} personas={personas} typing={typing} notices={notices} />
        ) : (
          <EmptyConversation personas={personas} onPick={(p) => composerRef.current?.insertMention(p)} />
        )}

        <Composer
          ref={composerRef}
          personas={personas}
          activePersona={session.active_persona}
          busy={busy}
          onSend={send}
        />
      </div>

      <ParticipantsPanel
        personas={personas}
        activePersona={session.active_persona}
        typing={typing}
        onMention={(p) => composerRef.current?.insertMention(p)}
      />

      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        project={project}
        sessionId={sessionId}
        result={exportResult}
        loading={exporting}
      />
    </div>
  )
}

function EmptyConversation({ personas, onPick }: { personas: PersonaView[]; onPick: (p: PersonaView) => void }) {
  const t = useTexts(chatTexts)
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        <Users className="size-5" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-slate-900">{t.emptyTitle}</h2>
      <p className="mt-1 max-w-md text-sm text-slate-500">
        {t.emptyHintBeforeAt} <span className="font-medium text-slate-700">@</span>
        {t.emptyHintAfterAt}
      </p>
      <div className="mt-5 flex max-w-xl flex-wrap justify-center gap-2">
        {personas.map((p) => (
          <button
            key={p.key}
            onClick={() => onPick(p)}
            className="flex items-center gap-2 rounded-full border bg-white py-1 pr-3 pl-1 text-sm transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <PersonaAvatar initials={p.initials} color={p.color} size="xs" className="rounded-full" />
            <span style={{ color: p.color.fg }} className="font-medium">
              @{p.name}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
