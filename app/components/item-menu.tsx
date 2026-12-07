import { IconArrowDown, IconArrowUp, IconDots, IconPencil, IconTrash } from "@tabler/icons-react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { PinnedAlertDialogContent, PinnedDialogFooter, PinnedDialogHeader } from "~/components/pinned-dialog"
import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"

/** The "…" menu on an item in a list: rename (when `onRename` is given; `renameText` relabels it), move up or down, remove. */
export function ItemMenu({
  label,
  first,
  last,
  removeText,
  renameText = "Rename",
  onRename,
  onMove,
  onRemove,
}: {
  label: string
  first: boolean
  last: boolean
  removeText: string
  renameText?: string
  onRename?: () => void
  onMove: (direction: "up" | "down") => void
  onRemove: () => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={label} className="shrink-0 text-muted-foreground" />}
      >
        <IconDots />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {onRename && (
          <DropdownMenuItem onClick={onRename}>
            <IconPencil />
            {renameText}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem disabled={first} onClick={() => onMove("up")}>
          <IconArrowUp />
          Move up
        </DropdownMenuItem>
        <DropdownMenuItem disabled={last} onClick={() => onMove("down")}>
          <IconArrowDown />
          Move down
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onRemove}>
          <IconTrash />
          {removeText}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Asks before removing something that took work to write. */
export function ConfirmRemove({
  open,
  onOpenChange,
  title,
  description,
  confirmText,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmText: string
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <PinnedAlertDialogContent>
        <PinnedDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </PinnedDialogHeader>
        <PinnedDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => {
              onConfirm()
              onOpenChange(false)
            }}
          >
            {confirmText}
          </Button>
        </PinnedDialogFooter>
      </PinnedAlertDialogContent>
    </AlertDialog>
  )
}
