import { useId, useRef, useState } from "react"
import { IconPlus, IconX } from "@tabler/icons-react"
import { cn } from "cn"

import { CustomFieldsInput, type CustomFieldsHandle } from "~/components/custom-fields"
import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import type { CustomEntry } from "~/lib/db/profile.server"
import { fieldValue, OPTIONAL_ENTRY_FIELDS, type OptionalEntryField } from "~/lib/custom-entry-fields"
import { MAX_PROJECT_DESCRIPTION } from "~/lib/resume-limits"

/**
 * The fields of a custom section's entry, for its forms (the section page's
 * and the Resume page's popup): Name and Description always, then the
 * optional fields picked from the "Add field" menu, each with a button to
 * take it off. A field taken off isn't posted, so saving clears it. The
 * menu's last item adds a field the user names themselves (custom fields).
 */
export function CustomEntryFields({
  entry,
  initialFields,
  disabled,
  autoFocus = true,
}: {
  entry?: CustomEntry
  /** The optional fields shown to start with. */
  initialFields: OptionalEntryField[]
  disabled?: boolean
  autoFocus?: boolean
}) {
  const id = useId()
  const custom = useRef<CustomFieldsHandle>(null)
  const [shown, setShown] = useState<OptionalEntryField[]>(initialFields)
  const toggle = (field: OptionalEntryField, on: boolean) =>
    setShown((list) => (on ? [...list, field] : list.filter((f) => f !== field)))
  // In the menu's order, whatever order they were added in.
  const fields = OPTIONAL_ENTRY_FIELDS.filter((f) => shown.includes(f.field))

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor={`${id}-name`}>Name</Label>
          <Input
            id={`${id}-name`}
            name="title"
            required
            maxLength={200}
            defaultValue={entry?.title}
            placeholder="AWS Certified Solutions Architect"
            autoComplete="off"
            autoFocus={autoFocus}
            readOnly={disabled}
          />
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor={`${id}-description`}>Description</Label>
          <Input
            id={`${id}-description`}
            name="description"
            maxLength={MAX_PROJECT_DESCRIPTION}
            defaultValue={entry?.description}
            placeholder="What it is and why it matters for the jobs you want."
            autoComplete="off"
            readOnly={disabled}
          />
          <p className="text-xs text-muted-foreground">One line. Optional.</p>
        </div>

        {fields.map((f) => (
          <div
            key={f.field}
            className={cn("flex flex-col gap-1.5", (f.field === "technologies" || f.field === "url") && "sm:col-span-2")}
          >
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`${id}-${f.field}`}>{f.label}</Label>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={`Remove the ${f.label} field`}
                disabled={disabled}
                onClick={() => toggle(f.field, false)}
              >
                <IconX />
              </Button>
            </div>
            <Input
              id={`${id}-${f.field}`}
              name={f.field}
              type={f.field === "url" ? "url" : "text"}
              maxLength={f.max}
              defaultValue={fieldValue(entry, f.field)}
              placeholder={f.placeholder}
              autoComplete="off"
              readOnly={disabled}
            />
            {f.field === "technologies" && <p className="text-xs text-muted-foreground">Separated by commas.</p>}
          </div>
        ))}
      </div>

      <CustomFieldsInput ref={custom} defaultValue={entry?.customFields} disabled={disabled} addButton={false}
        placeholder={{ label: "Credential ID", value: "ABC-123" }}
      />

      <div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button type="button" variant="outline" size="sm" disabled={disabled} />}
          >
            <IconPlus />
            Add field
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-auto min-w-64">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Fields for this entry</DropdownMenuLabel>
              {OPTIONAL_ENTRY_FIELDS.map((f) => (
              <DropdownMenuCheckboxItem
                key={f.field}
                checked={shown.includes(f.field)}
                onCheckedChange={(checked) => toggle(f.field, checked)}
                className="flex-col items-start gap-0.5"
              >
                <span className="font-medium">{f.label}</span>
                <span className="text-xs text-muted-foreground">{f.hint}</span>
              </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => custom.current?.add()} className="flex-col items-start gap-0.5">
              <span className="font-medium">Custom field</span>
              <span className="text-xs text-muted-foreground">Name it yourself, like Repository or Grade</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
