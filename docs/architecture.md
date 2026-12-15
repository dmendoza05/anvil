C# Architecture

How Anvil is put together. For where each file lives, see
[project-structure.md](project-structure.md).

Anvil is a [React Router](https://reactrouter.com/) app with server rendering, styled with
Tailwind CSS and shadcn/ui, storing everything in one SQLite file. It runs on your own
computer.

## Storage

- The database uses `node:sqlite`, the SQLite engine built into Node, so there is no database
  server and nothing native to compile.
- Each profile is one file. The main profile is `$DATA_DIR/anvil.sqlite`, where `DATA_DIR`
  defaults to `./data`; profiles added from the sidebar's switcher are
  `$DATA_DIR/profiles/<id>.sqlite`. `$DATA_DIR/profiles.json` lists them and says which is
  active (`app/lib/db/profiles.server.ts`); `getDb()` opens the active one, so the web app and
  the MCP server follow a switch. Chats and agent runs pin their MCP server to the profile they
  started in (`ANVIL_PROFILE`), and switching waits while one is running.
  The connection opens in WAL mode with foreign keys on and a 5-second busy timeout, so the dev
  server and the MCP server can use the file at the same time.
- The schema upgrades itself: migrations live in `app/lib/db/migrations.server.ts` and run when
  the connection opens. In development, one connection is reused across hot reloads and
  migrated again if the reload brings newer migrations.
- All database code is server-only (`*.server.ts`) and validates input before writing.
- The Settings page's Storage section (`app/lib/db/storage.server.ts`) reports sizes and counts,
  makes backups with `VACUUM INTO` (a consistent copy while the app runs), compacts the file and
  deletes data in bulk. Its actions refuse requests from other websites.

## Shared agent tools

The tools an AI agent can use (read the profile, list and update applications, save a tailored
resume, check a resume…) are defined once in `app/lib/anvil-tools.server.ts`. Two things use
them:

- **The MCP server** (`mcp/`), which Claude Code connects to. It uses the user's own Claude
  Code login, so Anvil holds no Anthropic API key. See [claude-code.md](claude-code.md).
- **The API-provider agent** (`app/lib/agents/providers.server.ts`), where Anvil runs the agent
  loop itself against any OpenAI-compatible chat API that supports tool calling: OpenRouter,
  OpenAI, the Anthropic API, Gemini, xAI Grok, DeepSeek, Mistral and a local Ollama. The list
  and each one's key variable and default model live in `app/lib/agents/providers.ts`; adding
  a service is one entry there.

Each run gets only the tools its task needs: tailoring and cover letter runs can't change the
resume. The cover-letter suggestions run (`cover-letter-hints`) can only read the
application and resume and save suggestions; the Cover letter tab starts it on its own, once
per posting in a browser tab, while the questionnaire shows the rule-based chips
(`app/lib/cover-letter-hints.ts`). The letter editor's ask fixes start `cover-letter-revise`, which
rewrites one paragraph with the user's answer (`revise_cover_letter_paragraph`) and nothing
else. The Cover letter page's "Draft letter with" button starts `cover-letter-base`, which reads the
achievements and About you (`get_base_letter`) and saves only the base letter's draft
(`save_base_letter_draft`), with [blanks] for each job's parts. The draft is stored in pieces: the
opening, the closing and one body paragraph per achievement, so each job's letter can use the two
achievements that fit it. Each piece remembers what it was written from (a fingerprint of its
achievement and About you), so only the pieces whose source changed are marked out of date. The
user can edit any piece; an edited piece is theirs, and drafting again never replaces it. "Redraft"
on one piece starts `cover-letter-base` with that `piece` and what the user wants changed
(`request`), and releases the user's edit first. With one achievement, body 2 is the `extra` piece:
the user writes it, or AI drafts it from what they ask (a request is required, since there's
nothing else to draw from).
Each job's letter starts from the draft (`baseLetterFor` gives each story its `paragraph` and the
job a `frame`: opening, closing, extra, with [company] and [role] filled). Body 1 is the Match
step's pick and body 2 the Extra step's (`secondBaseStory`), each preselected by how closely the
achievement matches the posting; the user's own answers for the job replace them. AI keeps the
paragraphs nearly word for word and fills their [blanks]; the no-AI template uses them as written. Both agents can also read the writing guide for their task: the resume-builder
skill, or for cover letters the cover-letter-generator skill.

The tab's "What to draw on" step uses the Skills page: `drawOnFor` lists the skills the posting
mentions first, the highest rated first, and never preselects one rated 1-2; those become "Newer
to you" gap chips instead, next to required degrees the education doesn't show (`degreeGaps`).
Under each picked skill the step shows how the user has used it, or asks and saves the answer to
the Skills page. Letters treat ratings and explanations as facts from the user.

Cover letters can also be drafted without AI (`app/lib/cover-letter-template.ts`): the
questionnaire's answers and resume facts in the skill's structure, with [placeholders] for what
only the user can write. The cover letter check (`app/lib/cover-letter-check.ts`) flags those,
like any other issue.

The achievements themselves are always the user's own words: AI drafts the letter from them but
never writes them. For a blank form, "Not sure what to write?" offers kinds of achievement with an
example and a first-person opener (`app/routes/cover-letter/components/achievement-kinds.tsx`),
and the resume line picker starts one from the resume. The page's check banner links each finding
to the achievement form that fixes it.

