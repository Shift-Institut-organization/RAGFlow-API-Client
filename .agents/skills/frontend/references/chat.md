# Chat: streaming, scrolling, mentions, citations

## How a message works

`api.sendMessage` posts the text and reads the answer as NDJSON, one JSON event per line:

| Event | Meaning |
|---|---|
| `message` | a finished message, from the user or a persona |
| `typing` | this persona is answering now |
| `error` | this persona could not reply |
| `done` | all finished, with the updated session data |

- Exactly one persona answers a message. Answers arrive complete, not word by word.
- Events are handled in one reducer (`chatState.ts`), a plain function with tests.
- Reading the stream and handling events are separate. Reading belongs to `lib/ndjson.ts`.
- A network chunk can end in the middle of a line. Keep the rest until the next chunk, and handle the last line without a line break.
- When the chat is closed or switched, the request keeps running on purpose: if it is cancelled, the backend stops and the answer is lost.
- The backend saves the user's message first and sends it back. If sending fails before that, the text goes back into the field. After that it must not, or it would be sent twice.
- While a persona answers, sending is blocked. Typing stays possible.

## Messages

- Messages of the same author within five minutes form a group (`groupMessages.ts`).
- Use `message.id` as `key`, never the index.
- Scroll to the end only if the user is already near the end. Never pull them down while they read.

## Mentions

- A message has exactly one recipient, `message.to`. It is shown in front of the message and is never part of the text.
- The sidebar, the @ button and typing "@" all only change the recipient. It stays until someone else is chosen.
- A finished "@Name" is taken out of the text. It is matched by the full name (`@Dr. Thomas Weigand`). Names contain spaces and dots, so don't split at spaces.
- Find tags only with the functions in `mentions.ts`. They check longer names first, so "@Anna" doesn't match inside "@Anna Meier".
- Older messages have no `to` and keep their tags in the text. They must still be shown correctly.

## Citations

- Answers contain `[ID:n]`, which refers to `message.references["n"]`. The number shown is `n + 1`.
- Large PDFs are split into parts (`report_p021-040.pdf`). Show the pages of the original document, but open the part at its own page (`citations.ts`).
- The passage is raw text from the PDF, sometimes with `<table>` code. `parsePassage.ts` turns it into paragraphs and tables.
- A reference can be missing. Show the number as unavailable instead of crashing.
- Markdown is rendered with `react-markdown`. Never use `dangerouslySetInnerHTML` for answers.
