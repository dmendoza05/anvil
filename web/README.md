# Anvil showcase

A static page that shows what Anvil is. It's separate from the app in `app/`: its own
Vite + React + Tailwind project, with no server and no database.

```bash
pnpm install          # from the repo root (web/ is a workspace package)
pnpm web:dev          # http://localhost:5174
pnpm web:build        # static files in web/dist/
```

`web/dist/` can be served by any static host (GitHub Pages, Netlify, an S3 bucket). Asset
paths are relative, so it also works from a sub-path.
