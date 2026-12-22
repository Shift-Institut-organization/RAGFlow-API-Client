/** "~45 Jahre" already says it, "52" and "38 & 36" don't. */
const hasUnit = (age: string) => /[a-z]/i.test(age)

const en = {
  you: "You",
  assistant: "Assistant",

  loadFailed: "The session could not be loaded",
  sendFailed: "The message could not be sent",
  repliesInterrupted: "The connection was lost while the persona was answering",
  somethingWentWrong: "Something went wrong",
  couldNotReply: (name: string) => `${name} could not reply`,
  isTyping: "is typing",
  loading: "Loading session…",
  conversation: "Conversation",
  message: "Message",

  emptyTitle: "Start the discussion",
  emptyHint: "Choose who should answer. You can change this at any time, for example by typing @ and a name.",

  choosePersona: "Choose who answers",
  answers: (name: string) => `${name} answers`,
  placeholder: "Write a message…",
  keyboardHint: "to send · Shift + Enter for new line",
  send: "Send",

  participants: (count: number) => `Participants · ${count}`,
  participantsHint: "The selected persona answers your next message.",
  active: "SELECTED",
  age: (age: string) => (hasUnit(age) ? age : `${age} years old`),

  source: (label: number) => `Source ${label}`,
  sources: "Sources",
  sourceNotAvailable: "Source not available",
  openPdf: "Open PDF",
  pdfPart: (first: number, last: number) => `The PDF contains pages ${first}–${last} of the document.`,
  openPdfAtPage: (page: number) => `Open PDF at page ${page}`,
  onePage: (page: string) => `p. ${page}`,
  severalPages: (pages: string) => `pp. ${pages}`,
}

const de: typeof en = {
  you: "Sie",
  assistant: "Assistent",

  loadFailed: "Die Sitzung konnte nicht geladen werden",
  sendFailed: "Die Nachricht konnte nicht gesendet werden",
  repliesInterrupted: "Die Verbindung wurde unterbrochen, während die Persona geantwortet hat",
  somethingWentWrong: "Etwas ist schiefgelaufen",
  couldNotReply: (name) => `${name} konnte nicht antworten`,
  isTyping: "schreibt",
  loading: "Sitzung wird geladen…",
  conversation: "Gespräch",
  message: "Nachricht",

  emptyTitle: "Diskussion starten",
  emptyHint:
    "Wählen Sie, wer antworten soll. Das können Sie jederzeit ändern, zum Beispiel mit @ und einem Namen.",

  choosePersona: "Auswählen, wer antwortet",
  answers: (name) => `${name} antwortet`,
  placeholder: "Nachricht schreiben…",
  keyboardHint: "zum Senden · Umschalt + Enter für neue Zeile",
  send: "Senden",

  participants: (count) => `Teilnehmende · ${count}`,
  participantsHint: "Die ausgewählte Persona beantwortet Ihre nächste Nachricht.",
  active: "AUSGEWÄHLT",
  age: (age) => (hasUnit(age) ? age : `${age} Jahre`),

  source: (label) => `Quelle ${label}`,
  sources: "Quellen",
  sourceNotAvailable: "Quelle nicht verfügbar",
  openPdf: "PDF öffnen",
  pdfPart: (first, last) => `Das PDF enthält die Seiten ${first}–${last} des Dokuments.`,
  openPdfAtPage: (page) => `PDF auf Seite ${page} öffnen`,
  onePage: (page) => `S. ${page}`,
  severalPages: (pages) => `S. ${pages}`,
}

export const chatTexts = { en, de }
export type ChatTexts = typeof en
