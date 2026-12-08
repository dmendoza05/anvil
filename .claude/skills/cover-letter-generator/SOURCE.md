# Source

SKILL.md is vendored from https://github.com/Paramchoudhary/ResumeSkills
(commit 74ae19e, `skills/cover-letter-generator/SKILL.md`). MIT License: see LICENSE.

`references/humanizer.md` is vendored unchanged from https://github.com/blader/humanizer
(commit a32f244, `SKILL.md`, version 4.0.0). MIT License: see LICENSE-humanizer.

Anvil added two lines to SKILL.md that point to the humanizer: the one under the title, and
the first line of "Quality Checklist".

To update: copy each repo's SKILL.md over its copy here, put the two lines back in SKILL.md,
and update the commits above.

## How Anvil uses it

Anvil's agent writes the letter by SKILL.md, filling its parts from the user's questionnaire
answers (Anvil's instructions to the agent say which answer feeds which part), then polishes
the wording with the humanizer, matched to the user's writing sample, without changing the
structure. It saves the letter with `save_cover_letter` instead of the skill's Markdown output,
and skips the skill's alternative openings and talking points. The agent can't browse the web,
so company knowledge comes from the job posting and the user's answers, and the skill's match
score is Anvil's keyword match (`match_job`). The resume-builder skill also lists "cover
letter" among its triggers; Anvil's agent instructions send cover letters here instead.
