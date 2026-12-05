# Source

SKILL.md is vendored from https://github.com/Paramchoudhary/ResumeSkills
(commit 74ae19e, `skills/cover-letter-generator/SKILL.md`). MIT License: see LICENSE.

Anvil added three lines to SKILL.md that point to `references/`: the list under the title, and
one line each in "Body Paragraph Frameworks" and "Quality Checklist". `references/` is Anvil's
own, and rules marked **(Anvil)** in it have no published source.

To update: copy the repo's SKILL.md over this one, put the three lines back, and update the
commit above.

## Sources for references/

- Wikipedia, "Signs of AI writing": https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing
- humanizer skill (MIT): https://github.com/blader/humanizer (v4.0.0) and its fork
  https://github.com/jooray/humanizer (v2.14.0)
- Federal Plain Language Guidelines: https://digital.gov/guides/plain-language
- Harvard Mignone Center, Cover Letter Tips:
  https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/
- MIT CAPD, How to write cover letters: https://capd.mit.edu/resources/how-to-write-cover-letters/

## How Anvil uses it

Anvil's agent writes cover letters by SKILL.md and its references, then saves the letter, two
alternative openings and the interview talking points with `save_cover_letter`, instead of the
skill's Markdown output. The agent can't browse the web, so company knowledge comes from the job
posting and the user's answers, and the skill's match score is Anvil's keyword match
(`match_job`). The resume-builder skill also lists "cover letter" among its triggers; Anvil's
agent instructions send cover letters here instead.
