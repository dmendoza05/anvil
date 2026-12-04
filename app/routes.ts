import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("dashboard", "routes/dashboard.tsx"),
  route("applications/new", "routes/applications-new.tsx"),
  route("applications/:id/edit", "routes/applications-edit.tsx"),
  route("applications/:id/resume", "routes/applications-resume.tsx"),
  route("applications/:status?", "routes/applications.tsx"),
  route("user", "routes/user.tsx"),
  route("user/edit", "routes/user-edit.tsx"),
  route("api/claude", "routes/api.claude.ts"),
  route("api/claude/status", "routes/api.claude-status.ts"),
  route("api/claude/login", "routes/api.claude-login.ts"),
  route("api/chat", "routes/api.chat.ts"),
  route("api/openrouter/models", "routes/api.openrouter-models.ts"),
] satisfies RouteConfig;
