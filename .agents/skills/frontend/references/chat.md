# Chat: streaming, scrolling, mentions, citations

## How a message works

`api.sendMessage` posts the text and reads the answer as NDJSON, one JSON event per line:

| Event | Meaning |
|---|---|
| `message` | a finished message, from the user or a persona |
| `typing` | this persona is answering now |
| `error` | this persona could not reply; others may still follow |
| `done` | all finished, with the updated session data |

- Several personas can answer one message, one after the other. Answers arrive complete, not word by word.
- Events are handled in one reducer (`chatState.ts`), a plain function with tests.
- Reading the stream and handling events are separate. Reading belongs to `lib/ndjson.ts`.
- A network chunk can end in the middle of a line. Keep the rest until the next chunk, and handle the last line without a line break.
- When the chat is closed or switched, the request keeps running on purpose: if it is cancelled, the backend stops and the remaining personas never answer.
- The backend saves the user's message first and sends it back. If sending fails before that, the text goes back into the field. After that it must not, or it would be sent twice.
- While personas answer, sending is blocked. Typing stays possible.

## Messages

- Messages of the same author within five minutes form a group (`groupMessages.ts`).
- Use `message.id` as `key`, never the index.
- Scroll to the end only if the user is already near the end. Never pull them down while they read.

## Mentions

- Tagging is matched by the persona's full name (`@Dr. Thomas Weigand`). Names contain spaces and dots, so don't split at spaces.
- Find tags only with the functions in `mentions.ts`. They check longer names first, so "@Anna" doesn't match inside "@Anna Meier".
- Each persona can be tagged once per message. The order in the text is the order of the replies.
- Without a tag, the active persona answers.

## Citations

- Answers contain `[ID:n]`, which refers to `message.references["n"]`. The number shown is `n + 1`.
- A reference can be missing. Show the number as unavailable instead of crashing.
- Markdown is rendered with `react-markdown`. Never use `dangerouslySetInnerHTML` for answers.
