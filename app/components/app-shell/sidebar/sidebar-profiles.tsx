import { useEffect, useId, useState } from "react"
import { useFetcher, useRouteLoaderData } from "react-router"
import { IconLoader2, IconPencil, IconPlus, IconSelector } from "@tabler/icons-react"

import { AppLogo } from "~/components/app-logo"
import { Button } from "~/components/ui/button"
import { Dialog, DialogClose, DialogDescription, DialogTitle } from "~/components/ui/dialog"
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
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import { RoleInput } from "~/components/role-input"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "~/components/ui/sidebar"
import { useT } from "~/lib/i18n"
import type { loader as rootLoader } from "~/root"

type ProfileOption = { id: string; name: string | null; label: string | null }
type ActionResult = { error?: string; ok?: boolean } | undefined

const PROFILE_NAME_MAX = 60
const PROFILE_LABEL_MAX = 60

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?"
}

/** A profile's initials in a rounded square, like the logo next to it. */
function ProfileMark({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="flex size-6 shrink-0 items-center justify-center rounded-md border bg-muted text-[0.625rem] font-semibold"
    >
      {initials(name)}
    </span>
  )
}

/**
 * The top of the sidebar: which profile is open, and a menu to switch to
 * another, add one or rename this one. Each profile is its own workspace
 * (resume, applications, skills, chats), so switching opens its dashboard.
 */
