import { useState } from "react"
import { Form, useFetcher } from "react-router"
import { IconArchive, IconChevronDown, IconTrash } from "@tabler/icons-react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { PinnedAlertDialogContent, PinnedDialogFooter, PinnedDialogHeader } from "~/components/pinned-dialog"
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatus } from "~/lib/application-status"

/** "archived" sits with the statuses in the menu: picking a status brings an archived application back. */
type Placement = ApplicationStatus | "archived"

/**
 * The application's actions, behind one button at the top of the page: move it to another
 * status or archive it, and delete it (after a confirmation).
 */
export function ApplicationActions({
  role,
  company,
  status,
  archived,
}: {
  role: string
  company: string
  status: ApplicationStatus
  archived: boolean
}) {
  const fetcher = useFetcher({ key: "application-actions" })
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Shows the pick right away, before the server has saved it.
  const pending = fetcher.formData
  const placement: Placement = pending
    ? pending.get("intent") === "archive"
      ? "archived"
      : (pending.get("status") as ApplicationStatus)
    : archived
      ? "archived"
      : status

  const move = (next: Placement) => {
    if (next === placement) return
    fetcher.submit(next === "archived" ? { intent: "archive" } : { intent: "status", status: next }, { method: "post" })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
          Actions
          <IconChevronDown />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Move status to</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={placement} onValueChange={(v) => move(v as Placement)}>
              {APPLICATION_STATUSES.map((s) => (
                <DropdownMenuRadioItem key={s} value={s} closeOnClick>
                  {STATUS_LABELS[s]}
                </DropdownMenuRadioItem>
              ))}
              <DropdownMenuRadioItem value="archived" closeOnClick>
                <IconArchive aria-hidden />
                Archived
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setConfirmDelete(true)}>
            <IconTrash />
            Delete…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <PinnedAlertDialogContent>
          <PinnedDialogHeader>
            <AlertDialogTitle>
              Delete {role} at {company}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This deletes the application, its job details, its tailored resume and its history for good. Your
              resume stays as it is.{!archived && " To hide it without losing anything, archive it instead."}
            </AlertDialogDescription>
          </PinnedDialogHeader>
          <PinnedDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Form method="post">
              <input type="hidden" name="intent" value="delete" />
              <Button type="submit" variant="destructive">
                <IconTrash />
                Delete application
              </Button>
            </Form>
          </PinnedDialogFooter>
        </PinnedAlertDialogContent>
      </AlertDialog>
    </>
  )
}
