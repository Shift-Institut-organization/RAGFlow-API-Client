import { useMemo } from "react"

import { parsePassage } from "@/features/chat/parsePassage"
import type { PersonaColor } from "@/lib/personas"

/** The cited text of a document. */
export function Passage({ text, color }: { text: string; color: PersonaColor }) {
  const blocks = useMemo(() => parsePassage(text), [text])
  return (
    <blockquote
      className="space-y-2.5 border-l-2 pl-3.5 text-sm leading-relaxed wrap-anywhere text-foreground"
      style={{ borderColor: color.bg }}
    >
      {blocks.map((block, index) =>
        block.type === "table" ? <PassageTable key={index} rows={block.rows} /> : <p key={index}>{block.text}</p>,
      )}
    </blockquote>
  )
}

function PassageTable({ rows }: { rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="border-collapse text-xs wrap-normal">
        <tbody>
          {rows.map((cells, row) => (
            <tr key={row}>
              {cells.map((cell, column) => (
                <td key={column} className="min-w-16 border px-2 py-1 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
