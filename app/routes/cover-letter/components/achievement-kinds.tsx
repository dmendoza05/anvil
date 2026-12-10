import { useId, useState } from "react"
import {
  IconAward,
  IconBolt,
  IconChevronDown,
  IconChevronUp,
  IconClockHour4,
  IconCoin,
  IconHeartHandshake,
  IconPigMoney,
  IconRocket,
  IconSchool,
  IconSettingsAutomation,
  IconTrendingUp,
  IconUsersGroup,
} from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import { useT } from "~/lib/i18n"

/**
 * Kinds of achievement, like the work-history wizard's (role-wizard-helpers.tsx), plus two from
 * outside a job. Their labels and examples live in the messages, as sentences rather than bullets.
 */
const KINDS = [
  { kind: "launch", Icon: IconRocket },
  { kind: "revenue", Icon: IconCoin },
  { kind: "costs", Icon: IconPigMoney },
  { kind: "time", Icon: IconSettingsAutomation },
  { kind: "speed", Icon: IconBolt },
  { kind: "growth", Icon: IconTrendingUp },
  { kind: "people", Icon: IconUsersGroup },
  { kind: "process", Icon: IconClockHour4 },
  { kind: "customers", Icon: IconHeartHandshake },
  { kind: "course", Icon: IconSchool },
  { kind: "award", Icon: IconAward },
] as const

type Kind = (typeof KINDS)[number]["kind"]

/**
 * "Not sure what to write?" above the achievement form's "What you did": folded until asked for,
 * then kinds of achievement to pick from. Picking one shows an example of both fields and, when
 * "What you did" is empty or holds only an opener, starts it with the kind's opener (`onStart`). It never replaces
 * what's written.
 */
export function AchievementKinds({ did, onStart }: { did: string; onStart: (text: string) => void }) {
  const t = useT()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<Kind | null>(null)

  const opener = (kind: Kind) => t(`coverLetter.base.kinds.${kind}.start`)
  const pick = (kind: Kind) => {
    setPicked(kind)
    // Empty, or still only an opener we put there: switch it to this kind's.
    const written = did.trim()
    if (!written || KINDS.some((k) => opener(k.kind).trim() === written)) onStart(opener(kind))
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="link"
        size="sm"
        className="self-start px-0"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
      >
        {t("coverLetter.base.kinds.help")}
        {open ? <IconChevronUp /> : <IconChevronDown />}
      </Button>
      {open && (
        <div id={id} className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">{t("coverLetter.base.kinds.pick")}</p>
          <div role="group" aria-label={t("coverLetter.base.kinds.help")} className="flex flex-wrap gap-1.5">
            {KINDS.map(({ kind, Icon }) => (
              <Button
                key={kind}
                type="button"
                size="sm"
                variant={picked === kind ? "secondary" : "outline"}
                aria-pressed={picked === kind}
                onClick={() => pick(kind)}
              >
                <Icon />
                {t(`coverLetter.base.kinds.${kind}.label`)}
              </Button>
            ))}
          </div>
          {picked && (
            <div aria-live="polite" className="flex flex-col gap-0.5 rounded-md bg-muted px-3 py-2 text-sm">
              <p className="font-medium">{t("coverLetter.base.kinds.example")}</p>
              <p>{t(`coverLetter.base.kinds.${picked}.did`)}</p>
              <p className="text-muted-foreground">{t(`coverLetter.base.kinds.${picked}.result`)}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
