import { transaction } from "./client.server";
import { getProfile, saveProfile, type Profile } from "./profile.server";
import { ValidationError } from "./validate.server";

// The Resume page edits the profile's basics in place: the contact
// details (name, headline, links) and the summary. Saving contact details with
// no profile yet starts one, which is how a profile is set up by hand.

const CONTACT_FIELDS = ["name", "headline", "location", "email", "website", "linkedin", "github"] as const;

const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value.trim() : "");

// Projects isn't a default section: it starts removed, and the user adds it from "Add section".
const emptyProfile = (): Profile => ({
  name: "",
  skills: [],
  experience: [],
  languages: [],
  projects: [],
  education: [],
  projectsSection: "removed",
});

/** Save the contact details from the page's form, starting the profile if there isn't one. */
export function saveContact(form: FormData): void {
  if (!text(form.get("name"))) throw new ValidationError("Your name is required.");
  transaction(() => {
    const profile = getProfile() ?? emptyProfile();
    for (const field of CONTACT_FIELDS) {
      const value = text(form.get(field));
      if (field === "name") profile.name = value;
      else profile[field] = value || undefined;
    }
    saveProfile(profile);
  });
}

export function saveSummary(form: FormData): void {
  transaction(() => {
    const profile = getProfile();
    if (!profile) throw new ValidationError("Set up your resume first.");
    profile.summary = text(form.get("summary")) || undefined;
    saveProfile(profile);
  });
}
