import { useEffect, useReducer, useState } from "react"

import { chatReducer, type ChatState } from "@/features/chat/chatState"
import { chatTexts } from "@/features/chat/texts"
import { api } from "@/lib/api"
import { getTexts } from "@/lib/settings"
import { errorReason, toastError } from "@/lib/toastError"

interface ConversationControls {
  state: ChatState
  /** Resolves when all personas have answered. False if the message never reached the backend. */
  send: (content: string, mentions: string[]) => Promise<boolean>
  retry: () => void
}

/** Loads a session and sends messages in it. `onSessionChanged` is called after every round. */
export function useConversation(project: string, sessionId: string, onSessionChanged: () => void): ConversationControls {
  const [state, dispatch] = useReducer(chatReducer, { status: "loading" })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api
      .session(project, sessionId, controller.signal)
      .then((session) => {
        if (!controller.signal.aborted) dispatch({ type: "loaded", session })
      })
      .catch((e) => {
        if (!controller.signal.aborted) dispatch({ type: "loadFailed", reason: errorReason(e) })
      })
    return () => controller.abort()
  }, [project, sessionId, attempt])

  const retry = () => {
    dispatch({ type: "loadStarted" })
    setAttempt((n) => n + 1)
  }

  const send = async (content: string, mentions: string[]) => {
    // The backend saves the message first and sends it back. From then on it must not be sent again.
    let accepted = false
    dispatch({ type: "sendStarted" })
    try {
      await api.sendMessage(project, sessionId, content, mentions, (event) => {
        if (event.type === "message") accepted = true
        dispatch({ type: "received", event })
      })
    } catch (e) {
      const t = getTexts(chatTexts)
      toastError(accepted ? t.repliesInterrupted : t.sendFailed, e)
    } finally {
      dispatch({ type: "sendEnded" })
      onSessionChanged()
    }
    return accepted
  }

  return { state, send, retry }
}
