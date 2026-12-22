import type { Persona } from "./api"

export interface PersonaColor {
  /** Avatar background */
  bg: string
  /** Name / accent text, readable on the background */
  fg: string
  /** Subtle tint for highlights */
  soft: string
}

/** The values are in index.css, for light and dark mode. */
const color = (name: string): PersonaColor => ({
  bg: `var(--persona-${name}-bg)`,
  fg: `var(--persona-${name}-fg)`,
  soft: `var(--persona-${name}-soft)`,
})

const PALETTE = ["indigo", "emerald", "rose", "amber", "sky", "purple", "teal", "orange"].map(color)

export const USER_COLOR = color("user")

export interface PersonaView extends Persona {
  color: PersonaColor
  initials: string
}

export function initials(name: string): string {
  const words = name
    .replace(/\(.*?\)/g, "")
    .split(/[\s\-_/]+/)
    .filter((w) => w && /^[A-Za-zÄÖÜäöüß]/.test(w) && !/^(dr|dipl|ing|prof)\.?$/i.test(w.replace(/\.$/, "")))
  if (words.length === 0) return name.slice(0, 2).toUpperCase()
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[words.length - 1][0]).toUpperCase()
}

export function decoratePersonas(personas: Persona[]): PersonaView[] {
  return personas.map((p, idx) => ({ ...p, color: PALETTE[idx % PALETTE.length], initials: initials(p.name) }))
}
