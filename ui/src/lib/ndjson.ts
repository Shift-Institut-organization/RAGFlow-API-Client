/** Reads a response with one JSON value per line and passes on each value as soon as it arrives. */
export async function readNdjson(body: ReadableStream<BufferSource>, onValue: (value: unknown) => void): Promise<void> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader()
  const emit = (line: string) => {
    if (line.trim()) onValue(JSON.parse(line))
  }

  let rest = "" // a network chunk can end in the middle of a line
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    const lines = (rest + value).split("\n")
    rest = lines.pop() ?? ""
    lines.forEach(emit)
  }
  emit(rest)
}