The questionnaire has one step per part of SKILL.md's template: Why this job feeds the opening
and closing; Your strongest match follows body paragraph 1's
"Direct Match" formula: which of the posting's requirements to answer, then a box for a time
you did it; What else you bring asks what the reader should know that the resume doesn't say,
and which gaps to address; the Draft step asks who the letter is for. Both boxes take the
user's own words, with no resume lines to pick from, and either can be left empty: the agent
then makes one short point from the resume.

The agent writes each letter in two passes: first by the skill's SKILL.md template, filling its
parts from the questionnaire (the writing instructions in `app/lib/claude-prompts.ts` say which
answer feeds which part, to tell the user's story, and to use the resume only to support it),
then a
polish of the wording with the humanizer (`references/humanizer.md`), matched to the writing
sample in About you, that keeps the paragraphs, parts and facts. About
you (`app/components/about-you-form.tsx`) is answered once for every letter, and is only about how the user sounds: the writing sample,
why they're looking now (used only for SKILL.md's career-change and overqualified scenarios),
and words they'd never use (left out of the whole letter). The check
also holds the letter to the template's shape (`app/lib/cover-letter-template-check.ts`): each
paragraph's sentence count and anything said in two paragraphs. It also flags text copied word for
word from the resume or the posting (`app/lib/cover-letter-copy-check.ts`), and the words the user would
never use. The agent runs it on each
draft and fixes what it finds; the editor runs it as the user types.

The AI buttons in the app call the endpoints in `app/routes/api/`, which start a run through
`app/lib/agents/` and track it in a shared run store (`jobs.server.ts`). Claude Code runs only
when Anvil is opened on the same computer. API keys stay on the server: the browser
only learns whether one is set. The Settings page writes them to `.env`
(`app/lib/env-file.server.ts`), after checking each with its service, and only for the local user.

The Add application dialog (URL, Text and Manual tabs) posts to the `/applications/new` action
(`app/routes/applications/new/route.tsx`). From the URL or Text tab, Anvil first fetches the page
(public addresses only, the same guard as the resume import) and asks the chosen agent, in one turn
and with no tools at all, to split the posting into the job's fields
(`app/lib/agents/job-details.server.ts`). The page is untrusted, so the worst it can do is fill the
fields with nonsense, which the user can fix on the application's page. Claude Code runs this from a
temporary folder, with `--tools=` and a JSON schema. "Add & tailor resume" then starts an ordinary
tailoring run for the new application and opens its page following that run (`?claude=…`).

## Chat with Claude Code

The chat panel (`app/components/app-shell/claude-chat.tsx`, endpoint `app/routes/api/chat/route.ts`) runs
`claude -p` for each message (`app/lib/agents/claude-chat.server.ts`). A chat stores the id of
its Claude Code session: the first message starts it with `--session-id`, later ones pass
`--resume`, so Claude remembers the conversation without a long-running process. Messages are
stored in the `chats` and `chat_messages` tables; the answer being written is kept in memory
and merged in while the panel polls.

Permissions cross two processes through the database. Read-only Anvil tools and reading the
skill are allowed up front; everything else goes to `--permission-prompt-tool`, which points at
the Anvil MCP server's `ask_permission` tool. That tool exists only when the app starts the MCP
server for a chat (`ANVIL_CHAT_ID` in its environment): it writes the request to
`chat_permissions` and waits for the panel to record the user's answer.

Sign-in uses Claude Code's own commands (`app/lib/agents/claude-auth.server.ts`):
`claude auth status --json` to check, and `claude auth login` to sign in, which opens the
browser. Claude Code keeps the credentials.

## Keyword match score

`app/lib/job-match.ts` compares a resume to a job description without any AI model. It pulls
the posting's skills and terms from a built-in vocabulary plus the skills in the user's
profile, then reports the share the resume also contains. Keywords listed under "Nice to have"
or "Preferred" count half. A keyword in neither vocabulary isn't scored. It scores the resume
tailored for that job if there is one, otherwise the resume.

An application keeps its posting in parts: description, responsibilities, location, work type,
must-haves and nice-to-haves. Matching and the job analysis read them joined into one text
(`jobPostingText` in `app/lib/job-posting.ts`), with the must-haves under a "Requirements"
heading and the nice-to-haves under "Nice to have", so those count half.

## Diagnostics

`app/lib/resume-check.ts` turns the resume-builder skill's checklist into automatic checks:
weak verbs, pronouns, trailing periods, numbers written as words, bullets without a number,
"Current" instead of "Present", roles without a technologies line, and more. Each finding is an
issue (to fix) or a recommendation. The same code backs `/resume` (a banner at the top when there are findings, and
an alert in each section listing its own), the
issue and recommendation counts in the sidebar (computed by the root loader, so they refresh
after every action) and the `check_resume` agent tool.

## Imports

`app/lib/import/` extracts text from PDF, Word (.docx) and text uploads (up to 5 MB) and from
web pages, then detects contact details. Fetching a link only reaches public web addresses: it
refuses local and private network addresses (checked again on every redirect), gives up after
10 seconds and stops at 5 MB.
