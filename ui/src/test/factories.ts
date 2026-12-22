import type { ChatMessage, Persona, Project, Session, SessionSummary } from "@/lib/api"
import { decoratePersonas, type PersonaView } from "@/lib/personas"

const TIMESTAMP = "2026-01-15T10:00:00.000Z"

/** "Sandra Keller" gets the key "sandra_keller". */
export const makePersona = (name: string, role = "", age = ""): Persona => ({
  key: name.toLowerCase().replace(/[^a-z]+/g, "_"),
  name,
  age,
  role,
})

export const makePersonaViews = (...names: string[]): PersonaView[] =>
  decoratePersonas(names.map((name) => makePersona(name)))

export const makeMessage = (overrides: Partial<ChatMessage> = {}): ChatMessage => ({
  id: "message-1",
  role: "user",
  content: "Hello",
  timestamp: TIMESTAMP,
  ...overrides,
})

export const makeSession = (overrides: Partial<Session> = {}): Session => ({
  id: "session-1",
  project: "demo",
  title: "First session",
  created_at: TIMESTAMP,
  updated_at: TIMESTAMP,
  active_persona: "sandra_keller",
  messages: [],
  ...overrides,
})

export const makeSessionSummary = (overrides: Partial<SessionSummary> = {}): SessionSummary => ({
  id: "session-1",
  title: "First session",
  created_at: TIMESTAMP,
  updated_at: TIMESTAMP,
  message_count: 0,
  ...overrides,
})

export const makeProject = (name: string, overrides: Partial<Project> = {}): Project => ({
  name,
  ready: true,
  persona_count: 2,
  session_count: 1,
  ...overrides,
})
