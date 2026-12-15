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
[![Other AI services optional](https://img.shields.io/badge/optional-OpenAI_%C2%B7_Gemini_%C2%B7_Grok_%C2%B7_DeepSeek_%C2%B7_Ollama-6467F2)](#other-ai-services)

Tailor your resume to every job you apply for, and track where each application stands.

Anvil runs on your own computer. Your data is saved in a single SQLite file inside the
project's `data/` folder. There is no database server to install, no account to create and
no API key to set up.

## What it does

- **Resume.** Keep one profile with your skills, experience, projects, education and
  languages. A built-in **resume check** flags weak verbs like "Responsible for", pronouns,
  periods at the end of bullets, numbers written as words, bullets without a number, "Current"
  instead of "Present", roles without a technologies line, and more.
- **Job applications.** Track each job you apply for. Each application's page has four tabs:
  - **Resume** opens a copy of your resume for that job, with the skills, bullets and
    projects the posting asks for moved to the top. Nothing is added or reworded. Edit it next
    to a live preview, save it with that application only (your resume doesn't change)
    and **Download PDF**. To have AI rewrite it instead, use **Tailor with Claude** or
    tailor with another AI service (OpenAI, Gemini, Grok, DeepSeek, Ollama…).
  - **Before and after** shows your resume and the tailored one side by side, with what
    was added and left out highlighted.
  - **Cover letter** asks five short sets of questions: why this job, your proof, what you
    bring, gaps and fit, and a line in your own words. You can pick from suggestions
    (the job's duties, the requirements your resume doesn't show), and you tell your own
    stories for the body paragraphs; an outline beside them shows which answer feeds which part of
    the letter. With an AI agent, it improves the suggestions on its own when you open the tab.
    The first time, it also asks about you (your voice, why you're looking, a story), which
    every letter reuses. Your answers save as you go. Then **Draft letter with Claude** (or one of your
    API providers) writes the letter by the [cover-letter-generator skill](#agent-skills) and
    Anvil's guide to sounding like a person, using only your answers and resume. Without an AI agent, Anvil drafts it from your answers, leaving
    [brackets] where only you can fill in the words. Then edit it with the skill's checklist
    updating as you type, swap in one of the alternative openings, and save it to the
    application. **PDF** matches your resume's header; **.txt** and **Copy** are for pasting into
    application forms.
  - **Job details** changes the company, role, link, job description or status.
- **Keyword match score.** The share of the posting's skills and terms (TypeScript, GraphQL,
  accessibility, mentoring…) that your resume also contains, with a breakdown of what you have
  and what you're missing. It mirrors how recruiters search an ATS by keyword, but it isn't a
  pass or fail: treat a low score as a list of gaps to check, and add a missing keyword only
  where it describes your real experience. It's computed on your computer, with no AI model.
- **AI help, optional.** Let [Claude Code](#claude-code) or a model from
  [another AI service](#other-ai-services) fill in your profile from an uploaded resume, improve it, or tailor
  it to a job.

More detail for contributors: [architecture](docs/architecture.md) and
[project structure](docs/project-structure.md).

## Getting started

### What you need

- [Node.js](https://nodejs.org/) 22.13 or newer.
- [pnpm](https://pnpm.io/installation). If you don't have it: `npm install -g pnpm`.
- [Git](https://git-scm.com/) is optional. It lets you update Anvil by running the installer again.

### Install with one command

**macOS or Linux** (in a terminal):

```bash
curl -fsSL https://raw.githubusercontent.com/dmendoza05/Anvil/main/install.sh | bash
```

**Windows** (in PowerShell):

```powershell
irm https://raw.githubusercontent.com/dmendoza05/Anvil/main/install.ps1 | iex
```

The installer:

1. Checks that Node.js and pnpm are installed. It doesn't install them: if one is missing or
   too old, it stops before downloading anything and tells you how to get it.
2. Downloads Anvil into an `Anvil` folder inside the folder you run it from. With git it
   clones the repository; without git it downloads a zip.
3. Runs `pnpm install`, then starts Anvil and opens http://localhost:5173.

The first run creates `data/anvil.sqlite`, an empty database. You can read
[`install.sh`](install.sh) and [`install.ps1`](install.ps1) before you run them.

**Options.** On macOS or Linux, put them before `bash` in the command. On Windows, set them in
PowerShell first, then run the command:

| Option | What it does | macOS or Linux | Windows |
| --- | --- | --- | --- |
| `ANVIL_DIR` | Installs somewhere other than `./Anvil` | `curl … \| ANVIL_DIR=~/anvil bash` | `$env:ANVIL_DIR = "C:\anvil"` |
| `ANVIL_NO_START` | Installs without starting Anvil | `curl … \| ANVIL_NO_START=1 bash` | `$env:ANVIL_NO_START = "1"` |

### Start it again later

```bash
cd Anvil
pnpm dev
```

### Update

Run the install command again from the same folder. It pulls the latest version with
`git pull` and reinstalls the dependencies; your data in `data/` is kept. A copy downloaded
as a zip (without git) can't be updated this way: back up `data/`, delete the folder, and
install again.

### Install by hand

```bash
git clone https://github.com/dmendoza05/Anvil.git
cd Anvil
pnpm install
pnpm dev
```

### Production build

```bash
pnpm build
pnpm start
```

## Setup

### Your profile

Your profile is the resume Anvil tailors for each job. Open **Resume** (`/resume`)
and choose one of three ways to start:

- **Upload a resume.** PDF, Word (.docx) or text, up to 5 MB. Anvil reads the text and fills
in your name, email, LinkedIn and GitHub. Finish the rest by hand, or let
[Claude Code](#claude-code) fill it all in.
- **Import from the web.** Paste a link to a public online resume or personal site.
LinkedIn doesn't let other apps read profiles, so for LinkedIn use *Resources → Save to PDF*
on your profile and upload that file.
- **Enter it by hand.** Type in your basics, skills, experience, projects, education and
languages.

Then add jobs on `/applications`.

### Your data

- **Where it lives:** `data/anvil.sqlite`. To keep it somewhere else, set `DATA_DIR`:
`DATA_DIR=~/Documents/anvil pnpm dev`.
- **It stays private:** `data/` is listed in `.gitignore`, so it is never committed.
- **Backups:** stop the app and copy `anvil.sqlite`, or run
`sqlite3 data/anvil.sqlite ".backup anvil-backup.sqlite"` while it is running.
- **Start over:** stop the app and delete the `data/` folder.

### Claude Code

Anvil comes with an MCP server, so [Claude Code](https://claude.com/claude-code) can read your
profile and applications and save a resume tailored to each job. It uses your existing Claude
Code login, so you don't need an API key.

Start `claude` in this folder and approve the `anvil` server when asked. Then run:

```
/mcp__anvil__import_resume        # turn an uploaded resume into your profile
/mcp__anvil__improve_resume       # review and rewrite your profile with Claude
/mcp__anvil__tailor_resume Acme   # tailor your profile to an application
```

Opened on this computer, Anvil also lets you skip the terminal: **Chat with Claude** in the
header opens a chat about the page you're on, with a **Sign in to Claude** button if Claude
Code isn't signed in, and asks you in the chat before Claude changes anything. Buttons like
**Fill in with Claude** and **Tailor with Claude** run the commands above for you. Anvil
checks for Claude Code when it starts. If Claude Code
isn't installed, the startup screen shows how to install it; you can skip that for good.

See [docs/claude-code.md](docs/claude-code.md) for setup, everything Claude can do, and how it
stays safe.

### Other AI services

No Claude account, or prefer another model? Anvil can run the same tasks with a model from any
of these services, as long as the model supports tool calling. All are optional, and they work
alongside Claude Code.

| Service | Key | Default model |
| --- | --- | --- |
| [OpenRouter](https://openrouter.ai/keys) | `OPENROUTER_API_KEY` | `anthropic/claude-sonnet-5.5` |
| [OpenAI](https://platform.openai.com/api-keys) | `OPENAI_API_KEY` | `gpt-5` |
| [Anthropic API](https://console.anthropic.com/settings/keys) | `ANTHROPIC_API_KEY` | `claude-sonnet-5-5` |
| [Google Gemini](https://aistudio.google.com/apikey) | `GEMINI_API_KEY` | `gemini-flash-latest` |
| [xAI Grok](https://console.x.ai) | `XAI_API_KEY` | `grok-4` |
| [DeepSeek](https://platform.deepseek.com/api_keys) | `DEEPSEEK_API_KEY` | `deepseek-chat` |
| [Mistral](https://console.mistral.ai/api-keys) | `MISTRAL_API_KEY` | `mistral-large-latest` |
| [Ollama](https://ollama.com) (on your computer) | none | the one you pick |

1. Create an API key with the service, or for Ollama install it and pull a model that can use
   tools (`ollama pull llama3.1`).
2. Open **Settings** (at the bottom of the sidebar, then **All settings**) and paste the key
   under **API keys**, or for Ollama pick the model and **Connect**. Anvil checks it with the
   service and saves it in the `.env` file in the Anvil folder. You can pick a default model
   there too. (Editing `.env` by hand works too: copy `.env.example`.)
3. No restart needed. **Settings → AI agents** shows which agents are active, turned off, or
   still need setting up, with a switch for each.

The AI buttons then show a **Run with** menu and a model field that suggests the service's
models (OpenRouter's with their price). Your choice is saved in this browser.

Before the first run, Anvil asks you to confirm, because your resume is sent to the service
(with Ollama it stays on your computer). The service charges your account; for OpenRouter,
Anvil shows what a run cost when it finishes. Keys stay on the server: `.env` is in
`.gitignore`, and Settings never shows a key again once saved. An environment variable wins
over `.env`, so Settings can't change a key set that way.

### Storage

**Settings → Storage** shows the database's size and what's in it, and lets you:

- **Download a backup**: a copy of the whole database as one `.sqlite` file, made while Anvil
  runs. To restore it, stop Anvil and put it in place of `data/anvil.sqlite`.
- **Compact** the database, merging pending changes and freeing space deleted data left behind.
- **Clean up**: delete all chats, archived applications or a pending resume import.
- **Reset preferences** this browser remembers (theme, agent and model choices, hidden dialogs).
- **Delete all data** and start over.

## Attribution

### Agent skills

- **[resume-builder](https://github.com/dabydat/resume-builder-skill)** (MIT) by dabydat,
  in `.claude/skills/resume-builder/`, with its description and a table of Anvil's tools
  adapted (its `SOURCE.md` has the commit and the changes).
  It collects guidance from Harvard Career Services, r/EngineeringResumes and *The Tech Resume
  Inside Out*. Anvil uses it for the profile layout (Skills, Experience, Projects, Education,
  then Languages, with a location and technologies line for each role), for the automatic
  resume check, and as the writing guide the AI follows: bullets that start with an action
  verb, name the domain and include a number where the facts support one. Claude asks you for
  missing numbers instead of making them up.
- **[ResumeSkills](https://github.com/paramchoudhary/resumeskills)** (MIT) by Param Choudhary:
  22 skills in `.claude/skills/` for cover letters, cold emails, application forms, job
  postings, interviews, salary negotiation, offers, LinkedIn, portfolios, references, and
  resumes for academic, creative, executive, technical and career-change roles. 13 are
  unchanged. 9 are adapted for Anvil: `resume-tailor`, `resume-bullet-writer`,
  `resume-quantifier`, `resume-ats-optimizer`, `resume-formatter`, `resume-section-builder`,
  `resume-version-manager`, `tech-resume-optimizer` and `job-description-analyzer` have
  narrower descriptions so they don't compete with resume-builder, and the quantifier and job
  analyzer call Anvil's `find_bullets_missing_numbers` and `analyze_job_posting` tools and
  follow the Estimated numbers setting. Each skill's `SOURCE.md` has the commit and its changes.
- **[cover-letter-generator](https://github.com/Paramchoudhary/ResumeSkills/tree/main/skills/cover-letter-generator)**
  (MIT) by Resume Skills, vendored unchanged in `.claude/skills/cover-letter-generator/` (see
  its `SOURCE.md` for the commit and how Anvil adapts it). Anvil follows it for cover letters:
  250-400 words, an opening hook instead of "I am writing to apply", a body paragraph that
  ties your strongest experience to the job's top need, honest handling of gaps, and a clear
  call to action.

### Built with

[React Router](https://reactrouter.com/), [Tailwind CSS](https://tailwindcss.com/),
[shadcn/ui](https://ui.shadcn.com/), SQLite (`node:sqlite`), the
[Model Context Protocol](https://modelcontextprotocol.io/) and [Shaders](https://shaders.com)
for the homepage background.
