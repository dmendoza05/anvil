import { data } from "react-router";
import type { Route } from "./+types/route";

import { isSameOrigin } from "~/lib/agents/jobs.server";
import { setAllowEstimates, setChatBubble, setChatButtons, setDetectedTimeZone, setLanguage, setStatusLayout, setTimeZone } from "~/lib/db/index.server";
import { isListLayout } from "~/lib/application-list";
import { isChatBubble, isChatButtons } from "~/lib/chat-buttons";
import { isLanguage } from "~/lib/i18n/languages";
import { isTimeZone } from "~/lib/locale";

/**
 * POST /api/preferences: the interface language (Settings menu) and the
 * timezone (Settings page).
 * - intent=timezone, zone=<IANA zone> or zone=auto to follow the browser
 * - intent=detected-timezone, zone=<the browser's zone>, sent in auto mode
 * - intent=language, language=<en, es, fr, zh or ja>
 * - intent=estimates, allow=on|off: whether agents may estimate numbers
 * - intent=chat-buttons, buttons=both|header|corner: which "Chat with Claude" buttons show
 * - intent=chat-bubble, bubble=always|chat|activity: when the corner chat button shows
 * - intent=status-layout, layout=list|grid: the layout status pages open in
 */
export async function action({ request }: Route.ActionArgs) {
  if (!isSameOrigin(request)) throw data("Forbidden", { status: 403 });
  const form = await request.formData();
  const intent = form.get("intent");
  const zone = form.get("zone");

  switch (intent) {
    case "timezone":
      if (zone === "auto") setTimeZone(null);
      else if (isTimeZone(zone)) setTimeZone(zone);
      else throw data("Unknown timezone", { status: 400 });
      return { ok: true };
    case "detected-timezone":
      if (!isTimeZone(zone)) throw data("Unknown timezone", { status: 400 });
      setDetectedTimeZone(zone);
      return { ok: true };
    case "language": {
      const language = form.get("language");
      if (!isLanguage(language)) throw data("Unknown language", { status: 400 });
      setLanguage(language);
      return { ok: true };
    }
    case "estimates": {
      const allow = form.get("allow");
      if (allow !== "on" && allow !== "off") throw data("Expected on or off", { status: 400 });
      setAllowEstimates(allow === "on");
      return { ok: true };
    }
    case "chat-buttons": {
      const buttons = form.get("buttons");
      if (!isChatButtons(buttons)) throw data("Expected both, header or corner", { status: 400 });
      setChatButtons(buttons);
      return { ok: true };
    }
    case "chat-bubble": {
      const bubble = form.get("bubble");
      if (!isChatBubble(bubble)) throw data("Expected always, chat or activity", { status: 400 });
      setChatBubble(bubble);
      return { ok: true };
    }
    case "status-layout": {
      const layout = form.get("layout");
      if (!isListLayout(layout)) throw data("Expected list or grid", { status: 400 });
      setStatusLayout(layout);
      return { ok: true };
    }
    default:
      throw data("Unknown intent", { status: 400 });
  }
}
