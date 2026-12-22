import { useSyncExternalStore } from "react"

import {
  browserLanguage,
  LANGUAGES,
  resolveLanguage,
  resolveLocale,
  type Language,
  type LanguageSetting,
} from "@/lib/language"
import { resolveTheme, THEMES, type Theme, type ThemeSetting } from "@/lib/theme"

export interface Settings {
  language: LanguageSetting
  theme: ThemeSetting
}

export const DEFAULT_SETTINGS: Settings = { language: "auto", theme: "auto" }

const STORAGE_KEY = "converser.settings"

/** `value` if it is one of the options, otherwise "auto". */
const oneOf = <T extends string>(options: readonly T[], value: unknown): T | "auto" =>
  options.find((option) => option === value) ?? "auto"

/** Reads saved settings. Unknown or broken values fall back to the default. */
export function parseSettings(text: string | null): Settings {
  if (!text) return DEFAULT_SETTINGS
  try {
    const value: unknown = JSON.parse(text)
    if (typeof value !== "object" || value === null) return DEFAULT_SETTINGS
    const saved: Partial<Record<keyof Settings, unknown>> = value
    return { language: oneOf(LANGUAGES, saved.language), theme: oneOf(THEMES, saved.theme) }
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
// Changed in the system settings
const systemDarkMode = window.matchMedia("(prefers-color-scheme: dark)")
systemDarkMode.addEventListener("change", notify)

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const getSettings = () => settings
const getLanguage = () => resolveLanguage(settings.language, navigator.languages)
const getLocale = () => resolveLocale(getLanguage(), navigator.languages)
const getTheme = () => resolveTheme(settings.theme, systemDarkMode.matches)
const getBrowserLanguage = () => browserLanguage(navigator.languages)

export const useSettings = (): Settings => useSyncExternalStore(subscribe, getSettings)
export const useLanguage = (): Language => useSyncExternalStore(subscribe, getLanguage)
export const useTheme = (): Theme => useSyncExternalStore(subscribe, getTheme)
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
