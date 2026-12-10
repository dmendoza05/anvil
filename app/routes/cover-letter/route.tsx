import { data, Link } from "react-router"
import type { Route } from "./+types/route"

import { AppShell } from "~/components/app-shell/app-shell"
import { Button } from "~/components/ui/button"
import {
  getAboutYou,
  getBaseLetter,
  getProfile,
  listApplications,
  saveAboutYou,
  saveBaseLetter,
  ValidationError,
} from "~/lib/db/index.server"
import { useT } from "~/lib/i18n"
import { EMPTY_BASE_LETTER } from "~/lib/cover-letter"
import { AboutYouSection } from "~/routes/cover-letter/components/about-you-section"
import { BaseLetterBanner } from "~/routes/cover-letter/components/base-letter-banner"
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

export async function loader() {
  const profile = getProfile()
  return {
    sender: profile && {
      name: profile.name,
      contact: [profile.location, profile.email, profile.website, profile.linkedin, profile.github].filter(
        (v): v is string => Boolean(v),
      ),
    },
    baseLetter: getBaseLetter(),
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
    aboutYou: getAboutYou(),
    /** To flag one named in the base letter. */
    companies: [...new Set(listApplications().map((app) => app.company))],
  }
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  const intent = String(form.get("intent"))
  if (intent !== "about-you" && intent !== "base-letter") return data({ intent, error: "Unknown action." }, { status: 400 })
  try {
    if (intent === "about-you") saveAboutYou(JSON.parse(String(form.get("aboutYou") ?? "{}")))
    else saveBaseLetter(JSON.parse(String(form.get("patch") ?? "{}")))
    return { intent, error: null }
  } catch (error) {
    if (error instanceof ValidationError || error instanceof SyntaxError) {
      return data({ intent, error: error.message }, { status: 400 })
    }
    throw error
  }
}

export default function CoverLetterPage({ loaderData }: Route.ComponentProps) {
  const { sender, baseLetter, places, resumeLines, aboutYou, companies } = loaderData
  const t = useT()
  const base = baseLetter ?? EMPTY_BASE_LETTER

  return (
    <AppShell crumbs={[{ label: t("nav.coverLetter") }]}>
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-2">
        <h1 className="sr-only">{t("coverLetter.page.title")}</h1>
        {sender ? (
          <>
            <div className="empty:hidden xl:col-span-2">
              <BaseLetterBanner base={base} companies={companies} />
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
              <StoriesCard stories={base.stories} places={places} resumeLines={resumeLines} />
            </div>
            <BaseLetterPreview base={base} name={sender.name} contact={sender.contact} />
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
