import { useLayoutEffect, useRef, type RefObject } from "react"

/** Closer to the end than this counts as "at the end". */
const TOLERANCE_PX = 80

interface StickToBottom {
  ref: RefObject<HTMLDivElement | null>
  onScroll: () => void
}

/** Starts at the end and follows new content, unless the user scrolled up to read. */
export function useStickToBottom(...content: unknown[]): StickToBottom {
  const ref = useRef<HTMLDivElement>(null)
  const atEnd = useRef(true)

  useLayoutEffect(() => {
    const el = ref.current
    if (el && atEnd.current) el.scrollTop = el.scrollHeight
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the content passed in changes
  }, content)

  const onScroll = () => {
    const el = ref.current
    if (el) atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < TOLERANCE_PX
  }

  return { ref, onScroll }
}
