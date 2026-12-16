import { useEffect, useId, useState } from "react"
import { Link, useFetcher } from "react-router"
import { IconArrowLeft, IconArrowRight, IconCheck, IconFolderPlus, IconPlus, IconTag, IconX } from "@tabler/icons-react"
import { cn } from "cn"

import { Button } from "~/components/ui/button"
import { Checkbox } from "~/components/ui/checkbox"
import { Dialog, DialogClose, DialogDescription, DialogTitle, DialogTrigger } from "~/components/ui/dialog"
import { useCloseGuard } from "~/components/close-guard"
import {
  PinnedDialogBody,
  PinnedDialogContent,
  PinnedDialogFooter,
  PinnedDialogHeader,
} from "~/components/pinned-dialog"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select"

type Step = "choose" | "group" | "skill"
/** What a save added: a group (maybe with its first skill), or a skill in a group. */
type Saved = { kind: "group"; name: string; skill?: string } | { kind: "skill"; name: string; group: string }

const INTENTS = { group: "add-skill-group", skill: "add-skill" } as const

/**
 * "Add skill" as a small popup on the Resume page. It starts with a choice:
 * a new skill group, or one skill in an existing group (a skill needs a group,
 * so with none yet only the group is offered). Each save adds one thing; with
 * "Add another" ticked the popup stays open and starts over. Ratings and
 * context live on the Skills page, which the footer links to.
 */
