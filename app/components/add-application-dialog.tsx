import { useEffect, useId, useState } from "react"
import { Link, useFetcher, useLocation, useRouteLoaderData } from "react-router"
import { IconChevronDown, IconDeviceFloppy, IconLoader2, IconSparkles, IconTargetArrow } from "@tabler/icons-react"

import { AlreadyAppliedFields, ApplicationFields } from "~/components/application-form"
import { AgentPicker, agentName, useAgentChoice, useCanRunAgent } from "~/components/agent-run"
import { Button } from "~/components/ui/button"
import { ButtonGroup } from "~/components/ui/button-group"
import { Dialog, DialogClose, DialogDescription, DialogTitle, DialogTrigger } from "~/components/ui/dialog"
import { useCloseGuard } from "~/components/close-guard"
import {
  PinnedDialogBody,
  PinnedDialogContent,
  PinnedDialogFooter,
  PinnedDialogHeader,
} from "~/components/pinned-dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { Textarea } from "~/components/ui/textarea"
import type { ApplicationStatus } from "~/lib/application-status"
import { jobUrlProblem } from "~/lib/job-posting"
import type { loader as rootLoader } from "~/root"

type Tab = "url" | "text" | "manual"

/** What the primary button does after saving: nothing more, score the keyword match, or tailor the resume too. */
type Next = "save" | "match" | "tailor"

const NEXT: Record<Next, { label: string; menu: string; hint: string; icon: React.ReactNode }> = {
  save: {
    label: "Save job",
    menu: "Save only",
    hint: "Adds the job to your list. Match or tailor it later.",
    icon: <IconDeviceFloppy />,
  },
  match: {
    label: "Save & match keywords",
    menu: "Keyword matching only",
    hint: "Scores how well your resume's keywords match the posting. No AI.",
    icon: <IconTargetArrow />,
  },
  tailor: {
    label: "Save & tailor resume",
    menu: "Keyword matching & tailor resume",
    hint: "Scores the match, then tailors your resume for this job.",
    icon: <IconSparkles />,
  },
}

/**
 * "Add application" as a popup, over whatever page it's on. Three ways in: a
 * link or pasted text, which an AI agent reads, or the form. The split button
 * saves it and, as picked from its menu, does nothing more ("Save job"),
 * scores the keyword match ("Save & match keywords") or also starts tailoring
 * the resume ("Save & tailor resume"). Already applied, or with no
 * resume, a plain "Save job" only saves it. All go through the /applications/new action, which opens the new
 * application's page. `trigger` is the element that opens it; `status` is the
 * one the new application starts in (a board column's), Work In Progress if not given.
 */
