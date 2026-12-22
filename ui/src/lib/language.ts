export const LANGUAGES = ["en", "de"] as const
export type Language = (typeof LANGUAGES)[number]
/** "auto" follows the browser. */
export type LanguageSetting = Language | "auto"

const FALLBACK: Language = "en"
const DEFAULT_LOCALES: Record<Language, string> = { en: "en-GB", de: "de-DE" }

const primary = (tag: string) => tag.toLowerCase().split("-")[0]

/** First language in the browser's list that the app supports, otherwise English. */
export function browserLanguage(browserLanguages: readonly string[]): Language {
  for (const tag of browserLanguages) {
    const match = LANGUAGES.find((language) => language === primary(tag))
    if (match) return match
  }
  return FALLBACK
}

export function resolveLanguage(setting: LanguageSetting, browserLanguages: readonly string[]): Language {
  return setting === "auto" ? browserLanguage(browserLanguages) : setting
}

/** Locale for dates. Keeps the browser's region, e.g. "de-AT", if it fits the language. */
export function resolveLocale(language: Language, browserLanguages: readonly string[]): string {
  return browserLanguages.find((tag) => primary(tag) === language) ?? DEFAULT_LOCALES[language]
}
