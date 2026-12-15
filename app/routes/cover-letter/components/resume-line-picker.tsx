import { useState } from "react"
import { IconFileText } from "@tabler/icons-react"

import { PinnedDialogBody, PinnedDialogContent, PinnedDialogFooter, PinnedDialogHeader } from "~/components/pinned-dialog"
import { Button } from "~/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle, DialogTrigger } from "~/components/ui/dialog"
import type { Place } from "~/lib/cover-letter"
import { useT } from "~/lib/i18n"

/** A resume line an achievement can start from: a role's bullet or a project's description. */
export type ResumeLine = { place: Place; text: string; note: string | null }

/**
 * "Start from resume": pick a resume line, and the achievement form opens with
 * its place filled in and the line shown for reference. Clicking a line picks it.
 */
export function ResumeLinePicker({ lines, onPick }: { lines: ResumeLine[]; onPick: (line: ResumeLine) => void }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const groups = new Map<string, ResumeLine[]>()
  for (const line of lines) groups.set(line.place.label, [...(groups.get(line.place.label) ?? []), line])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <IconFileText />
            {t("coverLetter.base.fromResume")}
          </Button>
        }
      />
      <PinnedDialogContent className="sm:max-w-xl">
        <PinnedDialogHeader>
          <DialogTitle>{t("coverLetter.base.pickTitle")}</DialogTitle>
          <DialogDescription>{t("coverLetter.base.pickDescription")}</DialogDescription>
        </PinnedDialogHeader>
        <PinnedDialogBody>
          {lines.length === 0 && <p className="text-sm text-muted-foreground">{t("coverLetter.base.pickEmpty")}</p>}
          {[...groups].map(([label, group]) => (
            <section key={label} aria-label={label} className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">{label}</h3>
              <ul className="ms-1 flex flex-col gap-0.5 border-s ps-3">
                {group.map((line, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      className="w-full rounded-md px-2 py-1.5 text-start text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground focus-visible:outline-none"
                      onClick={() => {
                        onPick(line)
                        setOpen(false)
                      }}
                    >
                      {line.text}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </PinnedDialogBody>
        <PinnedDialogFooter>
          <DialogClose render={<Button type="button" variant="ghost" />}>{t("coverLetter.base.cancel")}</DialogClose>
        </PinnedDialogFooter>
      </PinnedDialogContent>
    </Dialog>
  )
}
