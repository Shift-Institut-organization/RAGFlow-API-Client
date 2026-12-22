import { readNdjson } from "@/lib/ndjson"

export interface Project {
  name: string
  ready: boolean
  persona_count: number
  session_count: number
}

export interface Persona {
  key: string
  name: string
  /** As written in the prompt, e.g. "52", "~45 Jahre" or "38 & 36". Empty if unknown. */
  age: string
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
  /** Who the user asked. Missing in older messages, which have "@Name" in their text. */
  to?: string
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

export interface ReportSummary {
  id: string
  created_at: string
}

export interface Report extends ReportSummary {
  markdown: string
}

/** The reason given by the backend, or the HTTP status if there is none. */
async function failureReason(res: Response): Promise<string> {
  const status = `${res.status} ${res.statusText}`
  try {
    const detail = (await res.json())?.detail
    if (!detail) return status
    return typeof detail === "string" ? detail : JSON.stringify(detail)
  } catch {
    // not JSON, e.g. an error page of a proxy
    return status
  }
}

async function fetchOk(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init)
  if (!res.ok) throw new Error(await failureReason(res))
  return res
}

async function get<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetchOk(url, { signal })
  return res.json()
}

async function post<T>(url: string): Promise<T> {
  const res = await fetchOk(url, { method: "POST" })
  return res.json()
}

async function remove(url: string): Promise<void> {
  await fetchOk(url, { method: "DELETE" })
}

const projectUrl = (project: string) => `/api/projects/${encodeURIComponent(project)}`
const sessionUrl = (project: string, id: string) => `${projectUrl(project)}/sessions/${encodeURIComponent(id)}`

const reportUrl = (project: string, id: string, reportId: string) =>
  `${sessionUrl(project, id)}/reports/${encodeURIComponent(reportId)}`

export const reportDownloadUrl = (project: string, id: string, reportId: string) =>
  `${reportUrl(project, id, reportId)}/download`

/** URL of a project's source document, opened at the given page in the browser's PDF viewer. */
export const sourceUrl = (project: string, document: string, page?: number) =>
  `${projectUrl(project)}/sources/${encodeURIComponent(document)}${page ? `#page=${page}` : ""}`

export const api = {
  projects: (signal?: AbortSignal) => get<Project[]>("/api/projects", signal),
  personas: (project: string, signal?: AbortSignal) => get<Persona[]>(`${projectUrl(project)}/personas`, signal),
  sessions: (project: string, signal?: AbortSignal) =>
    get<SessionSummary[]>(`${projectUrl(project)}/sessions`, signal),
  session: (project: string, id: string, signal?: AbortSignal) => get<Session>(sessionUrl(project, id), signal),
  createSession: (project: string) => post<Session>(`${projectUrl(project)}/sessions`),
  deleteSession: (project: string, id: string) => remove(sessionUrl(project, id)),
  reports: (project: string, id: string, signal?: AbortSignal) =>
    get<ReportSummary[]>(`${sessionUrl(project, id)}/reports`, signal),
  report: (project: string, id: string, reportId: string, signal?: AbortSignal) =>
    get<Report>(reportUrl(project, id, reportId), signal),
  createReport: (project: string, id: string) => post<ReportSummary>(`${sessionUrl(project, id)}/reports`),
  deleteReport: (project: string, id: string, reportId: string) => remove(reportUrl(project, id, reportId)),

  /**
   * Sends a message and passes on the events until the persona has answered.
   * Can't be cancelled on purpose: the backend would stop, and the answer would be lost.
   */
  async sendMessage(
    project: string,
    id: string,
    content: string,
    persona: string,
    onEvent: (event: ChatEvent) => void,
  ): Promise<void> {
    const res = await fetchOk(`${sessionUrl(project, id)}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, persona }),
    })
    if (!res.body) throw new Error(`${res.status} ${res.statusText}`)
    await readNdjson(res.body, (event) => onEvent(event as ChatEvent))
  },
}
