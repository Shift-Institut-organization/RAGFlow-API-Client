# Accessibility

- Use the right element: `<button>` for actions, `<a href>` for links. No `onClick` on a `div`.
- Buttons with only an icon need an `aria-label`. `title` alone is not enough.
- Everything works with the keyboard, in a sensible order. Never remove the focus ring without a replacement.
- Prefer shadcn / Radix for popups, menus and dialogs. They handle focus, `Escape` and arrow keys.
- After closing a dialog or popup, focus returns to where it was. After sending, it stays in the message field.
- The mention list is a combobox: the text field needs `aria-expanded`, `aria-controls` and `aria-activedescendant`, the list `role="listbox"` and its entries `role="option"`.
- Announce new messages and "is typing" with `aria-live="polite"`, errors with `role="alert"`.
- Color is never the only signal. A persona is always recognizable by name or initials too.
- Text needs enough contrast (4.5:1). Light grey on white, like `text-slate-400`, doesn't reach that.
- Respect `prefers-reduced-motion` for animations such as the typing dots.
- `Enter` sends, `Shift + Enter` adds a line. Don't send while an input method is composing (`isComposing`).
