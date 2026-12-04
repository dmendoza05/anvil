import { Link } from "react-router"
import { IconArrowRight } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"

/** A Master Resume section's button to the page that edits it: "Manage experience →". */
export function ManageButton({ to, section }: { to: string; section: string }) {
  return (
    <Button variant="outline" size="sm" nativeButton={false} render={<Link to={to} />}>
      Manage {section.toLowerCase()}
      <IconArrowRight />
    </Button>
  )
}
