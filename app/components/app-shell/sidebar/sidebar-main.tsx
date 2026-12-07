import { Badge } from "~/components/ui/badge"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "~/components/ui/collapsible"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarSeparator,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "~/components/ui/sidebar"
import { IconChevronRight } from "@tabler/icons-react"
import { Fragment } from "react"
import { Link, useLocation } from "react-router"
import { cn } from "cn"
import { useT } from "~/lib/i18n"
import { usePersistentOpen } from "~/lib/open-state"

export function SidebarMain({
  label,
  items,
  footer,
}: {
  /** The group's heading in the sidebar. Not shown when undefined or empty. */
  label?: string
  /** A last item after the links, such as a button (a <SidebarMenuItem>). */
  footer?: React.ReactNode
  items: {
    title: string
    url: string
    icon?: React.ReactNode
    isActive?: boolean
    /** A count shown at the end of the item. */
    badge?: number
    /** Show the badge as something to fix. */
    badgeIssue?: boolean
    /** Draw a line under this item, setting it apart from the ones below. */
    dividerAfter?: boolean
    items?: {
      title: string
      url: string
      /** A count shown as a chip at the end of the sub-item. */
      badge?: number
    }[]
  }[]
}) {
  const t = useT()
  const { pathname } = useLocation()
  const isCurrent = (url: string) => pathname === url || pathname.startsWith(`${url}/`)

  return (
    <SidebarGroup>
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarMenu>
        {items.map((item) => (
          <Fragment key={item.url}>
            {!item.items?.length ? (
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={isCurrent(item.url)}
                  render={<Link to={item.url} />}
                >
                  {item.icon}
                  <span>{item.title}</span>
                </SidebarMenuButton>
                {item.badge !== undefined && (
                  <SidebarMenuBadge
                    className={cn(
                      "bg-sidebar-accent",
                      item.badgeIssue && "bg-destructive/10 text-destructive peer-hover/menu-button:text-destructive peer-data-active/menu-button:text-destructive",
                    )}
                  >
                    {item.badge}
                  </SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            ) : (
              <PersistentCollapsible
                id={`sidebar:${item.url}`}
                defaultOpen={item.isActive || isCurrent(item.url)}
                className="group/collapsible"
                render={<SidebarMenuItem />}
              >
                {/* The label navigates; the chevron opens and closes the sub-list. */}
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={isCurrent(item.url)}
                  render={<Link to={item.url} />}
                >
                  {item.icon}
                  <span>{item.title}</span>
                </SidebarMenuButton>
                <CollapsibleTrigger
                  render={<SidebarMenuAction aria-label={t("nav.showSections", { title: item.title })} />}
                >
                  <IconChevronRight className="transition-transform duration-200 group-data-open/collapsible:rotate-90" />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <SidebarMenuSub>
                    {item.items?.map((subItem) => (
                      <SidebarMenuSubItem key={subItem.url}>
                        <SidebarMenuSubButton render={<Link to={subItem.url} />}>
                          <span className="truncate">{subItem.title}</span>
                          {subItem.badge !== undefined && (
                            <Badge className="ms-auto min-w-5 tabular-nums">{subItem.badge}</Badge>
                          )}
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    ))}
                  </SidebarMenuSub>
                </CollapsibleContent>
              </PersistentCollapsible>
            )}
            {item.dividerAfter && (
              <li role="none">
                <SidebarSeparator className="my-1" />
              </li>
            )}
          </Fragment>
        ))}
        {footer}
      </SidebarMenu>
    </SidebarGroup>
  )
}

/** A sidebar item's sub-list that remembers being opened or closed. */
function PersistentCollapsible({
  id,
  defaultOpen,
  ...props
}: { id: string; defaultOpen: boolean } & Omit<React.ComponentProps<typeof Collapsible>, "open" | "onOpenChange">) {
  const [open, setOpen] = usePersistentOpen(id, defaultOpen)
  return <Collapsible open={open} onOpenChange={setOpen} {...props} />
}
