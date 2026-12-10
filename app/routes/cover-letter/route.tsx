import { useState } from "react"
import { data, Link } from "react-router"
import type { Route } from "./+types/route"

import { AppShell } from "~/components/app-shell/app-shell"
import { Button } from "~/components/ui/button"
import { findRunningJob, isLocalUser } from "~/lib/agents/jobs.server"
import {
  baseDraftView,
  getAboutYou,
  getBaseLetter,
  getProfile,
  listApplications,
  saveAboutYou,
  saveBaseDraft,
  saveBaseLetter,
  ValidationError,
} from "~/lib/db/index.server"
import { draftPieceProblems } from "~/lib/cover-letter-check"
import { useT } from "~/lib/i18n"
import { EMPTY_BASE_LETTER } from "~/lib/cover-letter"
import { AboutYouSection } from "~/routes/cover-letter/components/about-you-section"
import { BaseLetterBanner, type StoryTarget } from "~/routes/cover-letter/components/base-letter-banner"
import { HeaderCard, StoriesCard } from "~/routes/cover-letter/components/base-letter-cards"
import { BaseLetterPreview } from "~/routes/cover-letter/components/base-letter-preview"

/**
 * The Cover letter page, where letters are forged: the base letter's cards
 * beside its preview. Each job's letter is personalized on its application's
 * Cover letter tab.
 */

export function meta() {
  return [{ title: "Cover letter · Anvil" }]
}

export async function loader({ request }: Route.LoaderArgs) {
  const profile = getProfile()
  const baseLetter = getBaseLetter()
  const aboutYou = getAboutYou()
  return {
    sender: profile && {
      name: profile.name,
      contact: [profile.location, profile.email, profile.website, profile.linkedin, profile.github].filter(
        (v): v is string => Boolean(v),
      ),
    },
    baseLetter,
    /** The AI draft, piece by piece, each marked when edited or out of date. */
    draft: baseDraftView(baseLetter, aboutYou),
    /** A draft run already going (another tab, or before a reload). */
    draftJobId: isLocalUser(request) ? (findRunningJob({ kind: "cover-letter-base" })?.id ?? null) : null,
    /** Where an achievement can have happened, from the resume. */
    places: [
      ...new Map(
        [
          ...(profile?.experience ?? []).map((e) => ({ label: `${e.title} · ${e.company}`, lead: `At ${e.company}` })),
          ...(profile?.projects ?? []).map((p) => ({ label: p.name, lead: `On ${p.name}` })),
          ...(profile?.education ?? []).map((e) => ({ label: e.institution, lead: `At ${e.institution}` })),
        ].map((place) => [place.label, place]),
      ).values(),
    ],
    /** Resume lines an achievement can start from, with the user's private note on each. */
    resumeLines: [
      ...(profile?.experience ?? []).flatMap((e) =>
        e.bullets.map((text, i) => ({
          place: { label: `${e.title} · ${e.company}`, lead: `At ${e.company}` },
          text,
          note: e.bulletNotes?.[i]?.trim() || null,
        })),
      ),
      ...(profile?.projects ?? [])
        .filter((p) => p.description?.trim())
        .map((p) => ({ place: { label: p.name, lead: `On ${p.name}` }, text: p.description ?? "", note: null })),
    ],
    aboutYou,
    /** To flag one named in the base letter. */
    companies: [...new Set(listApplications().map((app) => app.company))],
  }
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  const intent = String(form.get("intent"))
  if (intent !== "about-you" && intent !== "base-letter" && intent !== "base-draft-edit")
    return data({ intent, error: "Unknown action." }, { status: 400 })
  try {
    if (intent === "about-you") saveAboutYou(JSON.parse(String(form.get("aboutYou") ?? "{}")))
    else if (intent === "base-letter") saveBaseLetter(JSON.parse(String(form.get("patch") ?? "{}")))
    else {
      // The user's own edit of one piece of the draft: "opening", "closing", "extra" or an achievement id.
      const piece = String(form.get("piece") ?? "")
      const text = String(form.get("text") ?? "")
      const kind = piece === "opening" || piece === "closing" ? piece : "paragraph"
      const problems = draftPieceProblems(kind, text, {
        companies: [...new Set(listApplications().map((app) => app.company))],
        avoidWords: getAboutYou()?.avoidWords ?? [],
      })
      if (problems.length) return data({ intent, error: problems.join(" ") }, { status: 400 })
      const update = piece === "extra" ? { extra: text } : kind === "paragraph" ? { paragraphs: { [piece]: text } } : { [kind]: text }
      saveBaseDraft(update, true)
    }
    return { intent, error: null }
  } catch (error) {
    if (error instanceof ValidationError || error instanceof SyntaxError) {
      return data({ intent, error: error.message }, { status: 400 })
    }
    throw error
  }
}

export default function CoverLetterPage({ loaderData }: Route.ComponentProps) {
  const { sender, baseLetter, draft, draftJobId, places, resumeLines, aboutYou, companies } = loaderData
  const t = useT()
  const base = baseLetter ?? EMPTY_BASE_LETTER
  // The banner's links open an achievement form in the card.
  const [storyRequest, setStoryRequest] = useState<{ target: StoryTarget; seq: number } | null>(null)

  return (
    <AppShell crumbs={[{ label: t("nav.coverLetter") }]}>
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-2">
        <h1 className="sr-only">{t("coverLetter.page.title")}</h1>
        {sender ? (
          <>
            <div className="empty:hidden xl:col-span-2">
              <BaseLetterBanner
                base={base}
                companies={companies}
                onOpen={(target) => setStoryRequest((r) => ({ target, seq: (r?.seq ?? 0) + 1 }))}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                {t("coverLetter.page.intro")}{" "}
                <Link to="/applications" className="font-medium text-foreground underline underline-offset-4">
                  {t("coverLetter.page.toApplications")}
                </Link>
              </p>
              <HeaderCard name={sender.name} contact={sender.contact} />
              <AboutYouSection about={aboutYou} />
              <StoriesCard
                stories={base.stories}
                places={places}
                resumeLines={resumeLines}
                request={storyRequest}
                letterDraft={draft}
              />
            </div>
            <BaseLetterPreview
              base={base}
              name={sender.name}
              contact={sender.contact}
              draft={draft}
              draftJobId={draftJobId}
            />
          </>
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-xl border p-5">
            <p className="text-sm text-muted-foreground">{t("coverLetter.page.needsResume")}</p>
            <Button variant="outline" nativeButton={false} render={<Link to="/resume" />}>
              {t("coverLetter.page.setUpResume")}
            </Button>
          </div>
        )}
      </div>
    </AppShell>
  )
}
