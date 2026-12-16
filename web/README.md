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

## Publish on Cloudflare

The site is set up for Cloudflare's static hosting (Workers static assets): `wrangler.jsonc`
names the Worker `anvil` and serves `dist/`, and `public/_headers` sets the response headers
(hashed files in `assets/` are cached for a year).

**From your computer.** The first time, sign in to Cloudflare:

```bash
pnpm --filter anvil-web exec wrangler login
```

Then, from the repo root, build and publish:

```bash
pnpm web:deploy
```

It prints the address: `https://anvil.<your-subdomain>.workers.dev`. Run it again to
publish changes. (Call the script as `pnpm run deploy` inside `web/`: plain `pnpm deploy`
is a pnpm command of its own.)

**On every push to main (optional).** In the Cloudflare dashboard, Workers & Pages →
Create → Import a repository, pick this repo, and set:

- Root directory: `web`
- Build command: `pnpm build`
- Deploy command: `pnpm exec wrangler deploy`

**Your own domain.** In the dashboard, open the `anvil` Worker → Settings → Domains &
Routes → Add → Custom domain. The domain's DNS has to be on Cloudflare.
