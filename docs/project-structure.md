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
├── landing/                    the layout of / and /welcome
│   ├── layout.tsx              renders the shader background once, so it keeps running between them
│   └── components/             the animated background, built with Shaders
├── home/                       /  (the landing page)
│   └── route.tsx
├── welcome/                    /welcome  (onboarding before the first dashboard: the role you want, then your resume by upload, URL or by hand)
│   └── components/             the two steps
├── dashboard/                  /dashboard  (the overview)
│   └── route.tsx
├── applications/               /applications  (the list: status tabs, sort and filter; /applications/archived for archived ones)
│   ├── route.tsx
│   ├── components/             the keyword match views
│   ├── new/                    /applications/new  (add an application; the Add dialog saves through its action, reading a posting with AI and starting tailoring when asked)
│   ├── edit/                   /applications/:id/edit  (tailored resume, before and after, job details)
│   │   └── components/         the tailoring panels
│   └── resume/                 /applications/:id/resume  (redirects to edit)
├── cover-letter/               /cover-letter  (base letter, About you and achievements)
├── resume/                     /resume  (your resume, with the first-time setup)
│   ├── route.tsx
│   └── components/             the sections (contact and summary edit in place) and the "fill it in with Claude" hint
├── skills/                     /skills  (your skill list: manage, rate and explain skills and groups)
│   ├── route.tsx
│   └── components/             the skill group cards: star ratings and explanations
├── experience/                 /experience  (roles: edit each one, bullets with Claude's help)
│   ├── route.tsx
│   └── components/             the role card and form, the bullets editor
├── projects/                   /projects  (projects on the resume)
├── education/                  /education  (schools on the resume)
├── settings/                   /settings  (AI agents, API keys for other AI services, storage and backups)
│   ├── route.tsx
│   ├── components/             the agents and storage sections
│   └── backup/                 /settings/backup  (downloads a copy of the database)
└── api/                        endpoints the AI buttons and the chat panel use
    ├── chat/                   /api/chat
    ├── agent/                  /api/agent  (button runs, with any agent)
    ├── claude/                 Claude Code itself
    │   ├── status/             /api/claude/status
    │   └── login/              /api/claude/login
    ├── models/                 /api/models/:provider
    └── preferences/            /api/preferences  (language and timezone)
```

A route's id is its file path without the extension, e.g. `routes/applications/edit/route`.
`useMatches()` and `useRouteLoaderData()` use these ids, so update them if you move a route.

## Shared components

`app/components/` holds components used by more than one route. Components that belong
together get a folder, named after the main one:

- a component and the subcomponents only it uses (the sidebar and its nav groups), and
- components that work together (the resume preview, its panel and its PDF export).

A subcomponent's folder goes inside its parent's folder, the same way sub-routes nest.
A component with nothing related stays a single file.

```
app/components/
├── app-shell/                  the page frame every signed-in page uses
│   ├── app-shell.tsx
│   ├── claude-chat.tsx         the Chat with Claude button and panel in the header
│   ├── mode-toggle.tsx         the light/dark switch in the header
│   └── sidebar/
│       ├── app-sidebar.tsx
│       ├── sidebar-main.tsx      a group of links (Platform, The Forge)
│       ├── sidebar-settings.tsx  the settings menu in the footer
│       └── sidebar-user.tsx      the account menu (not used at the moment)
├── resume-preview/
│   ├── resume-preview.tsx      the resume as it will look, with before/after highlights
│   ├── resume-preview-panel.tsx  the preview pane with the Download PDF button
│   └── resume-pdf.tsx          the PDF version, loaded when you download
├── resume-section/             what the Work History, Projects, Education and custom section pages share
│   ├── section-page.tsx        the page frame, with the "set up your profile first" state
│   └── entry-card.tsx          an entry's card (edit, move, delete), its form and the Add box
├── add-application-dialog.tsx  the "Add application" popup: URL, Text and Manual tabs; "Save job" or "Add & tailor resume" (Dashboard, Job Applications)
├── collapsible-section.tsx     A card that opens and closes, on the Resume and Cover letter pages
├── about-you-form.tsx          About you for cover letters: writing sample, why now, words to leave out
├── app-logo.tsx
├── application-calendar.tsx    the calendar of when applications were started (Dashboard, Job Applications) and, on the Dashboard, when parts of the resume changed
├── boot-screen.tsx             the startup checks
├── application-form.tsx        an application's fields, with its started, sent and response dates (Add dialog, Add and Edit pages)
├── agent-run.tsx               the Ask Claude buttons and run status
├── date-picker.tsx             a day picked from a calendar, never in the future
├── collapsible-pane.tsx
├── item-menu.tsx               the "…" menu (rename, move, remove) and the confirm-delete dialog
├── profile-editor.tsx
└── ui/                         generated shadcn/ui components (see below)
```

Import components by their full path, e.g. `~/components/app-shell/app-shell`. There are no
index files.

## Everything else

| Path | What it is |
|---|---|
| `app/routes/` | Pages and endpoints, one folder per route. See [Routes](#routes). |
| `app/components/` | Components shared by more than one route. See [Shared components](#shared-components). |
| `app/lib/agents/` | The AI runs behind the buttons: Claude Code (`claude-code.server.ts`), the API providers (`providers.ts` lists them, `providers.server.ts` runs them) and the shared run store (`jobs.server.ts`). Reading a job posting into its fields for the Add dialog (`job-details.server.ts`). The chat with Claude Code (`claude-chat.server.ts`) and its sign-in (`claude-auth.server.ts`). |
| `app/lib/i18n/` | Interface translations. `messages/en.ts` is the source text; `es`, `fr`, `zh` and `ja` must have the same keys (TypeScript checks). Use `useT()` in components and `createTranslator(getLanguage())` on the server. Translated so far: the app shell and the Settings page. |
| `app/lib/anvil-tools.server.ts` | The Anvil tools an AI agent can use, shared by the MCP server and the API-provider agent. |
| `app/lib/resume-check.ts` | The resume check (rules from the resume-builder skill). |
| `app/lib/cover-letter.ts` | Cover letters: the wizard's answers, About you and the saved letter (types, limits, validation). |
| `app/lib/cover-letter-check.ts` | The cover letter check (rules from the cover-letter-generator skill). |
| `app/lib/cover-letter-template-check.ts` | The check's template rules: sentences per paragraph and anything said in two paragraphs. |
| `app/lib/cover-letter-copy-check.ts` | The check's copy rules: text repeated from the resume or the posting. |
| `app/lib/cover-letter-template.ts` | A cover letter drafted from the wizard's answers without AI. |
| `app/lib/cover-letter-hints.ts` | Suggestions for the cover-letter questions (the job's duties, gaps, best bullets) from the posting's sections, without AI; an agent can save better ones per posting. |
| `app/lib/job-match.ts` | The keyword match score between a resume and a job description. |
| `app/lib/job-posting.ts` | A job posting's parts (description, responsibilities, location, work type, must-haves, nice-to-haves) and `jobPostingText`, which joins them for matching. |
| `app/lib/import/` | Reads resumes: text from PDF, Word and web pages, and contact-detail detection. |
| `app/lib/db/` | Storage: connection, migrations, validation, and functions for the profile, applications and cover letters. Saving the profile records which sections changed that day (`activity.server.ts`). Server-only. |
| `app/components/ui/` | Generated [shadcn/ui](https://ui.shadcn.com/) components (on Base UI). Don't add your own files here: add shadcn components with `pnpm dlx shadcn@latest add <component>`, and put Anvil's components in `app/components/` or a route's `components/`. See [`.claude/rules/shadcn-ui.md`](../.claude/rules/shadcn-ui.md). |
| `mcp/` | The MCP server Claude Code uses (its tools come from `app/lib/anvil-tools.server.ts`). See [claude-code.md](claude-code.md). |
| `.claude/skills/resume-builder/` | The resume-builder skill, unchanged from its repo. See `SOURCE.md` there. |
| `.claude/skills/cover-letter-generator/` | The cover-letter-generator skill, unchanged from its repo. See `SOURCE.md` there for how Anvil adapts it. |
| `data/` | Your database (`anvil.sqlite`). Created on first run and gitignored. |
| `docs/` | Documentation and the README banner. |
