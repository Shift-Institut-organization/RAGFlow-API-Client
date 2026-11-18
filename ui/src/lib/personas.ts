import type { Persona } from "./api"

export interface PersonaColor {
  /** Avatar background */
  bg: string
  /** Name / accent text, readable on white */
  fg: string
  /** Subtle tint for highlights */
  soft: string
}

// Distinct, desaturated-enough hues that stay readable on a light background
const PALETTE: PersonaColor[] = [
  { bg: "#4f46e5", fg: "#4338ca", soft: "#eef2ff" }, // indigo
  { bg: "#059669", fg: "#047857", soft: "#ecfdf5" }, // emerald
  { bg: "#e11d48", fg: "#be123c", soft: "#fff1f2" }, // rose
  { bg: "#d97706", fg: "#b45309", soft: "#fffbeb" }, // amber
  { bg: "#0284c7", fg: "#0369a1", soft: "#f0f9ff" }, // sky
  { bg: "#9333ea", fg: "#7e22ce", soft: "#faf5ff" }, // purple
  { bg: "#0d9488", fg: "#0f766e", soft: "#f0fdfa" }, // teal
  { bg: "#ea580c", fg: "#c2410c", soft: "#fff7ed" }, // orange
]

export const USER_COLOR: PersonaColor = { bg: "#334155", fg: "#0f172a", soft: "#f1f5f9" }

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
