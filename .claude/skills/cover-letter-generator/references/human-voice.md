# Sounding like a person

Anvil's own addition to this skill (see `../SOURCE.md`). SKILL.md says what a cover letter
needs; this says how to keep it from reading as machine-written. Follow it on top of SKILL.md.
Where they disagree, this guide wins on wording, and SKILL.md wins on structure.

Anvil's check (`check_cover_letter`) flags most of what's below. Run it on every draft and fix
what it finds. It can't judge whether the letter sounds like *this* person; you have to.

## Where a human letter comes from

A letter sounds generic when the writer had nothing personal to work with, and rearranged the
resume and the posting instead. The user's answers are the raw material:

| Answer | Use it for |
|---|---|
| How they came across the company (`foundVia`, `foundStory`) | The opening. Their connection, in their words. |
| The parts of the job they care about, and why (`roleParts`, `roleWhy`) | The opening or the closing: what they want to do there. |
| Proof (`proof`, first two), `proofStory`, `proofDetail` | The main paragraph: one scene, told, not listed. |
| What they bring (`bring`, `bringStory`) | What sets them apart: their path, a side project, how they work. |
| Gaps (`gaps`, `gapsHow`), `onsite` | A sentence or two, no apology. |
| `voiceSample` | How they sound. Match its sentence length, word choice and directness. |

**Keep their phrasing.** Where an answer works as written, use it nearly word for word: fix
grammar, not voice. "I like building for people I can talk to" beats any rewording of it.

**Use what's there; drop what isn't.** If they skipped a question, leave that part out rather
than padding it with resume facts or general claims. A 260-word letter with something real in
every paragraph beats 380 words of filler. Still aim for SKILL.md's 250-400.

## Rules

1. **One concrete scene.** Somewhere in the letter, a moment: who was there, what happened,
   what they did, what changed. Built from `proofStory` and `proofDetail`. A detail only they
   would know (a name, a number, something someone said) is worth more than three results.
2. **Don't restate the resume.** They'll read it. Mention a result in a few words if it backs
   up the scene ("over a hundred bugs in six months"), but never copy a bullet, and never more
   than one bullet's worth per paragraph.
3. **No tool lists.** At most one technology per paragraph, and only when it matters to the
   point. "TypeScript, Svelte, Go and PHP" belongs on the resume.
4. **Don't quote the company back to them.** Their mission statement, product taglines and
   the posting's phrasing are things they wrote. Say what it means to the applicant instead,
   or leave it out.
5. **Don't narrate the match.** No "Like your LIMS…", "This aligns with…", "That's close to
   what your posting describes", "which makes me a strong fit". Put the example next to the
   need and let the reader connect them.
6. **Write like they talk.** Contractions when the voice is conversational (I'm, I've, don't).
   Short sentences next to longer ones; a four-word sentence lands. Plain words: "use", not
   "leverage"; "help", not "contribute to the success of".
7. **Follow About you.**
   - Concise: 250-300 words, no sentence over about 25 words.
   - Storytelling: let the scene run longer, up to 400.
   - Reserved: no exclamation marks, no superlatives about themselves.
   - Enthusiastic: they can say they want the job, once, plainly.
   - Formal: no slang; contractions sparingly.
8. **No stock phrases.** If any applicant could write the sentence, cut it or make it theirs:
   - "I'd welcome a conversation", "I would welcome the opportunity"
   - "Thank you for your time and consideration", "Thank you for considering my application"
   - "I'm passionate about", "I'm excited to apply", "I'm thrilled"
   - "I'm confident that I…", "proven track record", "hit the ground running"
   - "team player", "results-driven", "detail-oriented", "fast-paced environment"
   - "leverage my skills", "bring my experience", "make a meaningful impact"
   - "valuable asset", "unique blend of", "wealth of experience", "strong foundation in"
   - "resonates with me", "keen interest", "in today's…", "ever-evolving", "cutting-edge"
   - "delve", "tapestry", "testament to", "synergy"
   - "not just X, but Y", and more than two em dashes in the letter
9. **A closing they'd say.** A specific next step in plain words ("I'd like to hear what the
   lab teams struggle with most") instead of a formula. No thanking them for their time.

## Before you save

Read the letter as the hiring manager. Ask:
- Could another applicant with the same resume have sent it? If yes, it needs more of the
  user's answers and less of their resume.
- Is there a sentence you'd skim? Cut it.
- Does it sound like the `voiceSample`? If not, shorten sentences and use their words.

## Source

Written for Anvil in December 2026, not adapted from a published guide or study. Most rules come
from a review of a letter Anvil's agent wrote with the cover-letter-generator skill alone. Its
user found it read as AI-written, with nothing personal in it. What that letter did became
rules 1 to 5, 8 and 9: no scene of its own, restated resume bullets, a tool list, the posting
quoted back, sentences narrating the match, stock phrases and a stock closing. Rules 6 and 7
apply the voice the user sets in About you (formality, energy, length), which Anvil collected
before this guide existed. The thresholds in Anvil's check
(`app/lib/cover-letter-voice-check.ts`) were tuned on that letter and one human-written letter.
They are judgment calls, not measured values: change them when real letters show they're off.
