import { useState } from "react"
import { IconDownload, IconLoader2 } from "@tabler/icons-react"

import { PaneHeading, usePaneToggle } from "~/components/collapsible-pane"
import { ResumePreview } from "~/components/resume-preview/resume-preview"
import { Button } from "~/components/ui/button"
import type { Profile } from "~/lib/db/profile.server"
import type { ResumeTemplate } from "~/lib/resume-templates"
import { cn } from "~/lib/utils"

/** "Jane Doe Resume - Acme.pdf", without characters file systems reject. */
function pdfFileName(name: string, company?: string) {
  const base = [`${name || "My"} Resume`, company].filter(Boolean).join(" - ")
  return `${base.replace(/[\\/:*?"<>|]+/g, "").trim()}.pdf`
}

/** Saves the resume as a PDF, in its template. The PDF library loads on first click, not with the page. */
export function DownloadPdfButton({
  profile,
  company,
  template,
}: {
  profile: Profile
  company?: string
  template?: ResumeTemplate
}) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        setFailed(false)
        try {
          const { saveResumePdf } = await import("~/components/resume-preview/resume-pdf")
          await saveResumePdf(profile, pdfFileName(profile.name, company), template)
        } catch (error) {
          console.error(error)
          setFailed(true)
        } finally {
          setBusy(false)
        }
      }}
    >
      {busy ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
      {failed ? "Couldn't make the PDF, try again" : "Download PDF"}
    </Button>
  )
}

/**
 * The resume preview with its title and a Download PDF button. On wide screens
 * it scrolls on its own, so it stays in view beside a long form.
 */
export function ResumePreviewPanel({
  profile,
  title,
  note,
  company,
  fill = false,
  collapsible = false,
  template,
  className,
}: {
  profile: Profile
  title: string
  note?: React.ReactNode
  company?: string
  /** Fill the parent's height and scroll inside it, instead of sticking to the top of the page. */
  fill?: boolean
  /** While the page's columns are stacked (below xl), the title shows and hides the preview. */
  collapsible?: boolean
  /** The look it's drawn and downloaded in; Classic when left out. */
  template?: ResumeTemplate
  className?: string
}) {
  const { open, toggle, id, bodyProps } = usePaneToggle()
  return (
    <section
      aria-label="Resume preview"
      className={cn(
        "flex flex-col gap-3 xl:overflow-y-auto xl:pb-2",
        // 100cqh is the scrolling content area's height (see AppShell).
        fill ? "xl:h-full" : "xl:sticky xl:top-0 xl:max-h-[100cqh]",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className={collapsible ? "min-w-0 flex-1" : undefined}>
          {collapsible ? (
            <PaneHeading title={title} open={open} onToggle={toggle} controls={id} />
          ) : (
            <h2 className="font-semibold">{title}</h2>
          )}
          {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
        <DownloadPdfButton profile={profile} company={company} template={template} />
      </div>
      {collapsible ? (
        <div {...bodyProps}>
          <ResumePreview profile={profile} template={template} />
        </div>
      ) : (
        <ResumePreview profile={profile} template={template} />
      )}
    </section>
  )
}
