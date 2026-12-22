# Design: shadcn, colors, spacing

## shadcn components

- The project uses style `new-york`, Radix, base color `slate` and `lucide-react` icons (`ui/components.json`). Installed components are in `ui/src/components/ui`.
- Use an existing component before writing your own markup. Add a missing one with `npx shadcn@latest add <name>` in `ui/`, and read the generated file. Never overwrite a changed component without asking.
- Use built-in variants (`variant="outline"`, `size="sm"`) before custom classes. Need the same custom look twice? Add a variant.
- For small custom triggers use `asChild`, so no button ends up inside a button.
- `Dialog` always needs a `DialogTitle` (use `className="sr-only"` to hide it).

| Need | Use |
|---|---|
| Message to the user after an action | `toast` from `sonner` |
| Callout or error inside a view | `Alert` |
| Nothing there yet | `Empty` |
| Loading a section | `Skeleton`; a spinner only inside buttons and small areas |
| Small label, e.g. "ACTIVE" | `Badge` |
| List that filters while typing | `Command` in a `Popover` |

`Alert`, `Empty`, `Skeleton`, `Command` and `Popover` are not installed yet.

## Colors

Use theme colors, not fixed ones. They are defined in `ui/src/index.css`.

| Instead of | Use |
|---|---|
| `bg-white` | `bg-background`, or `bg-card` / `bg-popover` for raised areas |
| `text-slate-900`, `text-slate-800` | `text-foreground` |
| `text-slate-500`, `text-slate-400` | `text-muted-foreground` |
| `bg-slate-50`, `bg-slate-100` | `bg-muted` |
| `border-slate-200` | `border` |
| `text-red-800`, `border-red-200` | `text-destructive`, `border-destructive/30` |
| `hover:bg-slate-50` | `hover:bg-muted/60` |

- The main color (`primary`) is the red of the Shift logo, `#a03140`. Use it for the main button and highlights only. Greys have a slight warm tint.
- Errors and delete buttons (`destructive`) are orange, so they can't be mistaken for the main button.
- A new color is a variable in `index.css`, not a value in a component. It needs a value for light (`:root`) and dark (`.dark`).
- Dark mode works through these variables, so components don't need `dark:` classes.
- **Exception:** persona colors are data. They come from `lib/personas.ts` (values in `index.css`) and are set with `style={{ color: persona.color.fg }}`. No other inline styles, except values calculated at runtime.

## Tailwind

- `cn()` for conditional classes, no template strings with conditions.
- `gap-*` with flex or grid instead of `space-x-*` / `space-y-*`. `size-8` instead of `w-8 h-8`.
- Prefer the scale over exact values: `text-xs` instead of `text-[11px]`, unless there is a reason.
- No manual `z-index` on dialogs, popovers and tooltips.
- Same long class list in two places? That's a component.

## Layout

- The page doesn't scroll, only the lists inside it. A scrolling child in a flex column needs `min-h-0`, truncated text in a flex row needs `min-w-0`.
- Check long persona names, long roles, and a window of about 1024 px.
- Keep the look calm: few colors, one main button per area. Persona colors are the accent.
