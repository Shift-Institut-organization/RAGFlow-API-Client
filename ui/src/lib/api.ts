export interface Project {
  name: string
  ready: boolean
  persona_count: number
  session_count: number
}

export interface Persona {
  key: string
  name: string
  role: string
}

export interface SessionSummary {
  id: string
  title: string
  created_at: string
  updated_at: string
  message_count: number
}

export interface Reference {
  document: string
  pages: number[]
  passage: string
  similarity: number | null
}

export interface ChatMessage {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: string
  persona?: string
  mentions?: string[]
  turn_file?: string
  /** Cited RAGFlow chunks, keyed by the n in "[ID:n]" */
  references?: Record<string, Reference>
}

export interface Session {
  id: string
  project: string
  title: string
  created_at: string
  updated_at: string
  active_persona: string
  messages: ChatMessage[]
}

export type ChatEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "typing"; persona: string }
  | { type: "error"; error: string; persona?: string }
  | { type: "done"; session: Omit<Session, "messages"> }

export interface ExportResult {
  path: string
  markdown: string
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init)
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`
    try {
      const body = await res.json()
      if (body?.detail) detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail)
    } catch {
      // keep status text
    }
    throw new Error(detail)
  }
  return res.json() as Promise<T>
}

const p = (project: string) => `/api/projects/${encodeURIComponent(project)}`

/** URL of a project's source document, opened at the given page in the browser's PDF viewer. */
export const sourceUrl = (project: string, document: string, page?: number) =>
  `${p(project)}/sources/${encodeURIComponent(document)}${page ? `#page=${page}` : ""}`

export const api = {
  projects: () => request<Project[]>("/api/projects"),
  personas: (project: string) => request<Persona[]>(`${p(project)}/personas`),
  sessions: (project: string) => request<SessionSummary[]>(`${p(project)}/sessions`),
  createSession: (project: string) => request<Session>(`${p(project)}/sessions`, { method: "POST" }),
  session: (project: string, id: string) => request<Session>(`${p(project)}/sessions/${id}`),
  exportSession: (project: string, id: string) =>
    request<ExportResult>(`${p(project)}/sessions/${id}/export`, { method: "POST" }),
  openExport: (project: string, id: string) =>
    request<{ path: string }>(`${p(project)}/sessions/${id}/export/open`, { method: "POST" }),
  revealExport: (project: string, id: string) =>
    request<{ path: string }>(`${p(project)}/sessions/${id}/export/reveal`, { method: "POST" }),

  /** Send a message and stream back conversation events (NDJSON) as personas reply. */
  async sendMessage(
    project: string,
    id: string,
    content: string,
    mentions: string[],
    onEvent: (event: ChatEvent) => void,
  ): Promise<void> {
    const res = await fetch(`${p(project)}/sessions/${id}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, mentions }),
    })
    if (!res.ok || !res.body) {
      let detail = `${res.status} ${res.statusText}`
      try {
        detail = (await res.json()).detail ?? detail
      } catch {
        // keep status text
      }
      throw new Error(detail)
    }
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ""
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += value
      const lines = buffer.split("\n")
      buffer = lines.pop() ?? ""
      for (const line of lines) {
        if (line.trim()) onEvent(JSON.parse(line) as ChatEvent)
      }
    }
    if (buffer.trim()) onEvent(JSON.parse(buffer) as ChatEvent)
  },
}