export function AddSkillsDialog({ groups }: { groups: string[] }) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<Step>("choose")
  // Bumped each time the flow starts over, so the forms start empty again.
  const [round, setRound] = useState(0)
  const [addAnother, setAddAnother] = useState(false)
  const [group, setGroup] = useState("")
  const [pending, setPending] = useState<Saved | null>(null)
  // On the group step: whether to add its first skill along with it.
  const [withSkill, setWithSkill] = useState(false)
  const [saved, setSaved] = useState<Saved | null>(null)
  const fetcher = useFetcher<{ intent: string; error: string | null }>()
  const saving = fetcher.state !== "idle"
  const ours = fetcher.data?.intent === INTENTS.group || fetcher.data?.intent === INTENTS.skill
  const error = ours ? fetcher.data!.error : null
  const groupId = useId()
  const nameId = useId()
  const skillId = useId()

  const restart = (preferGroup?: string) => {
    setStep("choose")
    setRound((n) => n + 1)
    setGroup(preferGroup ?? "")
  }

  // Once a save goes through (the loader has the new skill by then), close,
  // or start over when adding another.
  useEffect(() => {
    if (fetcher.state !== "idle" || !ours || fetcher.data!.error !== null || !pending) return
    setSaved(pending)
    setPending(null)
    guard.markClean()
    if (addAnother) restart(pending.kind === "group" ? pending.name : pending.group)
    else setOpen(false)
  }, [fetcher.state, fetcher.data])

  // The group picker defaults to the last one used this time, else the first.
  const selectedGroup = groups.includes(group) ? group : (groups[0] ?? "")

  const choose = (next: Step) => {
    setSaved(null)
    setWithSkill(false)
    setStep(next)
  }

  const guard = useCloseGuard({
    open,
    busy: saving,
    onOpenChange: (next: boolean) => {
      if (next) {
        restart()
        setSaved(null)
        setAddAnother(false)
      }
      setOpen(next)
    },
  })

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <IconPlus />
            Add skill
          </Button>
        }
      />
      <PinnedDialogContent
        className="sm:max-w-md"
        {...guard.contentProps}
        note={
          <>
            <span>Rate your skills and add context about them on the Skills page.</span>
            <Link
              to="/skills"
              className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
            >
              Manage skills
              <IconArrowRight className="size-3.5" />
            </Link>
          </>
        }
      >
        <PinnedDialogHeader>
          <DialogTitle>
            {step === "choose" ? "Add to your skills" : step === "group" ? "New skill group" : "New skill"}
          </DialogTitle>
          <DialogDescription>
            {step === "choose"
              ? "Skills sit in groups, like Cloud or Languages."
              : step === "group"
                ? "Name the group, and add its first skill if you like."
                : "Pick its group and name the skill."}
          </DialogDescription>
        </PinnedDialogHeader>

        {step === "choose" ? (
          <>
            <PinnedDialogBody>
              {saved && <SavedNote saved={saved} />}
              <div className="grid gap-2">
                <ChoiceButton
                  icon={<IconTag />}
                  title="Skill"
                  description={
                    groups.length > 0 ? "Add one skill to a group." : "Create a group first: every skill goes in one."
                  }
                  disabled={groups.length === 0}
                  onClick={() => choose("skill")}
                />
                <ChoiceButton
                  icon={<IconFolderPlus />}
                  title="Skill group"
                  description="Start a new group of skills."
                  onClick={() => choose("group")}
                />
              </div>
            </PinnedDialogBody>
            <PinnedDialogFooter>
              <DialogClose render={<Button type="button" variant="ghost" />}>{saved ? "Done" : "Cancel"}</DialogClose>
            </PinnedDialogFooter>
          </>
        ) : (
          <fetcher.Form
            key={`${round}-${step}`}
            method="post"
            action="/resume"
            className="flex flex-1 flex-col"
            onSubmit={(e) => {
              const form = new FormData(e.currentTarget)
              const name = String(form.get("group") ?? "").trim()
              const skill = String(form.get("skill") ?? "").trim()
              setPending(
                step === "group"
                  ? { kind: "group", name, skill: skill || undefined }
                  : { kind: "skill", name: skill, group: selectedGroup },
              )
            }}
          >
            <input type="hidden" name="intent" value={INTENTS[step]} />

            <PinnedDialogBody>
              {step === "group" ? (
                <>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={nameId}>Group name</Label>
                    <Input
                      id={nameId}
                      name="group"
                      required
                      maxLength={200}
                      placeholder="Cloud"
                      autoComplete="off"
                      autoFocus
                      readOnly={saving}
                    />
                  </div>
                  {withSkill ? (
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={skillId}>First skill</Label>
                      <div className="flex items-center gap-2">
                        <Input
                          id={skillId}
                          name="skill"
                          required
                          maxLength={200}
                          placeholder="AWS"
                          autoComplete="off"
                          autoFocus
                          readOnly={saving}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Don't add a skill"
                          disabled={saving}
                          onClick={() => setWithSkill(false)}
                        >
                          <IconX />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="self-start"
                      disabled={saving}
                      onClick={() => setWithSkill(true)}
                    >
                      <IconPlus />
                      Add a skill to it
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <div className="flex flex-col gap-1.5">
                    <Label id={groupId}>Group</Label>
                    <Select
                      name="group"
                      value={selectedGroup}
                      onValueChange={(value) => {
                        guard.markDirty()
                        setGroup(String(value))
                      }}
                      disabled={saving}
                    >
                      <SelectTrigger aria-labelledby={groupId} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {groups.map((g) => (
                          <SelectItem key={g} value={g}>
                            {g}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={nameId}>Skill</Label>
                    <Input
                      id={nameId}
                      name="skill"
                      required
                      maxLength={200}
                      placeholder="AWS"
                      autoComplete="off"
                      autoFocus
                      readOnly={saving}
                    />
                  </div>
                </>
              )}

              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </PinnedDialogBody>

            <PinnedDialogFooter className="items-center sm:justify-between">
              <Label className="flex items-center gap-2 text-sm font-normal">
                <Checkbox checked={addAnother} onCheckedChange={(checked) => setAddAnother(checked === true)} />
                Add another
              </Label>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" disabled={saving} onClick={() => setStep("choose")}>
                  <IconArrowLeft />
                  Back
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving…" : step === "group" ? "Add group" : "Add skill"}
                </Button>
              </div>
            </PinnedDialogFooter>
          </fetcher.Form>
        )}
        {guard.confirm}
      </PinnedDialogContent>
    </Dialog>
  )
}

/** What the last save added, shown when the popup starts over for another. */
function SavedNote({ saved }: { saved: Saved }) {
  return (
    <p role="status" className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-sm">
      <IconCheck className="size-4 shrink-0 text-primary" />
      <span>
        {saved.kind === "group" ? (
          <>
            Added the group <span className="font-medium">{saved.name}</span>
            {saved.skill && (
              <>
                {" "}
                with <span className="font-medium">{saved.skill}</span>
              </>
            )}
            .
          </>
        ) : (
          <>
            Added <span className="font-medium">{saved.name}</span> to{" "}
            <span className="font-medium">{saved.group}</span>.
          </>
        )}
      </span>
    </p>
  )
}

function ChoiceButton({
  icon,
  title,
  description,
  disabled = false,
  onClick,
}: {
  icon: React.ReactNode
  title: string
  description: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-2xl border bg-card p-3 text-start transition-colors outline-none",
        "hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/30",
        "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-border disabled:hover:bg-card",
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground [&_svg]:size-4.5">
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted-foreground">{description}</span>
      </span>
      {!disabled && <IconArrowRight className="size-4 shrink-0 text-muted-foreground" />}
    </button>
  )
}
