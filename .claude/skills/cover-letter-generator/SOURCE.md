# Source

Vendored unchanged from https://github.com/Paramchoudhary/ResumeSkills
(commit 74ae19e7c62b0516d1c298328e5544976c12da5d), `skills/cover-letter-generator/SKILL.md`.
MIT License: see LICENSE (copied from the repo root).

To update: copy the repo's `skills/cover-letter-generator/SKILL.md` over this one, and the
repo's `LICENSE` if it changed, then update the commit above.

## How Anvil uses it

Anvil writes cover letters by this skill: its structure, length (250-400 words, 3-4
paragraphs), opening hooks, body formulas, closing, scenario handling and quality checklist.
A few parts work differently inside Anvil:

- **Facts.** The letter uses only facts from the user's profile (or the application's
  tailored resume, when there is one), their skill explanations (`get_skills`) and the answers
  they give in the cover-letter wizard. Like resume tailoring, it never invents experience,
  employers, dates or numbers.
- **Company research.** The agent can't browse the web, so "company knowledge" comes from the
  job description and what the user says about the company in the wizard. If the user gave
  none, the letter leans on the posting rather than inventing research.
- **Match score.** The "Match Score: [From JD Analyzer]" in the skill's output format is
  Anvil's keyword match (`match_job`). Its missing keywords are the gaps the skill handles in
  Body 2.
- **Tone, scenario and opening.** The agent picks the industry tone, the scenario (career
  change, underqualified, overqualified) and the hook type from the posting and the resume,
  and reports what it chose so the user can change it.
- **Output.** Anvil stores the letter, the two alternative openings and the interview talking
  points as structured data on the application instead of one Markdown document. The user
  edits the letter in the app and exports it there.

The resume-builder skill (`../resume-builder/`) also lists "cover letter" among its triggers.
Anvil's agent instructions send cover letters to this skill instead.
