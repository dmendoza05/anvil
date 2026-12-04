# Project structure

Where things live in the Anvil codebase. For how the pieces work together, see
[architecture.md](architecture.md).

| Path | What it is |
|---|---|
| `app/routes/` | Pages. `home.tsx` is the landing page, `dashboard.tsx` the overview, `applications.tsx` the application list (sort and filter), `applications-new.tsx` the form for adding one, `applications-edit.tsx` an application's page (tailored resume, before and after, job details), `user.tsx` your profile (with the first-time setup) and `user-edit.tsx` the profile form. `api.*.ts` are the endpoints the AI buttons use. |
| `app/lib/agents/` | The AI runs behind the buttons: Claude Code (`claude-code.server.ts`), OpenRouter (`openrouter.server.ts`) and the shared run store (`jobs.server.ts`). The chat with Claude Code (`claude-chat.server.ts`) and its sign-in (`claude-auth.server.ts`). |
| `app/components/claude-chat.tsx` | The **Chat with Claude** panel: sign-in, conversation and permission prompts. |
| `app/lib/anvil-tools.server.ts` | The Anvil tools an AI agent can use, shared by the MCP server and the OpenRouter agent. |
| `app/lib/resume-check.ts` | The resume check (rules from the resume-builder skill). |
| `app/lib/job-match.ts` | The keyword match score between a resume and a job description. |
| `app/lib/import/` | Reads resumes: text from PDF, Word and web pages, and contact-detail detection. |
| `app/lib/db/` | Storage: connection, migrations, validation, and functions for the profile and applications. Server-only. |
| `app/components/shaders/` | The animated homepage background, built with [Shaders](https://shaders.com). |
| `app/components/ui/` | UI components (shadcn/ui on Base UI). |
| `mcp/` | The MCP server Claude Code uses (its tools come from `app/lib/anvil-tools.server.ts`). See [claude-code.md](claude-code.md). |
| `.claude/skills/resume-builder/` | The resume-builder skill, unchanged from its repo. See `SOURCE.md` there. |
| `data/` | Your database (`anvil.sqlite`). Created on first run and gitignored. |
| `docs/` | Documentation and the README banner. |
