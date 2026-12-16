# Dialogs: header and actions stay in view, the body scrolls

Applies to every popup: `Dialog`, `AlertDialog` and `Sheet` from `~/components/ui/`, and any
component of our own that wraps them.

When a popup's content grows taller than the screen, its top and bottom must never scroll out
of view:

- **Header (title and description) stays pinned at the top**, so the user always knows what the
  popup is for.
- **Footer (the call to action) stays pinned at the bottom**, so the action the popup asks for
  is always reachable without scrolling.
- **Only the body scrolls**, passing beneath the header and footer.

Header and footer are optional. Not every popup has a title, a description or a call to action,
and some shouldn't be pinned at all. That is the user's call, so ask first.

## Ask before building a popup

Before creating a new popup (or reworking one's layout), ask the user, in one question round:

1. **What is it for?** What the user does in it and what it leads to (confirm a delete, fill a
   form, pick from a list, read details...).
2. **Header:** title and description, title only, or none?
3. **Call to action:** which buttons, if any (for example "Save" and "Cancel")?
4. **Pinning:** keep the header and footer pinned while the body scrolls (the default, and the
   recommended option), pin only one of them, or turn it off and let the whole popup scroll as
   one?

Skip a question only when the user has already answered it in the conversation. Build exactly
what they chose: leave out the parts they don't want, and don't pin what they asked not to pin.

## Build it with `~/components/pinned-dialog`

Don't lay a popup out by hand: `app/components/pinned-dialog.tsx` does it, for both `Dialog` and
`AlertDialog`. The model is the "Add work history" popup
(`app/components/add-work-history/add-work-history-dialog.tsx`): read it before building a new one.

```tsx
import { Dialog, DialogClose, DialogDescription, DialogTitle, DialogTrigger } from "~/components/ui/dialog"
import {
  PinnedDialogBody,
  PinnedDialogContent,
  PinnedDialogFooter,
  PinnedDialogHeader,
} from "~/components/pinned-dialog"

<Dialog>
  <DialogTrigger render={<Button>Add role</Button>} />
  <PinnedDialogContent className="sm:max-w-xl" note={<>…a link to the page that manages this…</>}>
    <PinnedDialogHeader>
      <DialogTitle>Add a role</DialogTitle>
      <DialogDescription>A job, internship or other position you held.</DialogDescription>
    </PinnedDialogHeader>
    <form className="flex flex-1 flex-col" onSubmit={…}>
      <PinnedDialogBody>…fields: the only part that scrolls…</PinnedDialogBody>
      <PinnedDialogFooter>
        <DialogClose render={<Button type="button" variant="ghost" />}>Cancel</DialogClose>
        <Button type="submit">Add role</Button>
      </PinnedDialogFooter>
    </form>
  </PinnedDialogContent>
</Dialog>
```

- **`PinnedDialogContent`** (or **`PinnedAlertDialogContent`**) replaces the stock content. It
  caps the popup at the window (`100dvh`, so mobile browser bars don't hide the footer) and
  holds one scroll area. Takes the stock props (`className` for the width, `showCloseButton`).
- **`PinnedDialogHeader`**: title and description, and anything else that must stay in view up
  top (the add-application popup's tab bar). It's sticky, so the body scrolls behind it.
- **`PinnedDialogBody`**: what scrolls. A column with `gap-4` and the popup's padding.
- **`PinnedDialogFooter`**: the buttons, in the stock footer's row (its `className` goes to the
  row). Its `notice` prop holds what must stay next to the buttons: a hint about what the button
  does, an error.
- **`note`** on the content: a muted bar under everything, always in view.
- **`pin`** on the content: `"both"` (default), `"header"`, `"footer"` or `"none"`. This is the
  user's opt-out: pass what they chose. `"none"` scrolls the whole popup as one, still capped
  at the window.
- The dividers under the header and above the footer appear only while there's more to scroll
  to in that direction; they're built in.

The parts can sit inside a `<form>` or `<Tabs>` (the header and footer stick to the scroll
area's edges, whatever wraps them); give that wrapper `flex flex-1 flex-col`, and `gap-0` if it
has a gap of its own. Use them in order: header, body, footer.

### Variants

- **No header:** leave out `PinnedDialogHeader`, but keep a `DialogTitle` with
  `className="sr-only"` in the body so screen readers still announce the popup.
- **No call to action:** leave out `PinnedDialogFooter`.
- **Long description:** keep the pinned header short (title, one line). Long text, like setup
  steps, goes in the body (an `AlertDialogDescription` can sit there); see `SetupClaudeDialog`
  in `app/components/app-shell/sidebar/sidebar-settings.tsx`.
- **Something wide in the header** (a tab bar): give the header `pe-6` and wrap the title and
  description in a `pe-8` div, so only they stay clear of the close button.
- **`Sheet`:** not covered by the component. The chat sheet already pins its header and
  scrolls its own content. For a new one: `SheetContent` is a flex column; give the body
  `min-h-0 flex-1 overflow-y-auto px-6` and the header and footer `shrink-0`. Top and bottom
  sheets are `h-auto`: also cap them with `max-h-[calc(100dvh-2rem)]`.
- **Changing the component:** it's ours, not shadcn's, so edit it in place, and keep every
  popup that uses it working.

## Closing a popup with work in it: `~/components/close-guard`

A popup that takes input or runs a job (a save, an AI reply, a check) asks before it closes, in a
nested confirmation, while that job is in flight or once the user has entered something. Every
way of closing asks: Escape, a click outside, the X and the popup's own Cancel button. A popup
that closes because it finished (its own `setOpen(false)` after a save) never asks.

```tsx
const guard = useCloseGuard({ open, busy: saving, onOpenChange: (next: boolean) => { …reset on open…; setOpen(next) } })

<Dialog open={open} onOpenChange={guard.onOpenChange}>
  <PinnedDialogContent {...guard.contentProps}>
    …
    {guard.confirm}
  </PinnedDialogContent>
</Dialog>
```

- `contentProps` counts any input or change event inside the popup as unsaved input. Pass
  `dirty` when the popup knows better (a name filled by a suggestion button, a rename that's
  unchanged), or `trackInput: false` when there's nothing to type.
- A control that fires no input event (a `Select`, a month picker) calls `guard.markDirty()`, or
  `useCloseGuardDirty()` from a component further down.
- A form further down that holds the save: wrap it in `<CloseGuardProvider guard={guard}>` and
  call `useCloseGuardBusy(saving)` in it, and `useCloseGuardSaved()` after a save that starts the
  form over ("Add another").
- Leave it out of popups that only confirm one click (a delete) and of the chat panel, which
  keeps running when closed.

## Checking it

Before calling a popup done, check it with content taller than the window (or a short window):
the title, description and buttons stay visible, the body scrolls, and nothing is cut off at
the bottom on a phone-sized screen. If it's guarded, check that closing it untouched doesn't ask,
and that closing it with something typed does.
