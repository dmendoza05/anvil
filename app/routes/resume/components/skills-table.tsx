import { Link } from "react-router"
import { IconStar, IconStarFilled } from "@tabler/icons-react"
import { cn } from "cn"

import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table"
import { CollapsibleSection } from "~/routes/resume/components/collapsible-section"
import type { RatedSkillGroup, SkillNote } from "~/lib/db/skills.server"
import { SKILL_RATING_LABELS, SKILL_RATINGS } from "~/lib/skill-ratings"

/**
 * The master resume's skills as a collapsible table: one row per group, its
 * skills as chips. Hovering (or tapping) a group or skill that has a rating or
 * context shows them.
 */
export function SkillsTable({ groups }: { groups: RatedSkillGroup[] }) {
  return (
    <CollapsibleSection
      id="skills"
      title="Skills"
      meta={groups.length > 0 && `${groups.length} ${groups.length === 1 ? "group" : "groups"}`}
      actions={
        groups.length > 0 && (
          <Link to="/skills" className="text-sm text-muted-foreground hover:text-foreground">
            Manage skills
          </Link>
        )
      }
    >
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing here yet.{" "}
          <Link to="/skills" className="underline underline-offset-4">
            Add skills
          </Link>
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-0">Group</TableHead>
              <TableHead>Skills</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {groups.map((group) => (
              <TableRow key={group.label} className="hover:bg-transparent">
                <TableCell className="py-2.5 align-top font-medium">
                  <NoteHint name={group.label} note={group}>
                    {group.label}
                  </NoteHint>
                </TableCell>
                <TableCell className="py-2 whitespace-normal">
                  <ul className="flex flex-wrap gap-1.5">
                    {group.items.map((skill) => (
                      <li key={skill.name}>
                        <NoteHint name={skill.name} note={skill} chip>
                          {skill.name}
                        </NoteHint>
                      </li>
                    ))}
                  </ul>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CollapsibleSection>
  )
}

/**
 * A group name or skill chip. With a rating or context it opens a popover on
 * hover and on tap (touch screens have no hover); without, it's plain text.
 */
function NoteHint({
  name,
  note,
  chip = false,
  children,
}: {
  name: string
  note: SkillNote
  chip?: boolean
  children: React.ReactNode
}) {
  const hasNote = note.rating !== null || Boolean(note.explanation)
  const look = chip
    ? "inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs"
    : "inline-flex items-center gap-1 rounded-md"

  if (!hasNote) return <span className={cn(look, chip && "text-muted-foreground")}>{children}</span>

  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        className={cn(
          look,
          "cursor-help outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          chip
            ? "text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 data-popup-open:border-primary/40 data-popup-open:bg-primary/10"
            : "underline decoration-muted-foreground/50 decoration-dotted underline-offset-4 hover:decoration-foreground",
        )}
      >
        {children}
        {note.rating !== null && <IconStarFilled aria-hidden className="size-3 text-primary" />}
      </PopoverTrigger>
      <PopoverContent side="top" className="flex w-64 flex-col gap-2">
        <p className="font-medium">{name}</p>
        {note.rating !== null && (
          <div className="flex items-center gap-2" aria-label={`Rated ${note.rating} of 5, ${SKILL_RATING_LABELS[note.rating]}`}>
            <span className="flex" aria-hidden>
              {SKILL_RATINGS.map((value) => {
                const Star = value <= note.rating! ? IconStarFilled : IconStar
                return (
                  <Star
                    key={value}
                    className={cn("size-3.5", value <= note.rating! ? "text-primary" : "text-muted-foreground/50")}
                  />
                )
              })}
            </span>
            <span className="text-xs text-muted-foreground">{SKILL_RATING_LABELS[note.rating]}</span>
          </div>
        )}
        {note.explanation && <p className="text-xs leading-relaxed whitespace-pre-line text-muted-foreground">{note.explanation}</p>}
      </PopoverContent>
    </Popover>
  )
}
