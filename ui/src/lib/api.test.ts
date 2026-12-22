import { beforeEach, describe, expect, it, vi } from "vitest"

import { api, sourceUrl, type ChatEvent } from "@/lib/api"
import { makeMessage } from "@/test/factories"

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
  return () => vi.unstubAllGlobals()
})

function streamOf(...chunks: Uint8Array[]): Response {
  return new Response(
    new ReadableStream({
      start(controller) {
        chunks.forEach((chunk) => controller.enqueue(chunk))
        controller.close()
      },
    }),
  )
}

async function receivedEvents(response: Response): Promise<ChatEvent[]> {
  fetchMock.mockResolvedValue(response)
  const events: ChatEvent[] = []
  await api.sendMessage("demo", "session-1", "Hello", "sandra_keller", (event) => events.push(event))
  return events
}

const typing: ChatEvent = { type: "typing", persona: "sandra_keller" }
const answer: ChatEvent = { type: "message", message: makeMessage({ role: "assistant", content: "Grüße" }) }

describe("sendMessage", () => {
  const bytes = new TextEncoder().encode(`${JSON.stringify(typing)}\n${JSON.stringify(answer)}\n`)

  it("reads one event per line", async () => {
    expect(await receivedEvents(streamOf(bytes))).toEqual([typing, answer])
  })

  it("reads events that are split anywhere, even inside an umlaut", async () => {
    const singleBytes = Array.from(bytes, (byte) => Uint8Array.of(byte))
    expect(await receivedEvents(streamOf(...singleBytes))).toEqual([typing, answer])
  })

  it("reads a last line without a line break", async () => {
    expect(await receivedEvents(streamOf(bytes.slice(0, -1)))).toEqual([typing, answer])
  })

  it("posts the text and who should answer", async () => {
    fetchMock.mockResolvedValue(streamOf())
    await api.sendMessage("my project", "session-1", "Hello", "sandra_keller", () => {})

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("/api/projects/my%20project/sessions/session-1/messages")
    expect(JSON.parse(String(init?.body))).toEqual({ content: "Hello", persona: "sandra_keller" })
  })

  it("fails with the reason given by the backend", async () => {
    await expect(receivedEvents(Response.json({ detail: "Session not found" }, { status: 404 }))).rejects.toThrow(
      "Session not found",
    )
  })
})

describe("other requests", () => {
  it("fail with the reason given by the backend", async () => {
    fetchMock.mockResolvedValue(Response.json({ detail: "Project not found" }, { status: 404 }))
    await expect(api.sessions("demo")).rejects.toThrow("Project not found")
  })

  it("fail with the status if the answer is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>", { status: 502, statusText: "Bad Gateway" }))
    await expect(api.projects()).rejects.toThrow("502 Bad Gateway")
  })
})

describe("cancelling", () => {
  it("passes the signal on to the request", async () => {
    fetchMock.mockResolvedValue(Response.json([]))
    const { signal } = new AbortController()
    await api.sessions("demo", signal)
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(signal)
  })
})

describe("sourceUrl", () => {
  it("encodes names and opens the PDF at the page", () => {
    expect(sourceUrl("my project", "a b.pdf", 3)).toBe("/api/projects/my%20project/sources/a%20b.pdf#page=3")
  })
})
