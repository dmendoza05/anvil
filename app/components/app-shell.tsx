import { Fragment } from "react"
import { Link } from "react-router"

import { AppSidebar } from "~/components/app-sidebar"
import { ClaudeJobStatus } from "~/components/claude-run"
import { ModeToggle } from "~/components/mode-toggle"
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

export type Crumb = { label: string; to?: string }

/** Sidebar + header + breadcrumbs shared by the signed-in pages. */
export function AppShell({
  crumbs,
  children,
}: {
  crumbs: Crumb[]
  children: React.ReactNode
}) {
  return (
    <SidebarProvider>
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
          <div className="ml-auto px-4">
            <ModeToggle />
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
