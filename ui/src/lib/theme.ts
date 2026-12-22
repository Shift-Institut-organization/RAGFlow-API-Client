export const THEMES = ["light", "dark"] as const
export type Theme = (typeof THEMES)[number]
/** "auto" follows the system */
export type ThemeSetting = Theme | "auto"

export const resolveTheme = (setting: ThemeSetting, systemIsDark: boolean): Theme => {
  if (setting !== "auto") return setting
  return systemIsDark ? "dark" : "light"
}
