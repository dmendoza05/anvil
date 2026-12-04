# Architecture

How Anvil is put together. For where each file lives, see
[project-structure.md](project-structure.md).

Anvil is a [React Router](https://reactrouter.com/) app with server rendering, styled with
Tailwind CSS and shadcn/ui, storing everything in one SQLite file. It runs on your own
computer.

## Storage

- The database uses `node:sqlite`, the SQLite engine built into Node, so there is no database
  server and nothing native to compile.
- Everything is in one file: `$DATA_DIR/anvil.sqlite`, where `DATA_DIR` defaults to `./data`.
  The connection opens in WAL mode with foreign keys on and a 5-second busy timeout, so the dev
  server and the MCP server can use the file at the same time.
- The schema upgrades itself: migrations live in `app/lib/db/migrations.server.ts` and run when
  the connection opens. In development, one connection is reused across hot reloads and
  migrated again if the reload brings newer migrations.
- All database code is server-only (`*.server.ts`) and validates input before writing.

## Shared agent tools

The tools an AI agent can use (read the profile, list and update applications, save a tailored
resume, check a resume…) are defined once in `app/lib/anvil-tools.server.ts`. Two things use
them:

- **The MCP server** (`mcp/`), which Claude Code connects to. It uses the user's own Claude
  Code login, so Anvil holds no Anthropic API key. See [claude-code.md](claude-code.md).
- **The OpenRouter agent** (`app/lib/agents/openrouter.server.ts`), where Anvil runs the agent
  loop itself against any OpenRouter model that supports tool calling.

Each run gets only the tools its task needs: a tailoring run can't change the master resume.
Both agents can also read the resume-writing guide (the resume-builder skill).

The AI buttons in the app call `api.*.ts` endpoints, which start a run through
`app/lib/agents/` and track it in a shared run store (`jobs.server.ts`). Claude Code runs only
when Anvil is opened on the same computer. The OpenRouter key stays on the server: the browser
only learns whether one is set.

## Keyword match score

`app/lib/job-match.ts` compares a resume to a job description without any AI model. It pulls
the posting's skills and terms from a built-in vocabulary plus the skills in the user's
profile, then reports the share the resume also contains. Keywords listed under "Nice to have"
or "Preferred" count half. A keyword in neither vocabulary isn't scored. It scores the resume
tailored for that job if there is one, otherwise the master resume.

## Resume check

`app/lib/resume-check.ts` turns the resume-builder skill's checklist into automatic checks:
weak verbs, pronouns, trailing periods, numbers written as words, bullets without a number,
"Current" instead of "Present", roles without a technologies line, and more. The same code
backs the check on `/user` and the `check_resume` agent tool.

## Imports

`app/lib/import/` extracts text from PDF, Word (.docx) and text uploads (up to 5 MB) and from
web pages, then detects contact details. Fetching a link only reaches public web addresses: it
refuses local and private network addresses (checked again on every redirect), gives up after
10 seconds and stops at 5 MB.
