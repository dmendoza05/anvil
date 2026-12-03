<p align="center">
  <img src="docs/banner.png" alt="Anvil" width="900">
</p>

# Anvil

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js 22.13+](https://img.shields.io/badge/node-%3E%3D22.13-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React Router 8](https://img.shields.io/badge/React_Router-8-CA4245?logo=reactrouter&logoColor=white)](https://reactrouter.com/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-components-000000?logo=shadcnui&logoColor=white)](https://ui.shadcn.com/)
[![SQLite](https://img.shields.io/badge/SQLite-node%3Asqlite-003B57?logo=sqlite&logoColor=white)](https://nodejs.org/api/sqlite.html)
[![MCP server](https://img.shields.io/badge/MCP-server-6B4FBB)](https://modelcontextprotocol.io/)
[![Works with Claude Code](https://img.shields.io/badge/works_with-Claude_Code-D97757?logo=claude&logoColor=white)](https://claude.com/claude-code)
[![OpenRouter optional](https://img.shields.io/badge/optional-OpenRouter-6467F2?logo=openrouter&logoColor=white)](#use-a-model-from-openrouter)

Tailor your resume to every job you apply for, and track where each application stands.

Anvil runs on your own computer. Your data is saved in a single SQLite file inside the
project's `data/` folder. There is no database server to install, no account to create and
no API key to set up.

## Quick start

You need [Node.js](https://nodejs.org/) 22.13 or newer.

```bash
corepack enable   # once, if you don't have pnpm yet
pnpm install
pnpm dev
```

Open http://localhost:5173. The first run creates `data/anvil.sqlite`, an empty database.

## Set up your profile

Your profile is the master resume Anvil tailors for each job. Open **Master Resume** (`/user`)
and choose one of three ways to start:

- **Upload a resume.** PDF, Word (.docx) or text, up to 5 MB. Anvil reads the text and fills
in your name, email, LinkedIn and GitHub. Finish the rest by hand, or let
[Claude Code](#use-it-with-claude-code) fill it all in.
- **Import from the web.** Paste a link to a public online resume or personal site.
LinkedIn doesn't let other apps read profiles, so for LinkedIn use *Resources → Save to PDF*
on your profile and upload that file.
- **Enter it by hand.** Type in your basics, skills, experience, projects, education and
languages.

Once you have a profile, `/user` shows a **resume check** next to it: weak verbs like
"Responsible for", pronouns, periods at the end of bullets, numbers written as words, bullets
without a number, "Current" instead of "Present", roles without a technologies line, and more.
The rules come from the [resume-builder skill](#resume-writing-standards).

## Job applications

Each application on `/applications` shows the date you added it. Click its title to open its
page, which has three tabs:

- **Resume** opens a copy of your master resume for that job, with the skills, bullets and
  projects the posting asks for moved to the top. Nothing is added or reworded. Edit it next to
  a live preview: the keyword match score and the list of missing keywords update as you type.
  Saving stores it with that application only, so your master resume doesn't change.
  **Download PDF** saves the resume as a PDF. To have AI rewrite it instead, use
  **Tailor with Claude** or **Tailor with OpenRouter**, or the Claude Code command shown on the
  page (see [Use it with Claude Code](#use-it-with-claude-code) and
  [Use a model from OpenRouter](#use-a-model-from-openrouter)).
- **Before and after** shows your master resume and the tailored one side by side, with what
  was added and left out highlighted.
- **Job details** changes the company, role, link, job description or status.

Unsaved edits on one tab are kept when you switch to another.

## Keyword match score

Every application with a job description shows a **keyword match score**: the share of the
posting's skills and terms (TypeScript, GraphQL, accessibility, mentoring…) that your resume
also contains. It scores the resume tailored for that job if there is one, otherwise your
master resume. Open the breakdown under an application to see which keywords you have, which
you're missing, and which appear only in your Skills list. Keywords listed under "Nice to have"
or "Preferred" count half.

The score reflects how recruiters use an ATS: they search candidates by keywords, and some
systems rank applicants by how well they overlap with the posting. It isn't a pass or fail.
Most ATS don't reject resumes automatically, so treat a low score as a list of gaps to check.
Add a missing keyword only where it describes your real experience. The score is computed on
your computer from a built-in vocabulary plus the skills in your profile, with no AI model
involved. A keyword that's in neither isn't scored.

Imports stay on your computer. When Anvil opens a link, it only fetches public web addresses:
it refuses local and private network addresses (checked again on every redirect), gives up
after 10 seconds, and stops at 5 MB.

## Your data

- **Where it lives:** `data/anvil.sqlite`. To keep it somewhere else, set `DATA_DIR`:
`DATA_DIR=~/Documents/anvil pnpm dev`.
Installs from before the project was renamed to Anvil keep using `data/jobfit.sqlite`.
To switch, stop the app and any Claude Code session using it, then rename the file (and any
`-wal` and `-shm` files next to it) to `anvil.sqlite`.
- **It stays private:** `data/` is listed in `.gitignore` and `.dockerignore`, so it is never
committed or copied into a Docker image.
- **Backups:** stop the app and copy `anvil.sqlite`, or run
`sqlite3 data/anvil.sqlite ".backup anvil-backup.sqlite"` while it is running.
- **Start over:** stop the app and delete the `data/` folder.

The database uses `node:sqlite`, the SQLite engine built into Node, so there is nothing
native to compile. The schema upgrades itself when you update the app: migrations live in
`app/lib/db/migrations.server.ts`.

## Use it with Claude Code

Anvil comes with an MCP server, so [Claude Code](https://claude.com/claude-code) can read your
profile and applications and save a resume tailored to each job. It uses your existing Claude
Code login, so you don't need an API key.

Start `claude` in this folder and approve the `anvil` server when asked. Then run:

```
/mcp__anvil__import_resume        # turn an uploaded resume into your profile
/mcp__anvil__improve_resume       # review and rewrite your profile with Claude
/mcp__anvil__tailor_resume Acme   # tailor your profile to an application
```

Opened on this computer, Anvil also shows buttons that run these for you (**Fill in with
Claude**, **Tailor with Claude**), and checks for Claude Code when it starts. If Claude Code
isn't installed, the startup screen shows how to install it; you can skip that for good.

See [docs/claude-code.md](docs/claude-code.md) for setup, everything Claude can do, and how it
stays safe.

## Use a model from OpenRouter

No Claude account? Anvil can run the same tasks with any model on
[OpenRouter](https://openrouter.ai) that supports tool calling. This is optional, and it works
alongside Claude Code.

1. Create an API key at [openrouter.ai/keys](https://openrouter.ai/keys).
2. Copy `.env.example` to `.env` in the Anvil folder and set `OPENROUTER_API_KEY`. Optionally
   set `OPENROUTER_MODEL`; it defaults to `anthropic/claude-sonnet-5.5`.
3. Reload Anvil. No restart needed.

The AI buttons then show a **Run with** menu (if Claude Code is also installed) and an
**OpenRouter model** field that suggests every model that can use tools, with its price. Your
choice is saved in this browser.

Anvil runs the agent itself: the model gets the same Anvil tools Claude Code does, limited to
the task (a tailoring run can't change your master resume), plus read access to the
resume-writing guide. Before the first run, Anvil asks you to confirm, because your resume is
sent to the model's provider. OpenRouter charges your account; Anvil shows what a run cost when
it finishes. The key stays on the server: `.env` is in `.gitignore` and `.dockerignore`, and the
browser only learns that a key is set. With Docker, pass it with
`docker run -e OPENROUTER_API_KEY=...`.

## Resume writing standards

Anvil follows the [resume-builder skill](https://github.com/dabydat/resume-builder-skill)
(MIT), which collects guidance from Harvard Career Services, r/EngineeringResumes and *The Tech
Resume Inside Out*. It's included in `.claude/skills/resume-builder/`, and Anvil uses it in
three places:

- **Profile layout:** Skills, Experience, Projects, Education, then Languages, with a location
and a technologies line for each role.
- **Resume check:** `app/lib/resume-check.ts` turns the skill's checklist into automatic checks,
shown on `/user` and available to Claude as the `check_resume` tool.
- **Claude Code:** the improve and tailor prompts tell Claude to follow the skill: bullets
that start with an action verb, name the domain and include a number where the facts support
one. Claude asks you for missing numbers instead of making them up.

## Run with Docker

```bash
docker build -t anvil .
docker run -p 3000:3000 -v "$(pwd)/data:/app/data" anvil
```

The `-v` flag keeps your database on your machine, so it survives rebuilds. Without it your
data is lost when the container is removed. Open http://localhost:3000.

## Production build without Docker

```bash
pnpm build
pnpm start
```

## Project layout

| Path | What it is |
|---|---|
| `app/routes/` | Pages. `home.tsx` is the landing page, `dashboard.tsx` the overview, `applications.tsx` the application list (sort and filter), `applications-new.tsx` the form for adding one, `applications-edit.tsx` an application's page (tailored resume, before and after, job details), `user.tsx` your profile (with the first-time setup) and `user-edit.tsx` the profile form. `api.*.ts` are the endpoints the AI buttons use. |
| `app/lib/agents/` | The AI runs behind the buttons: Claude Code (`claude-code.server.ts`), OpenRouter (`openrouter.server.ts`) and the shared run store (`jobs.server.ts`). |
| `app/lib/anvil-tools.server.ts` | The Anvil tools an AI agent can use, shared by the MCP server and the OpenRouter agent. |
| `app/lib/resume-check.ts` | The resume check (rules from the resume-builder skill). |
| `app/lib/job-match.ts` | The keyword match score between a resume and a job description. |
| `.claude/skills/resume-builder/` | The resume-builder skill, unchanged from its repo. See `SOURCE.md` there. |
| `app/lib/import/` | Reads resumes: text from PDF, Word and web pages, and contact-detail detection. |
| `app/lib/db/` | Storage: connection, migrations, validation, and functions for the profile and applications. Server-only. |
| `mcp/` | The MCP server Claude Code uses (its tools come from `app/lib/anvil-tools.server.ts`). See [docs/claude-code.md](docs/claude-code.md). |
| `app/components/shaders/` | The animated homepage background, built with [Shaders](https://shaders.com). |
| `app/components/ui/` | UI components (shadcn/ui on Base UI). |

Built with [React Router](https://reactrouter.com/), Tailwind CSS and SQLite.
