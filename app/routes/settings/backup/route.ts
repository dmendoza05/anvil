import type { Route } from "./+types/route";

import { backupDatabase } from "~/lib/db/index.server";
import { getTimeZone } from "~/lib/db/index.server";
import { localDayKey } from "~/lib/format-date";

/** GET /settings/backup: downloads a copy of the whole database, made while Anvil keeps running. */
export function loader({}: Route.LoaderArgs) {
  const bytes = backupDatabase();
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/vnd.sqlite3",
      "Content-Disposition": `attachment; filename="anvil-backup-${localDayKey(new Date(), getTimeZone())}.sqlite"`,
      "Content-Length": String(bytes.length),
      "Cache-Control": "no-store",
    },
  });
}
