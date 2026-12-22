import { useEffect, useReducer } from "react"

import { chatReducer, type ChatState } from "@/features/chat/chatState"
import { chatTexts } from "@/features/chat/texts"
import { api } from "@/lib/api"
import { getTexts } from "@/lib/settings"
import { toastError } from "@/lib/toastError"

interface ConversationControls {
  state: ChatState
  send: (content: string, mentions: string[]) => Promise<void>
}

/** Loads a session and sends messages in it. `onSessionChanged` is called after every round. */
export function useConversation(project: string, sessionId: string, onSessionChanged: () => void): ConversationControls {
  const [state, dispatch] = useReducer(chatReducer, { status: "loading" })

  useEffect(() => {
    const controller = new AbortController()
    api
      .session(project, sessionId, controller.signal)
      .then((session) => {
        if (!controller.signal.aborted) dispatch({ type: "loaded", session })
      })
      .catch((e) => {
        if (!controller.signal.aborted) toastError(getTexts(chatTexts).loadFailed, e)
      })
    return () => controller.abort()
  }, [project, sessionId])

  const send = async (content: string, mentions: string[]) => {
    dispatch({ type: "sendStarted" })
    try {
      await api.sendMessage(project, sessionId, content, mentions, (event) => dispatch({ type: "received", event }))
    } catch (e) {
      toastError(getTexts(chatTexts).sendFailed, e)
    } finally {
      dispatch({ type: "sendEnded" })
      onSessionChanged()
    }
  }

  return { state, send }
}
