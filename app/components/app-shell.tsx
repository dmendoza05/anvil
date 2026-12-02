import { Fragment } from "react"
import { Link, useRouteLoaderData } from "react-router"

import { AppSidebar } from "~/components/app-sidebar"
import { ClaudeJobStatus } from "~/components/claude-run"
import { ModeToggle } from "~/components/mode-toggle"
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
  const serverOpen = useRouteLoaderData<typeof rootLoader>("root")?.sidebarOpen ?? true
  const defaultOpen = typeof document === "undefined" ? serverOpen : sidebarOpenFromCookie(document.cookie)

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar />
      {/* The page fills the window: the header stays put and only the content below it scrolls. */}
      <SidebarInset className="h-svh overflow-hidden">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div className="flex items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-vertical:h-4 data-vertical:self-auto"
            />
            <Breadcrumb>
              <BreadcrumbList>
                {crumbs.map((crumb, i) => (
                  <Fragment key={crumb.label}>
                    {i > 0 && <BreadcrumbSeparator />}
                    <BreadcrumbItem>
                      {crumb.to ? (
                        <BreadcrumbLink render={<Link to={crumb.to} />}>
                          {crumb.label}
                        </BreadcrumbLink>
                      ) : (
                        <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                      )}
                    </BreadcrumbItem>
                  </Fragment>
                ))}
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="ml-auto flex items-center gap-3 px-4">
            <ModeToggle />
            <Button
              variant="ghost"
              size="icon-sm"
              nativeButton={false}
              render={<a href={GITHUB_URL} target="_blank" rel="noreferrer" />}
              aria-label="Anvil on GitHub"
              title="Anvil on GitHub"
            >
              <IconBrandGithub />
            </Button>
          </div>
        </header>
        {/* A size container, so pages can fit a workspace to the visible height (100cqh). */}
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4 [container-type:size]">
          <ClaudeJobStatus />
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
