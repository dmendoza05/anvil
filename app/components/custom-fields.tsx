import { useEffect, useId, useImperativeHandle, useRef, useState } from "react"
import { IconPlus, IconX } from "@tabler/icons-react"
import { cn } from "cn"

import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import type { CustomField } from "~/lib/db/profile.server"
import { MAX_CUSTOM_FIELD_LABEL, MAX_CUSTOM_FIELD_VALUE, MAX_CUSTOM_FIELDS } from "~/lib/resume-limits"

type Row = CustomField & { key: number }

/** Lets a parent add a row from its own control (a custom section entry's "Add field" menu). */
export type CustomFieldsHandle = { add: () => void }

/**
 * Fields the user names themselves, for what a form has no field for: each row
 * a label ("Repository") and its value ("github.com/you/project"), with a
 * button to take it off, then "Add custom field". Inside an entry's form it
 * posts customFieldLabel and customFieldValue per row (read by
 * customFieldsFromForm), plus a customFields marker so the server knows the
 * form had them even when every row was removed. Controlled (`value` and
 * `onChange`), it's for a form that keeps its own state (the tailored resume
 * editor): set `post` to false there.
 */
export function CustomFieldsInput({
  defaultValue,
  value,
  onChange,
  post = true,
  disabled,
  addButton = true,
  hint = 'Anything this form doesn\'t ask for. Printed on your resume as "Label: value".',
  placeholder = { label: "Repository", value: "github.com/you/project" },
  ref,
}: {
  defaultValue?: CustomField[]
  /** The rows, when the parent holds them (with `onChange`). */
  value?: CustomField[]
  onChange?: (fields: CustomField[]) => void
  /** Give the inputs names, so the surrounding form posts them. */
  post?: boolean
  disabled?: boolean
  /** Show the "Add custom field" button (off when a parent adds rows through `ref`). */
  addButton?: boolean
  hint?: string
  /** Examples in an empty row. */
  placeholder?: CustomField
  ref?: React.Ref<CustomFieldsHandle>
}) {
  const id = useId()
  const nextKey = useRef(0)
  const [ownRows, setOwnRows] = useState<Row[]>(() => (defaultValue ?? []).map((f) => ({ ...f, key: nextKey.current++ })))
  // Controlled rows are keyed by place: the parent's list has no ids.
  const rows: Row[] = value ? value.map((f, i) => ({ ...f, key: i })) : ownRows
  // The row just added, to put the cursor in its label.
  const [focusKey, setFocusKey] = useState<number | null>(null)
  const full = rows.length >= MAX_CUSTOM_FIELDS

  const change = (next: Row[]) => {
    if (!value) setOwnRows(next)
    onChange?.(next.map((r) => ({ label: r.label, value: r.value })))
  }
  const add = () => {
    if (full) return
    const key = value ? rows.length : nextKey.current++
    change([...rows, { key, label: "", value: "" }])
    setFocusKey(key)
  }
  useImperativeHandle(ref, () => ({ add }))

  useEffect(() => {
    if (focusKey === null) return
    document.getElementById(`${id}-${focusKey}-label`)?.focus()
    setFocusKey(null)
  }, [focusKey, id])

  if (rows.length === 0 && !addButton) return post ? <input type="hidden" name="customFields" value="1" /> : null

  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      {post && <input type="hidden" name="customFields" value="1" />}
      {rows.length > 0 && (
        <>
          <legend className="mb-1.5 text-sm font-medium">Custom fields</legend>
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-center gap-x-2 gap-y-2">
            <span className="text-xs text-muted-foreground" aria-hidden>
              Label
            </span>
            <span className="text-xs text-muted-foreground" aria-hidden>
              Value
            </span>
            <span aria-hidden />
            {rows.map((row, i) => {
              const name = row.label.trim() || `custom field ${i + 1}`
              return (
                <div key={row.key} className="contents">
                  <Input
                    id={`${id}-${row.key}-label`}
                    name={post ? "customFieldLabel" : undefined}
                    value={row.label}
                    onChange={(e) => change(rows.map((r) => (r.key === row.key ? { ...r, label: e.target.value } : r)))}
                    maxLength={MAX_CUSTOM_FIELD_LABEL}
                    placeholder={placeholder.label}
                    aria-label={`Custom field ${i + 1} label`}
                    autoComplete="off"
                    readOnly={disabled}
                  />
                  <Input
                    name={post ? "customFieldValue" : undefined}
                    value={row.value}
                    onChange={(e) => change(rows.map((r) => (r.key === row.key ? { ...r, value: e.target.value } : r)))}
                    maxLength={MAX_CUSTOM_FIELD_VALUE}
                    placeholder={placeholder.value}
                    aria-label={`Value of ${name}`}
                    autoComplete="off"
                    readOnly={disabled}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${name}`}
                    disabled={disabled}
                    onClick={() => change(rows.filter((r) => r.key !== row.key))}
                  >
                    <IconX />
                  </Button>
                </div>
              )
            })}
          </div>
        </>
      )}
      {addButton && (
        <div className="flex flex-col items-start gap-1.5">
          <Button type="button" variant="outline" size="sm" disabled={disabled || full} onClick={add}>
            <IconPlus />
            Add custom field
          </Button>
          <p className="text-xs text-muted-foreground">
            {full ? `That's the most one entry can have (${MAX_CUSTOM_FIELDS}).` : hint}
          </p>
        </div>
      )}
    </fieldset>
  )
}

/** An entry's custom fields as its card shows them: "Repository: github.com/you/project", one per line. */
export function CustomFieldLines({ fields, className }: { fields?: CustomField[]; className?: string }) {
  if (!fields?.length) return null
  return (
    <dl className={cn("flex flex-col gap-0.5 text-xs text-muted-foreground", className)}>
      {fields.map((f, i) => (
        <div key={i} className="flex min-w-0 gap-1">
          <dt className="shrink-0 font-semibold">{f.label}:</dt>
          <dd className="min-w-0 wrap-anywhere">{f.value}</dd>
        </div>
      ))}
    </dl>
  )
}
