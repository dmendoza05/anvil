import { useRef, useState } from "react"
import { useRouteLoaderData } from "react-router"
import { IconArrowDown, IconArrowUp, IconPlus, IconSparkles, IconTrash } from "@tabler/icons-react"

import { openClaudeChat, useClaudeChatAvailable } from "~/components/app-shell/claude-chat"
import { Button } from "~/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { Textarea } from "~/components/ui/textarea"
import { writeBulletPrompt } from "~/lib/claude-prompts"
import type { loader as rootLoader } from "~/root"

type Bullet = { id: number; text: string }

/**
 * A role's bullets in its edit form, as a table: move up, move down, the
 * bullet's text box (posted as "bullet", in order), Ask Claude, delete. "Ask Claude" opens the chat
 * with a request to help write that bullet; Claude suggests and the user
 * pastes the one they like.
 */
export function BulletsEditor({
  initial,
  role,
  maxLength,
}: {
  initial: string[]
  /** Reads the role from the form as it is now ("Senior Engineer at Acme"), for the request to Claude. */
  role: () => string
  maxLength: number
}) {
  const chat = useClaudeChatAvailable()
  const nextId = useRef(initial.length)
  const [bullets, setBullets] = useState<Bullet[]>(() =>
    (initial.length > 0 ? initial : [""]).map((text, id) => ({ id, text })),
  )
  // The bullet to focus after the next render (a new one).
  const focusNext = useRef<number | null>(null)

  const update = (id: number, text: string) => setBullets((list) => list.map((b) => (b.id === id ? { ...b, text } : b)))
  const remove = (id: number) => setBullets((list) => list.filter((b) => b.id !== id))
  const move = (index: number, by: -1 | 1) =>
    setBullets((list) => {
      const next = [...list]
      ;[next[index], next[index + by]] = [next[index + by], next[index]]
      return next
    })
  const add = () => {
    const id = nextId.current++
    focusNext.current = id
    setBullets((list) => [...list, { id, text: "" }])
  }

  const allowEstimates = useRouteLoaderData<typeof rootLoader>("root")?.allowEstimates ?? false
  const askClaude = (bullet: Bullet) =>
    openClaudeChat(
      writeBulletPrompt(
        role(),
        bullet.text.trim(),
        bullets.filter((b) => b !== bullet && b.text.trim()).map((b) => b.text.trim()),
        allowEstimates,
      ),
    )

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">Bullets</legend>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-0 px-1">
                <span className="sr-only">Move up</span>
              </TableHead>
              <TableHead className="w-0 px-1">
                <span className="sr-only">Move down</span>
              </TableHead>
              <TableHead className="px-2">Bullet</TableHead>
              {chat && (
                <TableHead className="w-0 px-1">
                  <span className="sr-only">Ask Claude</span>
                </TableHead>
              )}
              <TableHead className="w-0 px-1">
                <span className="sr-only">Delete</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bullets.map((bullet, i) => (
              <TableRow key={bullet.id} className="hover:bg-transparent">
                <TableCell className="px-1 py-2 align-top">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground"
                    disabled={i === 0}
                    title="Move up"
                    aria-label={`Move bullet ${i + 1} up`}
                    onClick={() => move(i, -1)}
                  >
                    <IconArrowUp />
                  </Button>
                </TableCell>
                <TableCell className="px-1 py-2 align-top">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground"
                    disabled={i === bullets.length - 1}
                    title="Move down"
                    aria-label={`Move bullet ${i + 1} down`}
                    onClick={() => move(i, 1)}
                  >
                    <IconArrowDown />
                  </Button>
                </TableCell>
                <TableCell className="px-2 py-2 whitespace-normal">
                  <Textarea
                    ref={(el) => {
                      if (el && focusNext.current === bullet.id) {
                        focusNext.current = null
                        el.focus()
                      }
                    }}
                    name="bullet"
                    rows={1}
                    maxLength={maxLength}
                    value={bullet.text}
                    onChange={(e) => update(bullet.id, e.target.value)}
                    placeholder="Led the migration of… using…, cutting… by…"
                    aria-label={`Bullet ${i + 1}`}
                    // Sized to its text: ui/textarea's min-h-16 would hold it at three lines' height.
                    className="min-h-0 text-sm"
                  />
                </TableCell>
                {chat && (
                  <TableCell className="px-1 py-2 align-top">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-primary"
                      title={bullet.text.trim() ? "Ask Claude to improve this bullet" : "Ask Claude to help write this bullet"}
                      aria-label={`Ask Claude to help with bullet ${i + 1}`}
                      onClick={() => askClaude(bullet)}
                    >
                      <IconSparkles />
                    </Button>
                  </TableCell>
                )}
                <TableCell className="px-1 py-2 align-top">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground hover:text-destructive"
                    title="Delete"
                    aria-label={`Delete bullet ${i + 1}`}
                    onClick={() => remove(bullet.id)}
                  >
                    <IconTrash />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {bullets.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={chat ? 5 : 4} className="py-4 text-center text-sm text-muted-foreground">
                  No bullets. Add one below.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={add}>
          <IconPlus />
          Add bullet
        </Button>
        {chat && (
          <p className="text-xs text-muted-foreground">
            <IconSparkles className="inline size-3.5 text-primary" /> asks Claude to help write a bullet. Paste the one
            you like, then save.
          </p>
        )}
      </div>
    </fieldset>
  )
}
