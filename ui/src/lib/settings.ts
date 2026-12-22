import { useSyncExternalStore } from "react"

import {
  browserLanguage,
  LANGUAGES,
  resolveLanguage,
  resolveLocale,
  type Language,
  type LanguageSetting,
} from "@/lib/language"

export interface Settings {
  language: LanguageSetting
}

export const DEFAULT_SETTINGS: Settings = { language: "auto" }

const STORAGE_KEY = "converser.settings"

const isLanguageSetting = (value: unknown): value is LanguageSetting =>
  value === "auto" || LANGUAGES.some((language) => language === value)

/** Reads saved settings. Unknown or broken values fall back to the default. */
export function parseSettings(saved: string | null): Settings {
  if (!saved) return DEFAULT_SETTINGS
  try {
    const value: unknown = JSON.parse(saved)
    if (typeof value !== "object" || value === null || !("language" in value)) return DEFAULT_SETTINGS
    return { language: isLanguageSetting(value.language) ? value.language : DEFAULT_SETTINGS.language }
  } catch {
    // not JSON, e.g. edited by hand
    return DEFAULT_SETTINGS
  }
}

function loadSettings(): Settings {
  try {
    return parseSettings(localStorage.getItem(STORAGE_KEY))
  } catch {
    // the browser blocks storage
    return DEFAULT_SETTINGS
  }
}

let settings = loadSettings()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

export function updateSettings(changes: Partial<Settings>): void {
  settings = { ...settings, ...changes }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // the browser blocks storage: the setting still applies until the page is closed
  }
  notify()
}

// Changed in another tab
window.addEventListener("storage", (event) => {
  if (event.key !== null && event.key !== STORAGE_KEY) return
  settings = loadSettings()
  notify()
})
// Changed in the browser's own settings
window.addEventListener("languagechange", notify)

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSettings = () => settings
const getLanguage = () => resolveLanguage(settings.language, navigator.languages)
const getLocale = () => resolveLocale(getLanguage(), navigator.languages)
const getBrowserLanguage = () => browserLanguage(navigator.languages)

export const useSettings = (): Settings => useSyncExternalStore(subscribe, getSettings)
export const useLanguage = (): Language => useSyncExternalStore(subscribe, getLanguage)
/** Locale for formatting dates and times. */
export const useLocale = (): string => useSyncExternalStore(subscribe, getLocale)
/** The language "auto" stands for in this browser. */
export const useBrowserLanguage = (): Language => useSyncExternalStore(subscribe, getBrowserLanguage)

/** For toasts and other code outside of rendering. In components, use `useTexts`. */
export function getTexts<T>(texts: Record<Language, T>): T {
  return texts[getLanguage()]
}

/** Texts of a feature in the current language. */
export function useTexts<T>(texts: Record<Language, T>): T {
  return texts[useLanguage()]
}