export function AddApplicationDialog({
  trigger,
  status = "wip",
}: {
  trigger: React.ReactElement
  status?: ApplicationStatus
}) {
  const canUseAi = useCanRunAgent()
  const hasProfile = useRouteLoaderData<typeof rootLoader>("root")?.hasProfile ?? false
  const choice = useAgentChoice()
  const agent = choice.agent ?? "claude"
  const who = agent === "claude" ? "Claude" : choice.model || agentName(agent)

  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>("manual")
  // Bumped each time it opens, so everything starts empty (and today's date) again.
  const [opening, setOpening] = useState(0)
  // "I already applied": saved to keep track of, not tailored.
  const [applied, setApplied] = useState(false)
  const [next, setNext] = useState<Next>("tailor")
  const formIds: Record<Tab, string> = { url: useId(), text: useId(), manual: useId() }

  const save = useFetcher<{ error?: string }>()
  const busy = save.state !== "idle"
  const pressed = busy ? save.formData?.get("intent") : null
  // Which opening the last save came from: an error from an earlier one isn't shown.
  const [savedFrom, setSavedFrom] = useState<number | null>(null)
  const error = !busy && savedFrom === opening ? save.data?.error : undefined

  // Saving opens the new application: close once the page changes.
  const location = useLocation()
  useEffect(() => setOpen(false), [location.key])

  const needsAi = tab !== "manual"
  const canSave = !needsAi || canUseAi
  // The keyword match needs only the resume; tailoring needs an agent too.
  const canMatch = canSave && hasProfile && !applied
  const canTailor = canMatch && canUseAi
  const nextAction: Next = next === "tailor" && !canTailor ? "match" : next
  const modelMissing = agent !== "claude" && !choice.model
  const working = needsAi ? `${who} is reading the posting…` : "Saving…"

  /**
   * A tab's form. The buttons below the tabs submit the open tab's form, with
   * the button's intent. Called as a function, not rendered as a component: a
   * component made here would be new on every render and lose what's typed.
   */
  const tabForm = (source: Tab, children: React.ReactNode) => (
    <save.Form
      key={opening}
      id={formIds[source]}
      method="post"
      action="/applications/new"
      onSubmit={() => setSavedFrom(opening)}
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="source" value={source} />
      <input type="hidden" name="agent" value={agent} />
      {agent !== "claude" && <input type="hidden" name="model" value={choice.model} />}
      {children}
    </save.Form>
  )

  // Closing with something typed, or while the posting is being read and saved, asks first.
  const guard = useCloseGuard({
    open,
    busy,
    onOpenChange: (next: boolean) => {
      if (next) {
        setOpening((n) => n + 1)
        setApplied(status !== "wip")
        setNext("tailor")
        setTab(canUseAi ? "url" : "manual")
      }
      setOpen(next)
    },
  })

  return (
    <Dialog open={open} onOpenChange={guard.onOpenChange}>
      <DialogTrigger render={trigger} />
      {/*
        A pinned popup: the header with the tab bar, and the buttons with their hint, stay put; only the tab's
        fields scroll, so a long pasted posting grows its text box without pushing the buttons away.
      */}
      <PinnedDialogContent className="sm:max-w-2xl" {...guard.contentProps}>
        <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)} className="flex-1 gap-0">
          <PinnedDialogHeader className="gap-4 pe-6">
            {/* pe-8 (with the header's pe-6) keeps the title clear of the close button; the tab bar runs full width. */}
            <div className="flex flex-col gap-1.5 pe-8">
              <DialogTitle>Add an application</DialogTitle>
              <DialogDescription>
                Add the job you're applying to, then let Anvil score your resume against it and tailor it.
              </DialogDescription>
            </div>
            <TabsList className="w-full">
              <TabsTrigger value="url" disabled={busy}>
                URL
              </TabsTrigger>
              <TabsTrigger value="text" disabled={busy}>
                Text
              </TabsTrigger>
              <TabsTrigger value="manual" disabled={busy}>
                Manual
              </TabsTrigger>
            </TabsList>
          </PinnedDialogHeader>

          {/* All three stay mounted, so what's typed in one survives a look at another. */}
          <PinnedDialogBody className="gap-5">
            <TabsContent value="url" keepMounted className="flex-none">
              {canUseAi ? (
                tabForm(
                  "url",
                  <>
                    <JobUrlField id={`${formIds.url}-input`} readOnly={busy} />
                    <p className="text-sm text-muted-foreground">
                      Anvil opens the page and {who} fills in the job's details: company, role, location, description,
                      responsibilities and requirements. Pages behind a login, like LinkedIn, can't be opened: paste the
                      posting on the Text tab instead.
                    </p>
                  </>,
                )
              ) : (
                <NoAgent onManual={() => setTab("manual")} />
              )}
            </TabsContent>

            <TabsContent value="text" keepMounted className="flex-none">
              {canUseAi ? (
                tabForm(
                  "text",
                  <>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor={`${formIds.text}-input`}>Job text</Label>
                      <Textarea
                        id={`${formIds.text}-input`}
                        name="text"
                        required
                        maxLength={50_000}
                        placeholder="Paste the job posting"
                        readOnly={busy}
                        className="min-h-40"
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {who} splits the posting into the job's details: company, role, location, description,
                      responsibilities and requirements.
                    </p>
                  </>,
                )
              ) : (
                <NoAgent onManual={() => setTab("manual")} />
              )}
            </TabsContent>

            <TabsContent value="manual" keepMounted className="flex-none">
              {tabForm("manual", <ApplicationFields />)}
            </TabsContent>

            {/* Under every tab, tied to the open tab's form. */}
            {canSave && (
              <AlreadyAppliedFields key={opening} form={formIds[tab]} onChange={setApplied} initialStatus={status} />
            )}
          </PinnedDialogBody>

          <PinnedDialogFooter
            className="sm:items-end"
            notice={
              <>
                {canSave && !applied && (
                  <p className="text-xs text-muted-foreground">
                    {!hasProfile
                      ? "To match and tailor your resume for jobs, set up your resume first."
                      : nextAction === "tailor"
                        ? `"Save & tailor resume" then has ${who} tailor your resume for this job in the background, using only facts from your resume, which stays as it is.`
                        : nextAction === "match"
                          ? `"Save & match keywords" then shows how well your resume's keywords match the posting, without changing it.`
                          : `"Save job" adds it to your list. Its page can match and tailor your resume later.`}
                  </p>
                )}
                {error && (
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                )}
              </>
            }
          >
            {canUseAi && (needsAi || nextAction === "tailor") && (
              <div className="flex flex-wrap items-end gap-2 sm:me-auto">
                <AgentPicker choice={choice} disabled={busy} />
              </div>
            )}
            <DialogClose render={<Button type="button" variant="ghost" />}>Cancel</DialogClose>
            {/* Already applied, or no resume: nothing to match, so it's only added. */}
            {!canMatch && (
              <Button
                type="submit"
                form={formIds[tab]}
                name="intent"
                value="save"
                disabled={busy || !canSave || (needsAi && modelMissing)}
              >
                {pressed === "save" && <IconLoader2 className="animate-spin" />}
                {pressed === "save" ? working : "Save job"}
              </Button>
            )}
            {canMatch && (
              <ButtonGroup>
                <Button
                  type="submit"
                  form={formIds[tab]}
                  name="intent"
                  value={nextAction}
                  disabled={busy || ((needsAi || nextAction === "tailor") && modelMissing)}
                >
                  {pressed === nextAction ? <IconLoader2 className="animate-spin" /> : NEXT[nextAction].icon}
                  {pressed === nextAction ? working : NEXT[nextAction].label}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={<Button type="button" size="icon" aria-label="Choose what happens after adding" />}
                    disabled={busy}
                    className="border-s border-primary-foreground/25"
                  >
                    <IconChevronDown />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-auto min-w-64">
                    <DropdownMenuRadioGroup value={nextAction} onValueChange={(value) => setNext(value as Next)}>
                      {(["save", "match", "tailor"] as const).map((n) => (
                        <DropdownMenuRadioItem
                          key={n}
                          value={n}
                          disabled={n === "tailor" && !canTailor}
                          className="flex-col items-start gap-0.5"
                        >
                          <span className="font-medium">{NEXT[n].menu}</span>
                          <span className="text-xs text-muted-foreground">
                            {n === "tailor" && !canTailor ? "Needs Claude Code or an AI provider" : NEXT[n].hint}
                          </span>
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </ButtonGroup>
            )}
          </PinnedDialogFooter>
        </Tabs>
        {guard.confirm}
      </PinnedDialogContent>
    </Dialog>
  )
}

/**
 * The URL tab's link, checked as it's typed (jobUrlProblem). The problem shows
 * once the user leaves the field or tries to save, and until it's fixed the
 * browser won't submit the form.
 */
function JobUrlField({ id, readOnly }: { id: string; readOnly: boolean }) {
  const [problem, setProblem] = useState<string | null>(null)
  const [shown, setShown] = useState(false)
  const errorId = `${id}-error`
  const visible = shown && problem

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>Job posting URL</Label>
      <Input
        id={id}
        name="url"
        type="url"
        required
        placeholder="https://company.com/careers/123"
        readOnly={readOnly}
        autoFocus
        aria-invalid={visible ? true : undefined}
        aria-describedby={visible ? errorId : undefined}
        onChange={(e) => {
          const next = jobUrlProblem(e.currentTarget.value)
          e.currentTarget.setCustomValidity(next ?? "")
          setProblem(next)
        }}
        onBlur={(e) => setShown(e.currentTarget.value.trim() !== "")}
        // Saving with a bad or empty link: show why, in place of the browser's bubble.
        onInvalid={(e) => {
          e.preventDefault()
          const input = e.currentTarget
          setProblem(input.validationMessage === "" ? null : (jobUrlProblem(input.value) ?? input.validationMessage))
          setShown(true)
          input.focus()
        }}
      />
      {visible && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}

/** The URL and Text tabs when no agent can run: how to get one, or the way to the form. */
function NoAgent({ onManual }: { onManual: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 text-sm">
      <p className="text-muted-foreground">
        To read job postings with AI, Anvil needs Claude Code installed on this computer, or an AI provider set up in
        Settings.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={onManual}>
          Enter it manually
        </Button>
        <Button variant="outline" nativeButton={false} render={<Link to="/settings" />}>
          Open Settings
        </Button>
      </div>
    </div>
  )
}
