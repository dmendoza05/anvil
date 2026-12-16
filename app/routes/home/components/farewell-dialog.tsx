import { useSearchParams } from "react-router"

import {
  PinnedDialogBody,
  PinnedDialogContent,
  PinnedDialogFooter,
  PinnedDialogHeader,
} from "~/components/pinned-dialog"
import { Button } from "~/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle } from "~/components/ui/dialog"
import { FAREWELL_PARAM } from "~/lib/farewell"
import { useT } from "~/lib/i18n"

/**
 * The goodbye after Settings → Delete all data: it confirms everything is
 * gone and what was kept. Shown once on the home page, which the delete
 * redirects to with ?farewell; closing it drops the param, so a reload or
 * Back doesn't show it again.
 */
export function FarewellDialog() {
  const t = useT()
  const [searchParams, setSearchParams] = useSearchParams()
  const open = searchParams.has(FAREWELL_PARAM)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return
        setSearchParams(
          (params) => {
            params.delete(FAREWELL_PARAM)
            return params
          },
          { replace: true, preventScrollReset: true },
        )
      }}
    >
      <PinnedDialogContent className="text-start sm:max-w-md">
        <PinnedDialogHeader>
          <DialogTitle>{t("farewell.title")}</DialogTitle>
          <DialogDescription>{t("farewell.description")}</DialogDescription>
        </PinnedDialogHeader>
        <PinnedDialogBody>
          <p>{t("farewell.deleted")}</p>
          <p className="text-muted-foreground">{t("farewell.kept")}</p>
        </PinnedDialogBody>
        <PinnedDialogFooter>
          <DialogClose render={<Button type="button" />}>{t("common.close")}</DialogClose>
        </PinnedDialogFooter>
      </PinnedDialogContent>
    </Dialog>
  )
}
