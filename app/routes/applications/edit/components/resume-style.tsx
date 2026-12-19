import { useFetcher } from "react-router"
import { IconAlertTriangle } from "@tabler/icons-react"

import { ResumePreviewPanel } from "~/components/resume-preview/resume-preview-panel"
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert"
import { Label } from "~/components/ui/label"
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group"
import type { Profile } from "~/lib/db/profile.server"
import {
  ATS_COLUMNS_WARNING,
  isResumeTemplate,
  RESUME_TEMPLATE_INFO,
  RESUME_TEMPLATES,
  type ResumeTemplate,
} from "~/lib/resume-templates"
import { cn } from "~/lib/utils"

/** Shared by the page and the Style sub-tab, so every preview switches as soon as a template is picked. */
const FETCHER_KEY = "resume-template"

/**
 * The application's resume template: the one saved, or the one being saved while
 * the choice is on its way, so previews don't wait for the server.
 */
export function useResumeTemplate(saved: ResumeTemplate) {
  const fetcher = useFetcher<{ error: string | null }>({ key: FETCHER_KEY })
  const pending = fetcher.formData?.get("template")
  return {
    template: isResumeTemplate(pending) ? pending : saved,
    error: fetcher.state === "idle" ? (fetcher.data?.error ?? null) : null,
    choose: (template: ResumeTemplate) =>
      fetcher.submit({ intent: "set-template", template }, { method: "post" }),
  }
}

/** What each template's card shows its name in, a hint of the look. */
const SAMPLE_CLASS: Record<ResumeTemplate, string> = {
  classic: "font-sans font-bold uppercase tracking-widest text-xs",
  modern: "font-sans font-semibold text-sky-700 dark:text-sky-400",
  compact: "font-sans font-bold uppercase tracking-widest text-[11px]",
  serif: "font-serif font-bold",
  sidebar: "font-sans font-bold uppercase tracking-widest text-xs text-teal-700 dark:text-teal-400",
  columns: "font-sans font-extrabold uppercase tracking-wide text-violet-700 dark:text-violet-400",
}

/** The single-column templates first, then the stylized ones under their own heading. */
const GROUPS = [
  { title: "Conventional", templates: RESUME_TEMPLATES.filter((t) => RESUME_TEMPLATE_INFO[t].atsFriendly) },
  { title: "Stylized", templates: RESUME_TEMPLATES.filter((t) => !RESUME_TEMPLATE_INFO[t].atsFriendly) },
]

/**
 * The Style sub-tab: pick the template this application's resume prints in, with
 * the preview beside the choices. Saved for this application only.
 */
export function ResumeStyle({
  resume,
  company,
  savedTemplate,
}: {
  resume: Profile
  company: string
  savedTemplate: ResumeTemplate
}) {
  const { template, error, choose } = useResumeTemplate(savedTemplate)

  return (
    <div className="grid grid-cols-1 items-start gap-8 xl:h-full xl:grid-cols-2">
      <section className="flex flex-col gap-3 xl:h-full xl:overflow-y-auto xl:pr-3" aria-labelledby="resume-style-title">
        <div>
          <h2 id="resume-style-title" className="font-semibold">
            Template
          </h2>
          <p className="text-sm text-muted-foreground">
            How the resume for {company} looks, in the preview and the PDF. The conventional templates are a single
            column of plain text, so applicant tracking systems read them all the same.
          </p>
        </div>
        <RadioGroup
          value={template}
          onValueChange={(value) => {
            if (isResumeTemplate(value) && value !== template) choose(value)
          }}
          aria-labelledby="resume-style-title"
          className="gap-5"
        >
          {GROUPS.map((group) => (
            <div key={group.title} role="group" aria-label={group.title} className="flex flex-col gap-2">
              <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{group.title}</h3>
              {group.templates.map((t) => {
                const info = RESUME_TEMPLATE_INFO[t]
                return (
                  <Label
                    key={t}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border p-4 font-normal transition-colors hover:bg-muted/50",
                      t === template && "border-primary bg-muted/40",
                    )}
                  >
                    <RadioGroupItem value={t} className="mt-0.5" />
                    <span className="flex flex-col gap-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className={SAMPLE_CLASS[t]}>{info.label}</span>
                        {!info.atsFriendly && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                            <IconAlertTriangle className="size-3" aria-hidden />
                            Less ATS-friendly
                          </span>
                        )}
                      </span>
                      <span className="text-sm text-muted-foreground">{info.description}</span>
                    </span>
                  </Label>
                )
              })}
            </div>
          ))}
        </RadioGroup>
        {!RESUME_TEMPLATE_INFO[template].atsFriendly && (
          <Alert role="status" className="border-amber-500/40 bg-amber-500/5">
            <IconAlertTriangle className="text-amber-600 dark:text-amber-500" />
            <AlertTitle>{RESUME_TEMPLATE_INFO[template].label} may not read well in applicant tracking systems</AlertTitle>
            <AlertDescription>{ATS_COLUMNS_WARNING}</AlertDescription>
          </Alert>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </section>
      <ResumePreviewPanel
        profile={resume}
        company={company}
        title="Preview"
        note={
          RESUME_TEMPLATE_INFO[template].atsFriendly
            ? `In the ${RESUME_TEMPLATE_INFO[template].label} template.`
            : `In the ${RESUME_TEMPLATE_INFO[template].label} template: a column layout, less ATS-friendly.`
        }
        template={template}
        fill
        collapsible
      />
    </div>
  )
}
