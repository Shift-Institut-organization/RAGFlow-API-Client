const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

interface Formatters {
  time: Intl.DateTimeFormat
  day: Intl.DateTimeFormat
  full: Intl.DateTimeFormat
  date: Intl.DateTimeFormat
  dateTime: Intl.DateTimeFormat
  relative: Intl.RelativeTimeFormat
  relativeShort: Intl.RelativeTimeFormat
}

// Creating Intl formatters is slow, and long chats need them for every message
const cache = new Map<string, Formatters>()

function formatters(locale: string): Formatters {
  const cached = cache.get(locale)
  if (cached) return cached
  const created: Formatters = {
    time: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }),
    day: new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }),
    full: new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short" }),
    date: new Intl.DateTimeFormat(locale),
    dateTime: new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }),
    relative: new Intl.RelativeTimeFormat(locale, { numeric: "auto" }),
    relativeShort: new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" }),
  }
  cache.set(locale, created)
  return created
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export const formatTime = (iso: string, locale: string): string => formatters(locale).time.format(new Date(iso))
export const formatFull = (iso: string, locale: string): string => formatters(locale).full.format(new Date(iso))

export const formatDateTime = (iso: string, locale: string): string =>
  formatters(locale).dateTime.format(new Date(iso))

export function dayKey(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/** "Today", "Yesterday" or the date, in the language of the locale. */
export function formatDay(iso: string, locale: string): string {
  const { day, relative } = formatters(locale)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (dayKey(iso) === dayKey(today.toISOString())) return capitalize(relative.format(0, "day"))
  if (dayKey(iso) === dayKey(yesterday.toISOString())) return capitalize(relative.format(-1, "day"))
  return day.format(new Date(iso))
}

/** "5 min ago", "2 hr ago", or the date after a week. */
export function formatRelative(iso: string, locale: string): string {
  const { date, relativeShort } = formatters(locale)
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < MINUTE) return relativeShort.format(0, "second")
  if (seconds < HOUR) return relativeShort.format(-Math.floor(seconds / MINUTE), "minute")
  if (seconds < DAY) return relativeShort.format(-Math.floor(seconds / HOUR), "hour")
  if (seconds < 7 * DAY) return relativeShort.format(-Math.floor(seconds / DAY), "day")
  return date.format(new Date(iso))
}
