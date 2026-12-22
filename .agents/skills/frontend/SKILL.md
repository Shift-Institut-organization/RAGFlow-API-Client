---
name: frontend
description: Rules for the Converser UI in ui/ (React 19, TypeScript, Tailwind 4, shadcn). Use for ANY work on the chat frontend - new components, refactoring, hooks, API calls, error handling, styling, UI texts or frontend tests.
---

# Frontend skill (Converser UI)

Stack: React 19, TypeScript (strict), Vite, Tailwind 4, shadcn/ui on Radix. The backend is the FastAPI app in `src/converse_ui`.

Read a reference only when the task needs it:

| Task | Read |
|---|---|
| Styling, colors, spacing, icons, shadcn components | [references/design.md](references/design.md) |
| Messages, streaming, scrolling, @mentions, citations | [references/chat.md](references/chat.md) |
| Buttons, popups, keyboard use, focus, labels | [references/accessibility.md](references/accessibility.md) |
| Writing or changing tests | [references/testing.md](references/testing.md) |

**When refactoring:** keep the behavior the same, move one thing at a time, and run the [final check](#8-final-check) after each step. Report bugs you find instead of silently fixing them in the same change.

---

## 1. Structure

```
src/
  App.tsx           language, theme, and the choice between workspace and report page
  Workspace.tsx     puts the features together, nothing else
  features/
    chat/           components, hooks, plain functions, texts.ts and tests of the chat
    sessions/       projects and session list
    export/         conversation reports and their page
    settings/       settings dialog
  components/       used by two or more features (e.g. ErrorBoundary, ConfirmDialog, LoadError)
  components/ui/    shadcn components
  lib/              api.ts and helpers without React
```

- Keep code next to the code that changes with it. Move it to `components/` or `lib/` only when a second feature really uses it.
- Features don't import from each other. `Workspace.tsx` connects them through props and callbacks, e.g. `exportButton` of `ChatView`.
- Import files directly. No `index.ts` files that only re-export.

## 2. Components

- **One component, one job.** Split when a part has its own job, state or name. Take a closer look above about 150 lines, but don't split only to make a file shorter.
- **Little nesting.** Return early for loading, error and empty. No nested ternaries in JSX. If a `.map()` body is longer than a few lines, make it a component.
- **No render functions** (`renderHeader()`) and no components defined inside components. Make a real component.
- **Reuse before building.** Look in `components/ui`, then `components/`. Extract on the second real use, not before.
- **Few props.** Many boolean props mean it should be two components, or take `children`.
- No wrapper components that only pass props through.

```tsx
// Before: 60 lines of JSX and logic inside messages.map()
{messages.map((msg, idx) => {
  const prev = messages[idx - 1]
  const newDay = !prev || dayKey(prev.timestamp) !== dayKey(msg.timestamp)
  // ... author, color, initials, then three nested conditions in the JSX
})}

// After: the grouping is a tested function, the row is a component
{groupMessages(messages).map((group) => (
  <MessageGroup key={group.id} group={group} personas={personas} />
))}
```

## 3. Logic

Components show things. Hooks connect state to React. Plain functions do the thinking.

| Kind of code | Where | Example |
|---|---|---|
| Calculations, parsing, formatting | plain function, no React | `extractMentions(text, personas)` |
| State, effects, calling the API | hook | `useSession(project, sessionId)` |
| Layout and events | component | `Composer` |

- Put as much as possible into plain functions. They are the easiest to read and test.
- Don't move everything into one big hook. One hook, one topic, just like components.
- **Calculate, don't sync.** If a value follows from props or state, calculate it while rendering. Never copy it into state with `useEffect`.
- `useEffect` is only for things outside React: requests, timers, the DOM, the URL. Always clean up. Reactions to a click belong in the click handler.
- Several `useState` that change together become one `useReducer` or one status object, see [section 6](#6-errors-and-states).
- Reset a component with `key`, not with an effect.
- `useMemo` / `useCallback` only for a measured problem or when something depends on a stable reference.

## 4. Typing

- No `any`, no `as` to silence an error, no `!`. Use `unknown` and check it.
- Types of backend data live in `lib/api.ts` and match the FastAPI models. Don't write a second version of them; derive with `Pick` / `Omit`.
- Give exported functions and hooks an explicit return type.
- Use unions instead of loose strings and flags: `"loading" | "error" | "ready"`, not three booleans.
- **Handle every case.** A new event type must fail the build until it is handled:

```ts
switch (event.type) {
  case "typing":
    return { ...state, typing: event.persona }
  // ... all other cases
  default: {
    const unhandled: never = event // type error here = a case is missing
    console.warn("Unhandled chat event", unhandled)
    return state
  }
}
```

## 5. Backend

- All requests go through `lib/api.ts`. No `fetch` in components or hooks.
- One place turns a failed response into an `Error` with a readable message. That is `fetchOk` in `lib/api.ts`.
- Build URLs with `encodeURIComponent`, as `api.ts` does.
- **Never cancel `sendMessage`.** The backend would stop, and the answer would be lost.
- **Ignore or cancel outdated requests.** When the project or session changes, an old answer must not overwrite the new one. Pass an `AbortSignal`, or use a `cancelled` flag in the cleanup.
- Load independent data at the same time, not one after the other.
- After a change, update the state from the response or reload it. Never leave old data on screen.
- If a request changes, change the FastAPI side, the type in `api.ts` and the tests together.
- Ask before adding a library for data loading or state. So far the app doesn't need one.

## 6. Errors and states

Every view that loads data handles **loading, error, empty and ready**. Use one status object, so impossible combinations can't happen:

```tsx
// Before: if loading fails, `session` stays null and the spinner never stops
api.session(project, sessionId).then(setSession).catch((e: Error) => toast.error(e.message))
if (!session) return <Spinner />

// After
type SessionState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; session: Session }

if (state.status === "loading") return <ChatSkeleton />
if (state.status === "error") return <LoadError message={state.message} onRetry={reload} />
return <Conversation session={state.session} />
```

- **Where to show an error:** where it happened. If a view can't load, show it in the view with a retry button. If an action fails (export, new session), use `toastError(message, error)` from `lib/toastError.ts`: a translated message with the original reason below. If one persona can't reply, show it in the conversation.
- Say what failed and what to do next. Never show only a status code.
- No empty `catch`. If ignoring an error is right, say why in a comment.
- What the user typed must survive an error. If a message was not accepted, its text goes back into the field.
- Put an error boundary around the chat and the sidebar, so a crash in one doesn't take down the other.
- Disable a button while its action runs, so it can't start twice.

## 7. Texts and constants

The UI is in English and German. No UI texts in components, including `title`, `placeholder`, `aria-label` and toasts. They live in `texts.ts` of the feature, in both languages. Texts with values are functions:

```ts
// features/chat/texts.ts
const en = {
  emptyTitle: "Start the discussion",
  couldNotReply: (name: string) => `${name} could not reply`,
}

const de: typeof en = { // a missing German text fails the build
  emptyTitle: "Diskussion starten",
  couldNotReply: (name) => `${name} konnte nicht antworten`,
}

export const chatTexts = { en, de }
```

- In components: `const t = useTexts(chatTexts)`, then `t.emptyTitle`. In effects and event handlers that show a toast: `getTexts(chatTexts)`. Never put `t` in the dependencies of an effect that loads data, or a language change reloads it.
- Texts used by several features are in `lib/sharedTexts.ts`.
- Dates and times: functions from `lib/format.ts` with `useLocale()`. They follow the chosen language.
- Write whole sentences. Don't glue pieces together, the word order differs between languages. Handle singular and plural in the function.
- Style: plain words. English in sentence case, German with "Sie".
- Persona names, roles, answers and error details come from the backend and are not translated.
- The language follows the browser (`lib/language.ts`) unless the user picks one. New settings go into `lib/settings.ts` (saved in the browser, checked when read) and `features/settings/SettingsDialog.tsx`.
- Name fixed values (`GROUP_WINDOW_MS`, `MAX_HEIGHT`) and put them at the top of the file that uses them. Move them to the feature only when shared.

## 8. Final check

In `ui/`:
```bash
npm run lint
npm test
npm run build
```
`build` includes the type check. Don't add new lint warnings, and don't switch rules off without a comment explaining why. More about the tests: [testing.md](references/testing.md).

Then look at it in the browser, with canned replies and without RAGFlow:
```bash
python start_ui.py --api-only --mock
```
plus `npm run dev` in `ui/`. Check the changed part in both languages, in light and dark mode, an error case, and an empty session.

## 9. Updating packages

Dependabot opens pull requests every month (`.github/dependabot.yml`), and the "Frontend checks" workflow runs lint, tests and build on each.

- Merge small updates when the checks are green. For a new major version, read its release notes and look at the app too.
- By hand: `npm outdated`, `npm update --save`, `npm audit`, then the [final check](#8-final-check).
- Never use `--force` or `--legacy-peer-deps`. Find out which package causes the conflict.
- TypeScript stays below 6.1 until `typescript-eslint` supports newer versions. `@types/node` stays at the Node version of the server (22).

---

Based on ideas from [bulletproof-react](https://github.com/alan2207/bulletproof-react), [Dify](https://github.com/langgenius/dify), [react-frontend-skills](https://github.com/pythoughts-labs/react-frontend-skills), [frontend-code-reviewer](https://github.com/coderwang/skills) and the [shadcn skill](https://github.com/shadcn-ui/ui/tree/main/skills/shadcn).
