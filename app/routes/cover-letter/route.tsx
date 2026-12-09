import { data, Link } from "react-router"
import type { Route } from "./+types/route"
import { IconChevronRight } from "@tabler/icons-react"

import { AppShell } from "~/components/app-shell/app-shell"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { getAboutYou, getProfile, listApplications, saveAboutYou, ValidationError } from "~/lib/db/index.server"
import { useT } from "~/lib/i18n"
import { jobPostingText } from "~/lib/job-posting"
import { AboutYouSection } from "~/routes/cover-letter/components/about-you-section"

/**
 * The Cover letter page: what every letter shares (About you) and the letters
 * by job. Each letter is written on its application's Cover letter tab.
 */

export function meta() {
  return [{ title: "Cover letter · Anvil" }]
}

export async function loader() {
  return {
    hasProfile: getProfile() !== null,
    aboutYou: getAboutYou(),
    letters: listApplications().map((app) => ({
      id: app.id,
      company: app.company,
      role: app.role,
      status: !jobPostingText(app)
        ? ("needsPosting" as const)
        : app.coverLetter?.letter
          ? ("written" as const)
          : app.coverLetter
            ? ("started" as const)
            : ("notStarted" as const),
    })),
  }
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  const intent = String(form.get("intent"))
  if (intent !== "about-you") return data({ intent, error: "Unknown action." }, { status: 400 })
  try {
    saveAboutYou(JSON.parse(String(form.get("aboutYou") ?? "{}")))
    return { intent, error: null }
  } catch (error) {
    if (error instanceof ValidationError || error instanceof SyntaxError) {
      return data({ intent, error: error.message }, { status: 400 })
    }
    throw error
  }
}

export default function CoverLetterPage({ loaderData }: Route.ComponentProps) {
  const { hasProfile, aboutYou, letters } = loaderData
  const t = useT()

  return (
    <AppShell crumbs={[{ label: t("nav.coverLetter") }]}>
      <div className="flex w-full max-w-3xl flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">{t("coverLetter.page.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("coverLetter.page.intro")}</p>
        </header>

        {!hasProfile && (
          <div className="flex flex-col items-start gap-3 rounded-xl border p-5">
            <p className="text-sm text-muted-foreground">{t("coverLetter.page.needsResume")}</p>
            <Button variant="outline" nativeButton={false} render={<Link to="/resume" />}>
              {t("coverLetter.page.setUpResume")}
            </Button>
          </div>
        )}

        <section aria-labelledby="letters-by-job" className="flex flex-col gap-3 rounded-xl border p-5">
          <h2 id="letters-by-job" className="font-semibold">
            {t("coverLetter.page.letters")}
          </h2>
          {letters.length === 0 ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-sm text-muted-foreground">{t("coverLetter.page.empty")}</p>
              <Button variant="outline" nativeButton={false} render={<Link to="/applications/new" />}>
                {t("coverLetter.page.addApplication")}
              </Button>
            </div>
          ) : (
            <ul className="flex flex-col divide-y">
              {letters.map((letter) => (
                <li key={letter.id}>
                  <Link
                    to={`/applications/${letter.id}/edit?tab=${letter.status === "needsPosting" ? "details" : "cover-letter"}`}
                    className="flex items-center gap-3 py-3 text-sm hover:underline"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{letter.role}</span>
                      <span className="text-muted-foreground"> · {letter.company}</span>
                    </span>
                    <Badge variant={letter.status === "written" ? "default" : "outline"}>
                      {t(`coverLetter.page.status.${letter.status}`)}
                    </Badge>
                    <IconChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {hasProfile && <AboutYouSection about={aboutYou} />}
      </div>
    </AppShell>
  )
}
