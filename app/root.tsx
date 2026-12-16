import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from "react-router";

import type { Route } from "./+types/root";
import { AgentChatProvider } from "~/components/app-shell/agent-chat";
import { getAgentSetup, getAvailableAgents } from "~/lib/agents/jobs.server";
import { getCurrentUser } from "~/lib/current-user.server";
import { APP_VERSION } from "~/lib/app-version.server";
import {
  getActiveProfileId,
  getAllowEstimates,
  getChatBubble,
  getChatButtons,
  getLanguage,
  getProfile,
  getTimeZoneSetting,
  listProfiles,
} from "~/lib/db/index.server";
import { LANGUAGE_INFO } from "~/lib/i18n/languages";
import { checkResume, countFindingsByPage } from "~/lib/resume-check";
import { sidebarOpenFromCookie } from "~/lib/sidebar-state";
import { openStateFromCookie } from "~/lib/open-state";
import { themeFromCookieHeader, themeScript } from "~/lib/theme";
import { BootScreen, bootScript } from "~/components/boot-screen";
import "./app.css";

export async function loader({ request }: Route.LoaderArgs) {
  const profile = getProfile();
  return {
    user: getCurrentUser(request),
    /** The profiles (separate workspaces) and which one is open, for the sidebar's switcher. */
    profiles: { activeId: getActiveProfileId(), list: listProfiles().map(({ id, name, label }) => ({ id, name, label: label ?? null })) },
    theme: themeFromCookieHeader(request.headers.get("Cookie")),
    /** False when the sidebar was last collapsed, so the server renders it that way. */
    sidebarOpen: sidebarOpenFromCookie(request.headers.get("Cookie")),
    /** Which collapsible parts were left open or closed, so they render that way. */
    openState: openStateFromCookie(request.headers.get("Cookie")),
    /** Which agents the "Ask Claude" buttons can use: none unless Anvil is open on this computer. */
    agents: await getAvailableAgents(request),
    /** Each agent's setup and on/off switch, for the Settings menu. */
    agentSetup: await getAgentSetup(request),
    /** The interface language (AI agents write in it too). */
    language: getLanguage(),
    /** The timezone dates are shown in. */
    timeZone: getTimeZoneSetting(),
    /** Whether agents may estimate numbers the user hasn't given (Settings → General). */
    allowEstimates: getAllowEstimates(),
    /** Which "Chat with AI" buttons show (Settings → General). */
    chatButtons: getChatButtons(),
    /** When the corner chat button shows, if picked (Settings → General). */
    chatBubble: getChatBubble(),
    /** For "Give feedback": which Anvil this is. */
    version: APP_VERSION,
    /** Whether there's a resume yet: tailoring needs one. */
    hasProfile: profile !== null,
    /**
     * The sections the user added to their resume, for the sidebar's links to
     * their pages. A hidden one keeps its link while it has entries.
     */
    customSections: (profile?.customSections ?? [])
      .filter((s) => !s.hidden || s.entries.length > 0)
      .map(({ id, title }) => ({ id, title })),
    /** Whether the user removed Projects: the sidebar's Add section offers it back. */
    projectsRemoved: profile?.projectsSection === "removed",
    /** Whether the sidebar links to Projects: not once the section is removed, or hidden with nothing in it. */
    projectsLink: !(
      profile?.projectsSection === "removed" ||
      (profile?.projectsSection === "hidden" && profile.projects.length === 0)
    ),
    /** The resume's diagnostics, counted by the page that fixes them, for the sidebar. Rerun after every action. */
    diagnostics: profile ? countFindingsByPage(checkResume(profile)) : {},
  };
}

export const links: Route.LinksFunction = () => [
  { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  // iOS needs a PNG here; it ignores SVG touch icons.
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  // Missing when the root loader failed (error page): fall back to the OS setting.
  const root = useRouteLoaderData<typeof loader>("root");
  const theme = root?.theme ?? "system";
  return (
    <html
      lang={LANGUAGE_INFO[root?.language ?? "en"].tag}
      data-theme={theme}
      className={theme === "dark" ? "dark" : undefined}
      // The head script may add "dark" for the system theme before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        {/* The startup screen waits on JavaScript: without it, never show it. */}
        <noscript>
          <style>{".boot-screen{display:none}"}</style>
        </noscript>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <>
      {/* Above the pages, so the chat (panel, floating and mini chats) keeps its state between them. */}
      <AgentChatProvider>
        <Outlet />
      </AgentChatProvider>
      <BootScreen />
    </>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
