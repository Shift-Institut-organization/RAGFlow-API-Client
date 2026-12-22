const en = {
  appSubtitle: "Persona workspace",
  projects: "Projects",
  projectNotReady: "Not populated yet: run the Bruno Populator first",
  sessions: "Sessions",
  newSession: "New session",
  noSessions: "No sessions yet.",
  sessionOptions: (title: string) => `Options for "${title}"`,
  deleteSession: "Delete session",
  deleteSessionTitle: (title: string) => `Delete "${title}"?`,
  deleteSessionHint: "The conversation and its reports will be deleted for everyone. This cannot be undone.",
  messageCount: (count: number) => (count === 1 ? "1 message" : `${count} messages`),

  projectsFailed: "Could not load projects",
  sessionsFailed: "Could not load sessions",
  personasFailed: "Could not load personas",
  createFailed: "Could not create a session",
  deleteFailed: "Could not delete the session",

  welcome: (personaCount: number) =>
    `${personaCount} personas are ready to discuss. Start a new session or pick an existing one from the sidebar.`,
  selectProject: "Select a project",
  selectProjectHint: "Choose a populated project on the left to talk to its personas.",
}

const de: typeof en = {
  appSubtitle: "Persona-Arbeitsbereich",
  projects: "Projekte",
  projectNotReady: "Noch nicht eingerichtet: Führen Sie zuerst den Bruno Populator aus",
  sessions: "Sitzungen",
  newSession: "Neue Sitzung",
  noSessions: "Noch keine Sitzungen.",
  sessionOptions: (title) => `Optionen für „${title}“`,
  deleteSession: "Sitzung löschen",
  deleteSessionTitle: (title) => `„${title}“ löschen?`,
  deleteSessionHint:
    "Das Gespräch und die zugehörigen Berichte werden für alle gelöscht. Das lässt sich nicht rückgängig machen.",
  messageCount: (count) => (count === 1 ? "1 Nachricht" : `${count} Nachrichten`),

  projectsFailed: "Projekte konnten nicht geladen werden",
  sessionsFailed: "Sitzungen konnten nicht geladen werden",
  personasFailed: "Personas konnten nicht geladen werden",
  createFailed: "Sitzung konnte nicht erstellt werden",
  deleteFailed: "Sitzung konnte nicht gelöscht werden",

  welcome: (personaCount) =>
    `${personaCount} Personas sind bereit für die Diskussion. Starten Sie eine neue Sitzung oder wählen Sie links eine bestehende aus.`,
  selectProject: "Projekt auswählen",
  selectProjectHint: "Wählen Sie links ein eingerichtetes Projekt, um mit den Personas zu sprechen.",
}

export const sessionTexts = { en, de }
