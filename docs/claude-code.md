# Using Anvil with Claude Code

Anvil includes an MCP server that lets [Claude Code](https://claude.com/claude-code)
read your profile and applications, and save resumes tailored to each job. Claude Code does
the writing, using your existing Claude Code login. Anvil needs no API key.

## Setup

1. Install Anvil's dependencies once: `pnpm install`.
2. Start Claude Code from the project folder: `claude`.
3. Claude Code finds the `anvil` server in `.mcp.json` and asks whether to enable it.
   Approve it. Check it any time with `/mcp`.

The web app doesn't need to be running. The server and the app share the same database,
`data/anvil.sqlite`, and you can use both at once.

## Importing your resume

On the **Resume** page (`/resume`), upload your resume (PDF, Word or text) or import it
from a link. Anvil reads the text and fills in what it can detect (name, email, LinkedIn and
GitHub). To fill in the rest, including every position, skill and project, run:

```
/mcp__anvil__import_resume
```

Claude reads the imported text, keeps anything you already entered, saves the complete
profile, and tells you anything it couldn't read. Refresh the page to see it. It copies facts
as written and doesn't improve or invent anything.

## Improving your resume

```
/mcp__anvil__improve_resume
```

Claude reviews your profile against the [resume-builder skill](../.claude/skills/resume-builder/SKILL.md)
included in this repo and runs `check_resume`. It tells you the few changes that would help most,
then asks what it can't know: the domain of each role, the users and data involved, and the
numbers behind your results. It rewrites bullets from your answers, shows you a before and after,
and saves only when you agree. Where you don't know a number, it leaves it out rather than
inventing one.

## Tailoring a resume

Add the job in the app (or ask Claude to), ideally with the full job description. Then run
the built-in prompt. The app's **Tailor resume** page for each application shows this command
with its id, ready to copy:

```
/mcp__anvil__tailor_resume Acme
```

Claude finds the application, reads your resume, writes a tailored version, explains
what it changed, how the keyword match score moved, and which requirements your profile doesn't
cover, and saves it. The dashboard
then marks that application **Resume tailored**.

You can also ask in your own words:

- "Add an application for the Staff Engineer role at Acme. Here's the posting: …"
- "Which applications are still pending?"
- "Add my new job at Example Corp to my profile."
- "Mark the Acme application as rejected."

## Writing a cover letter

```
/mcp__anvil__write_cover_letter Acme
```

Claude follows the [cover-letter-generator skill](../.claude/skills/cover-letter-generator/SKILL.md)
included in this repo. It reads the job description, your tailored resume (or your master
resume) and your answers to the app's cover-letter questions, including About you: your voice,
why you're looking now and a story that isn't on your resume. If you haven't said why you want
to work there, it asks; it asks about anything else only when the letter needs it. It writes a
250-400 word letter in your voice, runs `check_cover_letter`, and saves the letter with two
alternative openings and interview talking points to the application. It uses only facts from
your profile and your answers: what it knows about the company is the job description and what
you told it.

## Chatting in the app

You don't need the terminal to work with Claude. Open Anvil on the computer it runs on and
click **Chat with Claude** in the header. On an application's page, the chat is about that
application; everywhere else, it's about your resume.

- **Signing in.** If Claude Code isn't signed in, the panel offers **Sign in to Claude**. That
  runs `claude auth login`, which opens the sign-in page in your browser; the panel updates
  once you're done. If the page shows a code, paste it into the panel. Claude Code keeps the
  sign-in; Anvil never sees your password or tokens.
- **Conversations.** Each message runs Claude Code in the background and resumes the chat's
  session, so Claude remembers what you said. Chats are saved in the database: closing the
  panel or reloading keeps them. **New chat** starts over. **Stop** ends an answer and keeps
  what Claude wrote so far.
- **Permissions.** Claude reads your profile, applications and the resume and cover-letter writing
  guides without asking. Before it changes anything (saving your profile or a tailored resume, adding
  or changing an application, saving a cover letter, clearing an imported resume) or reads any other file, the panel
  asks you: **Allow**, **Allow for this chat** or **Deny**. Unanswered requests are denied
  after 10 minutes. Claude has no other tools in the chat: no shell, no file edits, no web.

The chat uses Claude Code only, not the other AI services. The chat's sessions are saved by Claude Code
like any other, so they also show up in `claude --resume` in this folder.

## Tools

| Tool | What it does | Changes data? |
|---|---|---|
| `get_profile` | Read your resume | No |
| `update_profile` | Replace your resume (Claude reads it first and sends it back whole). Refuses numbers it can't trace (see Safety) | Yes |
| `get_skills` | Read your skill groups with your 1-5 ratings and explanations from the Skills page | No |
| `update_skill_note` | Save a rating or explanation you gave Claude for a skill or group | Yes |
| `list_applications` | List applications, optionally by status | No |
| `get_application` | Read one application, with job description and tailored resume | No |
| `create_application` | Add a job you're applying to | Yes |
| `update_application` | Change company, role, link, description or status | Yes |
| `save_tailored_resume` | Save the resume tailored for one application. Refuses numbers it can't trace (see Safety) | Yes |
| `get_resume_import` | Read the text of a resume uploaded or imported in the app | No |
| `finish_resume_import` | Clear the imported text once it's saved to the profile | Yes |
| `check_resume` | Check the profile, a draft, or a tailored resume against the resume-builder checklist | No |
| `match_job` | Score a resume against an application's job description by keywords, with matched and missing keywords | No |
| `find_bullets_missing_numbers` | List bullets with no number, with the questions to ask you, and whether estimates are allowed | No |
| `analyze_job_posting` | Read a posting: required vs. preferred skills, years and level asked for, work mode, salary, red flags, and your fit (missing skills, skills you rated 1-2) | No |
| `get_cover_letter` | Read an application's cover-letter answers, your About you, and its letter if there is one | No |
| `save_cover_letter` | Save the cover letter written for one application, with alternative openings and talking points | Yes |
| `check_cover_letter` | Check a draft or saved cover letter against the cover-letter-generator checklist | No |

Prompts:

- `import_resume`: runs as `/mcp__anvil__import_resume`. Turns an imported resume into your profile.
- `improve_resume`: runs as `/mcp__anvil__improve_resume`. Reviews and rewrites your profile with you.
- `tailor_resume`: runs as `/mcp__anvil__tailor_resume <id or company>`. Tailors your profile to one
  application, following the skill's tailoring steps: pull out the posting's requirements, match
  them to your experience, reorder rather than rewrite, and never add anything you don't have.
- `write_cover_letter`: runs as `/mcp__anvil__write_cover_letter <id or company>`. Writes a cover
  letter for one application from your answers and resume, following the cover-letter-generator
  skill, and saves it to the application.

## Safety

- **Only reachable from your computer.** Claude Code starts the server as a local process and
  talks to it over stdin/stdout. It opens no network port.
- **You approve it.** Claude Code asks before enabling a server from a repo's `.mcp.json`,
  and asks before running tools that change data unless you've allowed them.
- **Same checks as the app.** Every write goes through the validation in `app/lib/db/`.
  Malformed resumes, unknown statuses and non-web links (like `javascript:`) are rejected.
- **No delete tool.** Deleting applications stays something you do in the app.
- **No made-up facts.** The server tells Claude to tailor only from facts in your profile
  and never invent experience, skills, employers, dates or numbers. Still review tailored
  resumes before you send them.
- **Numbers are checked when saved.** `update_profile` and `save_tailored_resume` compare every
  number in the headline, summary, bullets and project descriptions with your profile, skill
  explanations and imported resume. Claude has to declare any other number as one you told it,
  one it computed from your facts, or an estimate, with its basis. Estimates are refused unless
  you turn on **Settings → General → Estimated numbers**; when they're on, Claude has to tell
  you each one. Editing in the app itself isn't checked.

## Troubleshooting

| Problem | Fix |
|---|---|
| `anvil` doesn't appear in `/mcp` | Start `claude` from the project folder, where `.mcp.json` is. |
| It shows as failed | Run `pnpm install`, then `pnpm mcp` in a terminal. Errors print there; press Ctrl+C to stop. |
| Claude sees different data than the app | Both use `DATA_DIR` (default `./data`). If you set it for the app, set it for the server too: add `"env": { "DATA_DIR": "/your/path" }` to the server in `.mcp.json`. |
| You turned it down by mistake | Run `claude mcp reset-project-choices`, then restart Claude Code. |

## For developers

- Code: `mcp/server.ts` (tools and prompt), started by `mcp/start.mjs`, which loads TypeScript
  through `tsx` so it works from any directory.
- Built with the official [`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk);
  tool parameters are Zod schemas.
- Never write to stdout in the server: stdout carries the protocol. Use `console.error`.
- To try tools by hand: `npx @modelcontextprotocol/inspector node mcp/start.mjs`.
