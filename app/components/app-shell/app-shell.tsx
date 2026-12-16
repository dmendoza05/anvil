import { Fragment } from "react"
import { Link, useRouteLoaderData } from "react-router"

import { AppSidebar } from "~/components/app-shell/sidebar/app-sidebar"
import { AgentChatButton, useRegisterChatShell } from "~/components/app-shell/agent-chat"
import { AgentJobStatus } from "~/components/agent-run"
import { ModeToggle } from "~/components/app-shell/mode-toggle"
import { useTimeZoneSync } from "~/components/app-shell/sidebar/sidebar-preferences"
import { useT } from "~/lib/i18n"
import { Button } from "~/components/ui/button"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "~/components/ui/breadcrumb"
import { Separator } from "~/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "~/components/ui/sidebar"
import { GITHUB_URL } from "~/lib/links"
import { sidebarOpenFromCookie } from "~/lib/sidebar-state"
import type { loader as rootLoader } from "~/root"
import { IconBrandGithub } from "@tabler/icons-react"

export type Crumb = { label: string; to?: string }

/** Sidebar + header + breadcrumbs shared by the signed-in pages. */
export function AppShell({
  crumbs,
  children,
}: {
  crumbs: Crumb[]
  children: React.ReactNode
}) {
  // Each page mounts its own shell, so start from the saved state. The root loader only runs on a
  // full page load; after that, the cookie the sidebar writes on every toggle is the current value.
  useTimeZoneSync()
  // The chat lives at the root (AgentChatProvider) so it survives navigation; it shows while a shell is mounted.
  useRegisterChatShell()
  const t = useT()
  const serverOpen = useRouteLoaderData<typeof rootLoader>("root")?.sidebarOpen ?? true
  const defaultOpen = typeof document === "undefined" ? serverOpen : sidebarOpenFromCookie(document.cookie)

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar />
      {/* The page fills the window: the header stays put and only the content below it scrolls. */}
      <SidebarInset className="h-svh overflow-hidden">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div className="flex min-w-0 items-center gap-2 px-3 sm:px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-vertical:h-4 data-vertical:self-auto"
            />
            <Breadcrumb className="min-w-0">
              <BreadcrumbList className="flex-nowrap">
                {crumbs.map((crumb, i) => {
                  // On phones only the current page shows, so a long trail never widens the header.
                  const last = i === crumbs.length - 1
                  return (
                  <Fragment key={crumb.label}>
                    {i > 0 && <BreadcrumbSeparator className="hidden sm:block" />}
                    <BreadcrumbItem className={last ? "min-w-0" : "hidden shrink-0 sm:inline-flex"}>
                      {crumb.to ? (
                        <BreadcrumbLink render={<Link to={crumb.to} />} className="truncate">
                          {crumb.label}
                        </BreadcrumbLink>
                      ) : (
                        <BreadcrumbPage className="truncate">{crumb.label}</BreadcrumbPage>
                      )}
                    </BreadcrumbItem>
                  </Fragment>
                  )
                })}
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2 px-3 sm:gap-3 sm:px-4">
            <AgentChatButton />
            <ModeToggle />
            <Button
              variant="ghost"
              size="icon-sm"
              nativeButton={false}
              render={<a href={GITHUB_URL} target="_blank" rel="noreferrer" />}
              aria-label={t("shell.github")}
              title={t("shell.github")}
            >
              <IconBrandGithub />
            </Button>
          </div>
        </header>
        {/* A size container, so pages can fit a workspace to the visible height (100cqh). */}
        {/* --shell-pad is the padding, so a page can bleed to the edges with -mx-(--shell-pad). */}
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-(--shell-pad) [--shell-pad:0.75rem] [container-type:size] sm:[--shell-pad:1rem] lg:[--shell-pad:1.5rem]">
          <AgentJobStatus />
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
