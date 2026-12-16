import { useState } from "react"
import { Link } from "react-router"
import { IconArrowRight, IconForms, IconPlus, IconWand } from "@tabler/icons-react"
import { cn } from "cn"

import { CloseGuardProvider, useCloseGuard } from "~/components/close-guard"
import {
  PinnedDialogBody,
  PinnedDialogContent,
  PinnedDialogFooter,
  PinnedDialogHeader,
} from "~/components/pinned-dialog"
import { Button } from "~/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle, DialogTrigger } from "~/components/ui/dialog"
import { GuidedRoleWizard } from "~/components/add-work-history/guided-role-wizard"
import { ManualRoleForm } from "~/components/add-work-history/manual-role-form"

type View = "choose" | "guided" | "manual"

/**
 * "Add work history", on the Resume and Work History pages: one popup with two ways in. It opens on a
 * choice: Guided (guided-role-wizard.tsx, four steps with help writing the
 * bullets) or Manual (manual-role-form.tsx, the whole form at once). Each has
 * a Back button to this choice. Every time the popup opens it starts over at
 * the choice, with empty forms. Both save through the Experience page's
 * action and close the popup when the role is saved.
 */
export function AddWorkHistoryDialog({
  hasRoles,
  skills,
  manageLink = true,
}: {
  hasRoles: boolean
  /** The user's skills, suggested for the role's highlighted skills. */
  skills: string[]
  /** Show the link to the Work History page under the popup (off on that page itself). */
  manageLink?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<View>("choose")
  // Bumped each time the popup opens, so the views start empty.
  const [round, setRound] = useState(0)
  // Closing with something entered, a save in flight or the AI answering (the forms report it) asks first.
  const guard = useCloseGuard({
    open,
    onOpenChange: (next: boolean) => {
      if (next) {
        setView("choose")
        setRound((n) => n + 1)
      }
      setOpen(next)
    },
  })
  // Back to the choice leaves the form behind, so nothing entered is left to lose.
  const back = () => {
    setView("choose")
    guard.markClean()
  }
  const done = () => setOpen(false)

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <IconPlus />
            Add work history
          </Button>
        }
      />
      {/* The header, the footer and the link under it stay put; what's between them scrolls. */}
      <PinnedDialogContent
        className={view === "guided" ? "sm:max-w-2xl" : view === "manual" ? "sm:max-w-xl" : "sm:max-w-md"}
        note={
          manageLink && (
          <>
            <span>Reorder your work history and have Claude help with bullets on the Work History page.</span>
            <Link
              to="/experience"
              className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
            >
              Manage work history
              <IconArrowRight className="size-3.5" />
            </Link>
          </>
          )
        }
        {...guard.contentProps}
      >
        <CloseGuardProvider guard={guard}>
          {view === "guided" ? (
            <GuidedRoleWizard key={round} skills={skills} onBack={back} onDone={done} />
          ) : view === "manual" ? (
            <ManualRoleForm key={round} hasRoles={hasRoles} skills={skills} onBack={back} onDone={done} />
          ) : (
            <>
              <PinnedDialogHeader>
                <DialogTitle>Add work history</DialogTitle>
                <DialogDescription>Choose how you'd like to add it.</DialogDescription>
              </PinnedDialogHeader>
              <PinnedDialogBody className="gap-2">
                <ChoiceButton
                  icon={<IconWand />}
                  title="Guided"
                  description="Answer a few questions, step by step, with help writing what you did."
                  onClick={() => setView("guided")}
                  autoFocus
                />
                <ChoiceButton
                  icon={<IconForms />}
                  title="Manual"
                  description="Fill in the whole form yourself, all at once."
                  onClick={() => setView("manual")}
                />
              </PinnedDialogBody>
              <PinnedDialogFooter>
                <DialogClose render={<Button type="button" variant="ghost" />}>Cancel</DialogClose>
              </PinnedDialogFooter>
            </>
          )}
        </CloseGuardProvider>
        {guard.confirm}
      </PinnedDialogContent>
    </Dialog>
  )
}

function ChoiceButton({
  icon,
  title,
  description,
  onClick,
  autoFocus,
}: {
  icon: React.ReactNode
  title: string
  description: string
  onClick: () => void
  autoFocus?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      autoFocus={autoFocus}
      className={cn(
        "flex items-center gap-3 rounded-2xl border bg-card p-3 text-start transition-colors outline-none",
        "hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/30",
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground [&_svg]:size-4.5">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">{description}</span>
      </span>
      <IconArrowRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  )
}
