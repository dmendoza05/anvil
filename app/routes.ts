import { type RouteConfig, index, layout, route } from "@react-router/dev/routes";

/**
 * Each route lives in its own folder under routes/, shaped like its URL: the
 * folder's route.tsx is the page, components/ holds components only that page
 * (and its sub-routes) use, and sub-routes are sub-folders. Components shared
 * across pages stay in app/components/.
 */
export default [
  // The landing page and onboarding share one shader background (it doesn't reload between them).
  layout("routes/landing/layout.tsx", [
    index("routes/home/route.tsx"),
    route("welcome", "routes/welcome/route.tsx"),
  ]),
  route("dashboard", "routes/dashboard/route.tsx"),
  route("applications/new", "routes/applications/new/route.tsx"),
  route("applications/:id/edit", "routes/applications/edit/route.tsx"),
  route("applications/:id/resume", "routes/applications/resume/route.tsx"),
  route("applications/:status?", "routes/applications/route.tsx"),
  route("resume", "routes/resume/route.tsx"),
  route("cover-letter", "routes/cover-letter/route.tsx"),
  route("skills", "routes/skills/route.tsx"),
  route("experience", "routes/experience/route.tsx"),
  route("projects", "routes/projects/route.tsx"),
  route("education", "routes/education/route.tsx"),
  route("sections/:id", "routes/sections/route.tsx"),
  route("settings", "routes/settings/route.tsx"),
  route("settings/backup", "routes/settings/backup/route.ts"),
  route("api/claude", "routes/api/claude/route.ts"),
  route("api/claude/status", "routes/api/claude/status/route.ts"),
  route("api/claude/login", "routes/api/claude/login/route.ts"),
  route("api/chat", "routes/api/chat/route.ts"),
  route("api/models/:provider", "routes/api/models/route.ts"),
  route("api/reword-bullet", "routes/api/reword-bullet/route.ts"),
  route("api/describe-voice", "routes/api/describe-voice/route.ts"),
  route("api/role-chat", "routes/api/role-chat/route.ts"),
  route("api/preferences", "routes/api/preferences/route.ts"),
  route("api/profiles", "routes/api/profiles/route.ts"),
] satisfies RouteConfig;
