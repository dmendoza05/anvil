import { CollapsibleSection } from "~/routes/resume/components/collapsible-section"
import type { Profile } from "~/lib/db/profile.server"

const FIELDS = [
  ["Location", "location"],
  ["Email", "email"],
  ["Website", "website"],
  ["LinkedIn", "linkedin"],
  ["GitHub", "github"],
] as const

/** The master resume's name, headline and contact details, in a collapsible section. */
export function ContactSection({ profile, actions }: { profile: Profile; actions?: React.ReactNode }) {
  const fields = FIELDS.filter(([, key]) => profile[key])

  return (
    <CollapsibleSection id="contact" title="Contact Information" actions={actions}>
      <div className="flex flex-col gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-semibold">{profile.name}</p>
          {profile.headline && <p className="text-muted-foreground">{profile.headline}</p>}
        </div>
        {fields.length > 0 && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            {fields.map(([label, key]) => (
              <div key={key} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="min-w-0 wrap-anywhere">{profile[key]}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </CollapsibleSection>
  )
}
