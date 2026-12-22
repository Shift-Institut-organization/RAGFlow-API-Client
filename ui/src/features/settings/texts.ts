import type { Language } from "@/lib/language"

const en = {
  settings: "Settings",
  description: "Saved in this browser.",
  language: "Language",
  browserDefault: (languageName: string) => `Browser default (${languageName})`,
  theme: "Appearance",
  systemDefault: "System default",
  light: "Light",
  dark: "Dark",
}

const de: typeof en = {
  settings: "Einstellungen",
  description: "Werden in diesem Browser gespeichert.",
  language: "Sprache",
  browserDefault: (languageName) => `Browser-Standard (${languageName})`,
  theme: "Darstellung",
  systemDefault: "Systemstandard",
  light: "Hell",
  dark: "Dunkel",
}

export const settingsTexts = { en, de }

/** Shown in their own language, so everyone finds theirs. */
export const LANGUAGE_NAMES: Record<Language, string> = { en: "English", de: "Deutsch" }
