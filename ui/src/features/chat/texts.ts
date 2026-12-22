const en = {
  you: "You",
  assistant: "Assistant",

  loadFailed: "The session could not be loaded",
  sendFailed: "The message could not be sent",
  repliesInterrupted: "The connection was lost while the personas were answering",
  somethingWentWrong: "Something went wrong",
  couldNotReply: (name: string) => `${name} could not reply`,
  isTyping: "is typing",
  loading: "Loading session…",
  conversation: "Conversation",
  message: "Message",

  emptyTitle: "Start the discussion",
  /** The "@" is shown highlighted between these two parts. */
  emptyHintBeforeAt: "Tag one or more participants with",
  emptyHintAfterAt:
    " to ask them directly. Without a tag, the last addressed persona keeps the conversation going.",

  tagParticipant: "Tag a participant",
  replying: "Replying",
  repliesInOrder: "Replies in order from",
  placeholder: "Write a message…  Type @ to tag a participant",
  keyboardHint: "to send · Shift + Enter for new line",
  send: "Send",

  participants: (count: number) => `Participants · ${count}`,
  participantsHint: "Click a persona to tag them in your message.",
  active: "ACTIVE",

  source: (label: number) => `Source ${label}`,
  sources: "Sources",
  sourceNotAvailable: "Source not available",
  showLess: "Show less",
  showMore: "Show more",
  openPdf: "Open PDF",
  openPdfAtPage: (page: number) => `Open PDF at page ${page}`,
  onePage: (page: string) => `p. ${page}`,
  severalPages: (pages: string) => `pp. ${pages}`,
}

const de: typeof en = {
  you: "Sie",
  assistant: "Assistent",

  loadFailed: "Die Sitzung konnte nicht geladen werden",
  sendFailed: "Die Nachricht konnte nicht gesendet werden",
  repliesInterrupted: "Die Verbindung wurde unterbrochen, während die Personas geantwortet haben",
  somethingWentWrong: "Etwas ist schiefgelaufen",
  couldNotReply: (name) => `${name} konnte nicht antworten`,
  isTyping: "schreibt",
  loading: "Sitzung wird geladen…",
  conversation: "Gespräch",
  message: "Nachricht",

  emptyTitle: "Diskussion starten",
  emptyHintBeforeAt: "Erwähnen Sie eine oder mehrere Personas mit",
  emptyHintAfterAt:
    ", um sie direkt zu fragen. Ohne Erwähnung antwortet die Persona, die zuletzt angesprochen wurde.",

  tagParticipant: "Persona erwähnen",
  replying: "Es antwortet",
  repliesInOrder: "Es antworten nacheinander",
  placeholder: "Nachricht schreiben…  Mit @ eine Persona erwähnen",
  keyboardHint: "zum Senden · Umschalt + Enter für neue Zeile",
  send: "Senden",

  participants: (count) => `Teilnehmende · ${count}`,
  participantsHint: "Klicken Sie auf eine Persona, um sie in Ihrer Nachricht zu erwähnen.",
  active: "AKTIV",

  source: (label) => `Quelle ${label}`,
  sources: "Quellen",
  sourceNotAvailable: "Quelle nicht verfügbar",
  showLess: "Weniger anzeigen",
  showMore: "Mehr anzeigen",
  openPdf: "PDF öffnen",
  openPdfAtPage: (page) => `PDF auf Seite ${page} öffnen`,
  onePage: (page) => `S. ${page}`,
  severalPages: (pages) => `S. ${pages}`,
}

export const chatTexts = { en, de }
export type ChatTexts = typeof en