export function SidebarProfiles() {
  const t = useT()
  const { isMobile } = useSidebar()
  const root = useRouteLoaderData<typeof rootLoader>("root")
  const profiles: ProfileOption[] = root?.profiles.list ?? [{ id: "main", name: null, label: null }]
  const activeId = root?.profiles.activeId ?? "main"
  const nameOf = (profile: ProfileOption) => profile.name ?? t("profiles.main")
  const active = profiles.find((p) => p.id === activeId) ?? profiles[0]

  const switcher = useFetcher<ActionResult>()
  const [dialog, setDialog] = useState<"create" | "rename" | null>(null)
  const switchingTo = switcher.state !== "idle" ? String(switcher.formData?.get("id") ?? "") : null
  const switchError = switcher.state === "idle" ? switcher.data?.error : undefined

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<SidebarMenuButton size="lg" className="aria-expanded:bg-muted" tooltip={t("profiles.switch")} />}
          >
            {/* size-8! beats the menu button's 16px icon rule, so the logo is 32px expanded and collapsed.
                The view-transition name lets the home page's logo glide into it (see app.css). */}
            <AppLogo className="size-8! shrink-0 [view-transition-name:anvil-logo]" decorative />
            <span className="grid flex-1 text-left leading-tight">
              <span className="truncate font-semibold">{nameOf(active)}</span>
              {active.label && <span className="truncate text-xs text-muted-foreground">{active.label}</span>}
            </span>
            {switchingTo ? (
              <IconLoader2 className="ml-auto size-4 animate-spin" aria-hidden />
            ) : (
              <IconSelector className="ml-auto size-4" aria-hidden />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-60" side={isMobile ? "bottom" : "right"} align="start" sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">{t("profiles.title")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={activeId}
                onValueChange={(id: string) => {
                  if (id === activeId) return
                  switcher.submit({ intent: "switch", id }, { method: "post", action: "/api/profiles" })
                }}
              >
                {profiles.map((profile) => (
                  <DropdownMenuRadioItem key={profile.id} value={profile.id}>
                    <ProfileMark name={nameOf(profile)} />
                    <span className="truncate">{nameOf(profile)}</span>
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => setDialog("create")}>
                <IconPlus />
                {t("profiles.new")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setDialog("rename")}>
                <IconPencil />
                {t("profiles.rename")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        {switchError && (
          <p role="alert" className="px-2 pt-1 text-xs text-destructive group-data-[collapsible=icon]:hidden">
            {switchError === "busy" ? t("profiles.busy") : switchError}
          </p>
        )}
        <ProfileNameDialog
          mode={dialog}
          profileId={active.id}
          currentName={active.name ?? ""}
          currentLabel={active.label ?? ""}
          onClose={() => setDialog(null)}
        />
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

/**
 * Makes a new profile, or renames the open one. A new one asks for the
 * position the user is looking for (its name in the switcher) and their full
 * name (the line under it); either can be left out, but not both.
 */
function ProfileNameDialog({
  mode,
  profileId,
  currentName,
  currentLabel,
  onClose,
}: {
  mode: "create" | "rename" | null
  profileId: string
  currentName: string
  currentLabel: string
  onClose: () => void
}) {
  const t = useT()
  const fieldId = useId()
  const labelFieldId = useId()
  const roleFieldId = useId()
  const fullNameFieldId = useId()
  const fetcher = useFetcher<ActionResult>()
  const [name, setName] = useState("")
  const [label, setLabel] = useState("")
  const [role, setRole] = useState("")
  const [fullName, setFullName] = useState("")
  const busy = fetcher.state !== "idle"

  // Start from the current name and label when renaming, empty when creating.
  useEffect(() => {
    if (!mode) return
    setName(mode === "rename" ? currentName : "")
    setLabel(mode === "rename" ? currentLabel : "")
    setRole("")
    setFullName("")
  }, [mode, currentName, currentLabel])

  // Close when the submission went through: create redirects to the new
  // profile's dashboard, rename answers ok. An error keeps the dialog open.
  const [submitted, setSubmitted] = useState(false)
  useEffect(() => {
    if (!submitted || fetcher.state === "submitting") return
    if (fetcher.state === "loading" || fetcher.data?.ok) onClose()
    if (fetcher.state === "idle") setSubmitted(false)
  }, [submitted, fetcher.state, fetcher.data, onClose])

  const error = fetcher.state === "idle" ? fetcher.data?.error : undefined
  const guard = useCloseGuard({
    open: mode !== null,
    busy,
    dirty:
      mode === "create"
        ? Boolean(role.trim() || fullName.trim())
        : mode === "rename" && (name !== currentName || label !== currentLabel),
    onOpenChange: (open: boolean) => !open && onClose(),
  })
  const canSubmit = mode === "create" ? Boolean(role.trim() || fullName.trim()) : Boolean(name.trim())

  return (
    <Dialog open={mode !== null} onOpenChange={guard.onOpenChange}>
      <PinnedDialogContent className="sm:max-w-md">
        <fetcher.Form
          method="post"
          action="/api/profiles"
          className="flex flex-1 flex-col"
          onSubmit={() => setSubmitted(true)}
        >
          <PinnedDialogHeader>
            <DialogTitle>{mode === "rename" ? t("profiles.rename") : t("profiles.new")}</DialogTitle>
            {mode === "create" && <DialogDescription>{t("profiles.newHint")}</DialogDescription>}
          </PinnedDialogHeader>
          <input type="hidden" name="intent" value={mode ?? "create"} />
          {mode === "rename" && <input type="hidden" name="id" value={profileId} />}
          <PinnedDialogBody>
          {mode === "create" && (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor={roleFieldId}>{t("profiles.role")}</Label>
                <RoleInput id={roleFieldId} name="role" required={false} onValueChange={setRole} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor={fullNameFieldId}>{t("profiles.fullName")}</Label>
                <Input
                  id={fullNameFieldId}
                  name="fullName"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder={t("profiles.fullNamePlaceholder")}
                  autoComplete="name"
                  maxLength={PROFILE_LABEL_MAX}
                />
              </div>
              <p className="text-xs text-muted-foreground">{t("profiles.roleOrNameHint")}</p>
            </>
          )}
          {mode === "rename" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={fieldId}>{t("profiles.name")}</Label>
            <Input
              id={fieldId}
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t("profiles.namePlaceholder")}
              maxLength={PROFILE_NAME_MAX}
              required
              autoFocus
            />
          </div>
          )}
          {mode === "rename" && (
            <div className="flex flex-col gap-2">
              <Label htmlFor={labelFieldId}>{t("profiles.label")}</Label>
              <Input
                id={labelFieldId}
                name="label"
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                placeholder={t("profiles.labelPlaceholder")}
                maxLength={PROFILE_LABEL_MAX}
              />
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error === "busy" ? t("profiles.busy") : error}
            </p>
          )}
          </PinnedDialogBody>
          <PinnedDialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>{t("common.cancel")}</DialogClose>
            <Button type="submit" disabled={busy || !canSubmit}>
              {busy && <IconLoader2 className="animate-spin" />}
              {mode === "rename" ? t("common.save") : t("profiles.create")}
            </Button>
          </PinnedDialogFooter>
        </fetcher.Form>
        {guard.confirm}
      </PinnedDialogContent>
    </Dialog>
  )
}
