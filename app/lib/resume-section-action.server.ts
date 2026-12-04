import { data } from "react-router";

import { moveEntry, removeEntry, saveEntry, ValidationError, type ResumeSection } from "~/lib/db/index.server";

export type SectionAction = { ok: true } | { ok: false; error: string };

/**
 * The action behind the Experience, Projects, Education and Languages pages.
 * Takes intent=save (index, or "new" to add, and the entry's fields),
 * intent=remove (index) or intent=move (index, direction).
 */
export async function sectionAction(section: ResumeSection, request: Request) {
  const form = await request.formData();
  try {
    switch (form.get("intent")) {
      case "save":
        saveEntry(section, form.get("index"), form);
        break;
      case "remove":
        removeEntry(section, form.get("index"));
        break;
      case "move":
        moveEntry(section, form.get("index"), form.get("direction"));
        break;
      default:
        return data<SectionAction>({ ok: false, error: "Unknown action." }, { status: 400 });
    }
    return { ok: true } satisfies SectionAction;
  } catch (error) {
    if (error instanceof ValidationError) return data<SectionAction>({ ok: false, error: error.message }, { status: 400 });
    throw error;
  }
}
