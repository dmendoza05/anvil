import { data, redirect } from "react-router";

import {
  addBullet,
  removeProjectsSection,
  restoreProjectsSection,
  setCustomSectionHidden,
  setProjectsHidden,
  moveCustomEntry,
  removeCustomEntry,
  removeCustomSection,
  renameCustomSection,
  saveCustomEntry,
  editProjectDescription,
  editBullet,
  moveBullet,
  moveBulletTo,
  moveEntry,
  removeBullet,
  removeEntry,
  saveBulletNote,
  saveEntry,
  ValidationError,
  type ResumeSection,
} from "~/lib/db/index.server";

export type SectionAction = { ok: true } | { ok: false; error: string };

/**
 * The action behind the Experience, Projects, Education and Languages pages.
 * Takes intent=save (index, or "new" to add, and the entry's fields),
 * intent=remove (index) or intent=move (index, direction). Experience also
 * edits a role's bullets one at a time: intent=add-bullet (index, text),
 * edit-bullet (index, bullet, text), remove-bullet (index, bullet),
 * move-bullet (index, bullet, direction), move-bullet-to (index, bullet, position)
 * and note-bullet (index, bullet, note: the bullet's private context).
 * Projects also edit a project's one-line description in place:
 * intent=edit-description (index, description), and the section itself:
 * intent=hide-section and show-section (whether it prints on the resume;
 * hiding it with no projects removes it) and delete-section (every project,
 * and the section from the Resume page and sidebar). The last two go back to
 * the Resume page when the section is gone.
 */
export async function sectionAction(section: ResumeSection, request: Request) {
  const form = await request.formData();
  try {
    switch (form.get("intent")) {
      case "save":
        saveEntry(section, form.get("index"), form);
        // Adding a project to a removed Projects section brings the section back.
        if (section === "projects" && form.get("index") === "new") restoreProjectsSection();
        break;
      case "remove":
        removeEntry(section, form.get("index"));
        break;
      case "move":
        moveEntry(section, form.get("index"), form.get("direction"));
        break;
      case "hide-section":
      case "show-section":
        if (section !== "projects") return data<SectionAction>({ ok: false, error: "Unknown action." }, { status: 400 });
        if (setProjectsHidden(form.get("intent") === "hide-section") === "removed") return redirect("/resume");
        break;
      case "delete-section":
        if (section !== "projects") return data<SectionAction>({ ok: false, error: "Unknown action." }, { status: 400 });
        removeProjectsSection();
        return redirect("/resume");
      case "add-bullet":
      case "edit-bullet":
      case "remove-bullet":
      case "move-bullet":
      case "move-bullet-to":
      case "note-bullet":
        if (section !== "experience") return data<SectionAction>({ ok: false, error: "Unknown action." }, { status: 400 });
        bulletAction(form);
        break;
      case "edit-description":
        if (section !== "projects") return data<SectionAction>({ ok: false, error: "Unknown action." }, { status: 400 });
        editProjectDescription(form.get("index"), form.get("description"));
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

function bulletAction(form: FormData) {
  const role = form.get("index");
  const bullet = form.get("bullet");
  switch (form.get("intent")) {
    case "add-bullet":
      return addBullet(role, form.get("text"));
    case "edit-bullet":
      return editBullet(role, bullet, form.get("text"));
    case "remove-bullet":
      return removeBullet(role, bullet);
    case "move-bullet":
      return moveBullet(role, bullet, form.get("direction"));
    case "move-bullet-to":
      return moveBulletTo(role, bullet, form.get("position"));
    case "note-bullet":
      return saveBulletNote(role, bullet, form.get("note"));
  }
}

/**
 * The action behind a custom section's page (/sections/<id>): the same
 * intent=save, remove and move for its entries as the other sections, plus
 * intent=rename (title), hide-section and show-section (whether it prints
 * on the resume; hiding it with no entries removes it) and delete-section.
 * Once the section is gone, it goes back to the Resume page.
 */
export async function customSectionAction(id: string, request: Request) {
  const form = await request.formData();
  try {
    switch (form.get("intent")) {
      case "save":
        saveCustomEntry(id, form.get("index"), form);
        break;
      case "remove":
        removeCustomEntry(id, form.get("index"));
        break;
      case "move":
        moveCustomEntry(id, form.get("index"), form.get("direction"));
        break;
      case "rename":
        renameCustomSection(id, form.get("title"));
        break;
      case "hide-section":
      case "show-section":
        if (setCustomSectionHidden(id, form.get("intent") === "hide-section") === "removed") return redirect("/resume");
        break;
      case "delete-section":
        removeCustomSection(id);
        return redirect("/resume");
      default:
        return data<SectionAction>({ ok: false, error: "Unknown action." }, { status: 400 });
    }
    return { ok: true } satisfies SectionAction;
  } catch (error) {
    if (error instanceof ValidationError) return data<SectionAction>({ ok: false, error: error.message }, { status: 400 });
    throw error;
  }
}
