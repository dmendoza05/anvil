# Project structure

Where things live in the Anvil codebase. For how the pieces work together, see
[architecture.md](architecture.md).

## Routes

Each route has its own folder under `app/routes/`, shaped like its URL (the URL patterns are in
`app/routes.ts`):

- `route.tsx` (or `route.ts` for an endpoint) is the route module: its loader, action and page.
- `components/` holds components that only this route and its sub-routes use.
- Sub-routes are sub-folders: `applications/edit/` is `/applications/:id/edit`.

Components used by more than one route stay in `app/components/`.

```
app/routes/
├── home/                       /  (the landing page)
│   ├── route.tsx
│   └── components/             the animated background, built with Shaders
├── dashboard/                  /dashboard  (the overview)
│   └── route.tsx
├── applications/               /applications/:status?  (the list: sort and filter)
│   ├── route.tsx
│   ├── components/             the application form and the keyword match views
│   ├── new/                    /applications/new  (add an application)
│   ├── edit/                   /applications/:id/edit  (tailored resume, before and after, job details)
│   │   └── components/         the tailoring panels
│   └── resume/                 /applications/:id/resume  (redirects to edit)
├── resume/                     /resume  (your master resume, with the first-time setup)
│   ├── route.tsx
│   ├── components/             the "fill it in with Claude" hint
│   └── edit/                   /resume/edit  (the profile form)
└── api/                        endpoints the AI buttons and the chat panel use
    ├── chat/                   /api/chat
    ├── claude/                 /api/claude  (button runs)
    │   ├── status/             /api/claude/status
    │   └── login/              /api/claude/login
    └── openrouter/models/      /api/openrouter/models
```

A route's id is its file path without the extension, e.g. `routes/applications/edit/route`.
`useMatches()` and `useRouteLoaderData()` use these ids, so update them if you move a route.

## Everything else

| Path | What it is |
|---|---|
| `app/routes/` | Pages and endpoints, one folder per route. See [Routes](#routes). |
| `app/components/` | Components shared by more than one route: the app shell and sidebar, the resume editor and preview, the agent buttons and the chat panel. |
| `app/lib/agents/` | The AI runs behind the buttons: Claude Code (`claude-code.server.ts`), OpenRouter (`openrouter.server.ts`) and the shared run store (`jobs.server.ts`). The chat with Claude Code (`claude-chat.server.ts`) and its sign-in (`claude-auth.server.ts`). |
| `app/components/claude-chat.tsx` | The **Chat with Claude** panel: sign-in, conversation and permission prompts. |
| `app/lib/anvil-tools.server.ts` | The Anvil tools an AI agent can use, shared by the MCP server and the OpenRouter agent. |
| `app/lib/resume-check.ts` | The resume check (rules from the resume-builder skill). |
| `app/lib/job-match.ts` | The keyword match score between a resume and a job description. |
| `app/lib/import/` | Reads resumes: text from PDF, Word and web pages, and contact-detail detection. |
| `app/lib/db/` | Storage: connection, migrations, validation, and functions for the profile and applications. Server-only. |
| `app/components/ui/` | UI components (shadcn/ui on Base UI). |
| `mcp/` | The MCP server Claude Code uses (its tools come from `app/lib/anvil-tools.server.ts`). See [claude-code.md](claude-code.md). |
| `.claude/skills/resume-builder/` | The resume-builder skill, unchanged from its repo. See `SOURCE.md` there. |
| `data/` | Your database (`anvil.sqlite`). Created on first run and gitignored. |
| `docs/` | Documentation and the README banner. |
