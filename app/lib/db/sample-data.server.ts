import type { Profile } from "./profile.server";

/**
 * The fictional profile early databases were seeded with. Kept only so
 * migration 2 can recognize and remove an unedited copy. Don't change it.
 */
export const sampleProfile: Profile = {
  name: "Alex Rivera",
  headline: "Software Engineer",
  location: "Anytown, USA",
  email: "alex@example.com",
  website: "example.com",
  summary:
    "Software engineer who builds and maintains web applications. Replace this sample profile with your own details.",
  skills: [
    { label: "Languages", items: ["TypeScript", "JavaScript", "SQL"] },
    { label: "Frameworks", items: ["React", "Node.js"] },
  ],
  experience: [
    {
      company: "Example Corp",
      title: "Software Engineer",
      start: "2021",
      end: "Present",
      bullets: [
        "Built and shipped customer-facing features in React and TypeScript.",
        "Wrote unit and end-to-end tests and reviewed pull requests.",
      ],
    },
  ],
  languages: ["English"],
  projects: [
    {
      name: "Side Project",
      description: "A small app built to learn a new framework.",
    },
  ],
};
