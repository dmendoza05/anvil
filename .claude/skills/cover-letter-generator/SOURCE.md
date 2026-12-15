# Source

SKILL.md is vendored from https://github.com/Paramchoudhary/ResumeSkills
(commit 74ae19e, `skills/cover-letter-generator/SKILL.md`). MIT License: see LICENSE.

`references/humanizer.md` is vendored unchanged from https://github.com/blader/humanizer
(commit a32f244, `SKILL.md`, version 4.0.0). MIT License: see LICENSE-humanizer.

Anvil added two lines to SKILL.md that point to the humanizer: the one under the title, and
the first line of "Quality Checklist".

Anvil also added the "When You're a Recent Graduate" section under "Handling Common Scenarios",
drawn from these career guides (read December 2026):

- Prospects (Jisc), [Cover letter for a jobseeker with no experience](https://www.prospects.ac.uk/careers-advice/cvs-and-cover-letters/cover-letters/cover-letter-for-a-jobseeker-with-no-experience):
  talk about your degree first, listing relevant modules, then part-time jobs, clubs and
  societies; "All experience is transferrable in some way"; "highlight the knowledge and skills
  you do have, rather than focusing on the experience you don't."
- University of Cincinnati, [How to write a standout cover letter](https://www.uc.edu/news/articles/2024/11/standout-cover-letter-guide.html):
  "reference coursework, class projects, co-op experience, part-time jobs or leadership roles";
  "classes, projects, extracurriculars, volunteering or leadership roles" without work
  experience; one page of three to four paragraphs, about 250-400 words.

The example sentence is Anvil's, not from either guide.

To update: copy each repo's SKILL.md over its copy here, put the two lines and the section back
in SKILL.md, and update the commits above.

## How Anvil uses it

Anvil's agent writes the letter by SKILL.md, filling its parts from the user's questionnaire
answers (Anvil's instructions to the agent say which answer feeds which part), then polishes
the wording with the humanizer, matched to the user's writing sample, without changing the
structure. It saves the letter with `save_cover_letter` instead of the skill's Markdown output,
and skips the skill's alternative openings and talking points. The agent can't browse the web,
so company knowledge comes from the job posting and the user's answers, and the skill's match
score is Anvil's keyword match (`match_job`). The resume-builder skill also lists "cover
letter" among its triggers; Anvil's agent instructions send cover letters here instead.
