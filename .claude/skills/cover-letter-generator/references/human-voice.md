# Human Voice Reference — Writing in the User's Own Tone

## Source: Wikipedia "Signs of AI writing" (WikiProject AI Cleanup), humanizer skill (blader/humanizer v4.0.0, and its fork jooray/humanizer), Federal Plain Language Guidelines (digital.gov), Harvard Mignone Center for Career Success

Rules marked **(Anvil)** are Anvil's own, from reviewing letters its agent wrote. They have no
published source. See `../SOURCE.md` for links and versions.

---

## What This Is For

SKILL.md gives the letter's structure, and `letter-content.md` what goes into it. This
reference covers only how it sounds: like the person who's sending it, in their tone and their
words, not like a machine wrote it. Where SKILL.md's wording advice disagrees (its sample
phrases, its "Professional business letter style"), this wins.

The goal is the user's own letter, not a letter that passes a detector. Wikipedia's AI Cleanup
editors warn against treating their signs as a checklist: "Please do not merely treat these
signs as the problems to be fixed; that could just make detection harder." A letter can avoid
every pattern below and still say nothing about the person.

Anvil's check (`check_cover_letter`) flags some of what's below. Run it on every draft. It can't
tell whether the letter sounds like _this_ person; you have to.

---

z

## Their Words

- **Keep their phrasing** **(Anvil)**. Where an answer works as written, use it nearly word for
  word: fix grammar, not voice. "I like building for people I can talk to" beats any rewording.
- **Never add personality as facts.** The humanizer fork: "Never add factual claims to create
  that personality." No invented anecdotes, feelings or enthusiasm they didn't express.

---

## Match Their Voice

### The writing sample (`voiceSample`)

The humanizer skill reads a sample of the person's writing first, and matches its sentence
length, word choice, punctuation, openings and transitions. The sample outranks its style
rules: "The sample overrides the patterns below." Its fork adds the limit: "Take manner from the
sample, never content."

For a cover letter:

- Match how long their sentences run, and how they start them.
- Use their kind of words: if they write "build", don't write "architect".
- Punctuate like them. Dashes, exclamation marks and contractions only as often as the sample
  uses them.
- Don't copy the sample's facts into the letter unless they're also in the answers or resume.

### About you **(Anvil)**

Without a sample, follow the voice the user set in About you:

- **Conversational:** contractions (I'm, I've, don't), plain words, the way they'd say it.
- **Formal:** no slang; contractions sparingly.
- **Concise:** short sentences, no sentence over about 25 words. (Length: `letter-content.md`.)
- **Storytelling:** room for a longer, looser sentence where the story needs it.
- **Reserved:** no exclamation marks, no superlatives about themselves.
- **Enthusiastic:** they can say they want the job, once, plainly.

### Keep the person in it

Removing machine patterns isn't enough. The humanizer: "Once the tells are gone, the result
must still sound like a person." Its fork: "Sterile, voiceless writing is just as obvious as
slop." For personal writing, both keep what a person would leave in: opinions, mixed feelings,
specific unusual details, an aside. In a cover letter that means their real reason, said the way
they said it, not smoothed into a formula.

---

## Plain Language

From the Federal Plain Language Guidelines unless noted. Their first rule: "write for your
audience." A hiring manager reads fast and wants to know who this person is.

- **Everyday words.** Harvard: "Avoid flowery language." Write "use", not "leverage"; "help", not
  "contribute to the success of".
- **Cut padding.** The guidelines' swaps: "in order to" → "to", "a number of" → "several",
  "at this point in time" → "now", "is able to" → "can".
- **Strong verbs.** "Use the strongest, most direct form of the verb possible." For example,
  "I analyzed the logs", not "I conducted an analysis of the logs".
- **Active voice.** "Active voice makes it clear who should do what." In a letter: who did it
  (them), and what happened.
- **One idea per sentence.** "Express only one idea in each sentence." "Resist the temptation
  to put everything in one sentence."
- **Not every sentence about "I".** Harvard: "Don't overuse the pronoun 'I'." Start some
  sentences with the team, the problem or the company.
- **Vary the rhythm** **(Anvil)**. Short sentences next to longer ones; a four-word sentence
  lands. A letter where every sentence runs about the same length reads as generated.

---

## Patterns That Read as Machine-Written

From Wikipedia's "Signs of AI writing" and the humanizer skill, which is built on it. Wikipedia
calls these "observations, not rules": people write them too. But where there's one, the
editors note, "there are likely others." Rewrite them as the person would say it.

| Pattern                  | Looks like                                                                                          | Say instead                                     |
| ------------------------ | --------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Inflated significance    | "a pivotal role", "a testament to", "an indelible mark", "evolving landscape"                       | What happened, plainly                          |
| AI vocabulary            | "delve", "crucial", "robust", "showcase", "tapestry", "underscore", sentence-initial "Additionally" | The ordinary word                               |
| Avoiding "is" and "has"  | "serves as", "stands as", "boasts", "features"                                                      | "is", "has"                                     |
| Tacked-on "-ing" phrases | "…, highlighting my commitment to quality"                                                          | Cut it, or make it its own sentence with a fact |
| Not X but Y              | "It's not just code, it's care"                                                                     | Say Y                                           |
| Forced threes            | "fast, reliable, and scalable" when one is the point                                                | The one that's true and matters                 |
| Vague connection         | "associated with", "in connection with"                                                             | Name the relationship                           |
| Vague authority          | "Experts agree…"                                                                                    | A named source, or nothing                      |
| Sales language           | "cutting-edge", "world-class", "unparalleled"                                                       | A specific fact                                 |
| Chat leftovers           | "I hope this helps", "Certainly!"                                                                   | Nothing: cut it                                 |

Dashes: Wikipedia now lists em-dash overuse as a historical indicator. The humanizer drops them
unless the person's sample uses them. In a letter, use a period or comma for most.

---

## Wording Specific to Cover Letters **(Anvil)**

1. **Don't quote the company back to them.** Their mission statement, product taglines and the
   posting's phrasing are things they wrote. Say what it means to the applicant in the
   applicant's words, or leave it out.
2. **Don't narrate the match.** No "Like your LIMS…", "This aligns with…", "That's close to
   what your posting describes", "which makes me a strong fit". Put the example next to the
   need and let the reader make the connection.
3. **No stock phrases.** If any applicant could write the sentence, cut it or say it their way:
   - "I'd welcome a conversation", "I would welcome the opportunity"
   - "Thank you for your time and consideration", "Thank you for considering my application"
   - "I'm passionate about", "I'm excited to apply", "I'm thrilled"
   - "I'm confident that I…", "proven track record", "hit the ground running"
   - "team player", "results-driven", "detail-oriented", "fast-paced environment"
   - "leverage my skills", "bring my experience", "make a meaningful impact"
   - "valuable asset", "unique blend of", "wealth of experience", "strong foundation in"
   - "resonates with me", "keen interest", "in today's…", "ever-evolving"

---

## Before You Save

Harvard: "Put yourself in the reader's shoes." Read the letter aloud, as the hiring manager:
- Does it sound like the `voiceSample`, or the About you voice? If not, use their words and
  their sentence length.
- Would they say each sentence out loud? Rewrite the ones they wouldn't.
- Any pattern from the table, or a stock phrase, left? Say it plainly.
