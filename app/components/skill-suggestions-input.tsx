import { useMemo, useState } from "react"
import { IconPlus } from "@tabler/icons-react"

import { Input } from "~/components/ui/input"

/** How many suggestions show before "Show all". */
const FEW = 12

const split = (text: string) =>
  text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)

/**
 * A comma-separated skills input (posted as `name`) that suggests the user's
 * own skills, from their Skills section, as chips under it. Clicking one adds
 * it to the list, or finishes the skill being typed. Skills already in the
 * list aren't suggested, and what's being typed after the last comma narrows
 * the chips down.
 */
export function SkillSuggestionsInput({
  id,
  name,
  suggestions,
  defaultValue = "",
  placeholder,
  readOnly,
}: {
  id: string
  name: string
  /** The user's skills, in the order to suggest them. */
  suggestions: string[]
  defaultValue?: string
  placeholder?: string
  readOnly?: boolean
}) {
  const [value, setValue] = useState(defaultValue)
  const [showAll, setShowAll] = useState(false)

  // What's typed after the last comma: the skill being written.
  const typing = value.slice(value.lastIndexOf(",") + 1).trim()
  const chips = useMemo(() => {
    const listed = new Set(split(value).map((s) => s.toLowerCase()))
    const seen = new Set<string>()
    return suggestions.filter((skill) => {
      const key = skill.toLowerCase()
      if (seen.has(key) || listed.has(key)) return false
      seen.add(key)
      return !typing || key.includes(typing.toLowerCase())
    })
  }, [suggestions, value, typing])
  // A typed skill that exactly matches a suggestion is in `listed`, so it's
  // left out; one that's only part of a name keeps its chips.
  const shown = showAll || typing ? chips : chips.slice(0, FEW)

  const add = (skill: string) => {
    // Replace the partly typed skill, or add after the ones already there.
    const done = typing ? split(value.slice(0, value.lastIndexOf(",") + 1)) : split(value)
    setValue([...done, skill].join(", ") + ", ")
  }

  return (
    <div className="flex flex-col gap-2">
      <Input
        id={id}
        name={name}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        // Leave no trailing comma behind once the user moves on.
        onBlur={() => setValue((v) => split(v).join(", "))}
        placeholder={placeholder}
        autoComplete="off"
        readOnly={readOnly}
      />
      {shown.length > 0 && !readOnly && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs text-muted-foreground">From your skills:</p>
          <div className="flex flex-wrap gap-1.5">
            {shown.map((skill) => (
              <button
                key={skill}
                type="button"
                // Keep focus in the input, so typing can go on after a click.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add(skill)}
                aria-label={`Add ${skill}`}
                className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-0.5 text-xs transition-colors outline-none hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/30"
              >
                <IconPlus className="size-3 text-muted-foreground" />
                {skill}
              </button>
            ))}
            {!showAll && !typing && chips.length > FEW && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="rounded-full px-2 py-0.5 text-xs font-medium text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/30"
              >
                Show all {chips.length}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
