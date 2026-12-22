# RAGFlow Converser UI

React 19, TypeScript, Vite, Tailwind 4 and shadcn/ui. The backend is the FastAPI app in `../src/converse_ui`.

## Development

In the project folder, start the backend with canned replies (leave out `--mock` to use RAGFlow):

```bash
python start_ui.py --api-only --mock
```

In `ui/`:

| Command | What it does |
|---|---|
| `npm install` | installs the packages |
| `npm run dev` | starts the UI and reloads it on every change |
| `npm test` | runs the tests |
| `npm run lint` | checks the code style |
| `npm run build` | checks the types and builds `dist/`, which `start_ui.py` serves |

## Updating packages

Dependabot opens pull requests with updates every month, and GitHub runs lint, tests and build on each. Merge them when the checks are green.

By hand:

```bash
npm outdated
npm update --save
npm audit
```

Then run lint, tests and build.

The code rules are in `../.agents/skills/frontend/SKILL.md`.
