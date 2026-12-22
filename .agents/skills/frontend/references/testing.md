# Testing

| Tool | For |
|---|---|
| [Vitest](https://vitest.dev) | runs the tests, uses the existing Vite config |
| [Testing Library](https://testing-library.com/docs/react-testing-library/intro/) with `user-event` | uses components like a user: click, type, read |
| `@testing-library/jest-dom` | readable checks such as `toBeDisabled()` |
| `happy-dom` | simulated browser for the tests |

In `ui/`:

| Command | What it does |
|---|---|
| `npm test` | runs all tests once |
| `npm run test:watch` | runs them again on every change |
| `npm test -- Composer` | only the test files with "Composer" in their name |

The setup is in `ui/vite.config.ts` and `ui/src/test/setup.ts`.

Not used for now: `jsdom` (its current version needs a newer Node), MSW (needs a newer TypeScript, and we only have one `api` object to replace), Playwright (worth adding when complete flows need testing; it could run against `start_ui.py --mock`).

## What to test

1. **Plain functions first**, they are quick to test and hold most of the logic: `extractMentions`, message grouping, the chat reducer, reading the NDJSON stream, `formatPages`, `initials`.
2. **Hooks and components with behavior:** `Enter` sends, tagging with the keyboard, loading / error / empty states, retry, a failed message keeps the text.
3. **Every fixed bug** gets a test that fails without the fix.

Don't test: shadcn components, CSS classes, exact markup, big snapshots.

## How

- Test files sit next to the code: `mentions.ts` and `mentions.test.ts`.
- Test what the user sees. Find elements by role or label (`getByRole("button", { name: "Send" })`), not by class or test id.
- Replace the `api` object, not `fetch`. Only the tests of `lib/api.ts` replace `fetch`.
- No real backend, no RAGFlow, no waiting with fixed times (`findBy...` waits by itself).
- Test data comes from the helpers in `src/test/factories.ts`, such as `makeMessage({ role: "user" })`. To control when an answer arrives, use `deferred()` from `src/test/deferred.ts`.
- Tests run in English. For German, use `updateSettings({ language: "de" })`. The setup resets it after each test.
- Known bugs are written as `it.fails`: the test passes as long as the bug exists. When you fix the bug, change it to a normal `it`.
- **Before refactoring** a part without tests, write tests for what it does today. Then change it.

```ts
import { describe, expect, it } from "vitest"

import { extractMentions } from "@/features/chat/mentions"
import { makePersonaViews } from "@/test/factories"

describe("extractMentions", () => {
  it("returns personas in the order they are tagged", () => {
    const personas = makePersonaViews("Sandra Keller", "Martin Albrecht")
    expect(extractMentions("@Martin Albrecht and @Sandra Keller, agree?", personas)).toEqual([
      "martin_albrecht",
      "sandra_keller",
    ])
  })
})
```
