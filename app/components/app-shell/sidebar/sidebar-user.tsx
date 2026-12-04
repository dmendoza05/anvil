import { Link, useRouteLoaderData } from "react-router"
import { IconDeviceLaptop, IconPencil, IconSelector, IconUser } from "@tabler/icons-react"

import { Avatar, AvatarFallback } from "~/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "~/components/ui/sidebar"
import type { loader as rootLoader } from "~/root"

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?"
}

/** The user menu at the bottom of the sidebar. */
export function SidebarUser() {
  const { isMobile } = useSidebar()
  const user = useRouteLoaderData<typeof rootLoader>("root")?.user ?? { kind: "anonymous" as const }

  const name = user.kind === "local" ? "Local user" : user.kind === "profile" ? user.name : "Anvil user"
  const email = user.kind === "profile" ? user.email : null
  const avatar = (
    <Avatar>
      <AvatarFallback>
        {user.kind === "local" ? (
          <IconDeviceLaptop className="size-4" aria-hidden />
        ) : user.kind === "profile" ? (
          initials(user.name)
        ) : (
          <IconUser className="size-4" aria-hidden />
        )}
      </AvatarFallback>
    </Avatar>
  )
  const identity = (
    <div className="grid flex-1 text-left text-sm leading-tight">
      <span className="truncate font-medium">{name}</span>
      {email && <span className="truncate text-xs">{email}</span>}
    </div>
  )

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger render={<SidebarMenuButton size="lg" className="aria-expanded:bg-muted" />}>
            {avatar}
            {identity}
            <IconSelector className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" side={isMobile ? "bottom" : "right"} align="end" sideOffset={4}>
            <DropdownMenuGroup>
              <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                  {avatar}
                  {identity}
                </div>
                {user.kind === "local" && (
                  <p className="px-1 pb-1.5 text-xs text-muted-foreground">Your data stays on this computer.</p>
                )}
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem render={<Link to="/resume" />}>
                <IconUser />
                Your profile
              </DropdownMenuItem>
              <DropdownMenuItem render={<Link to="/resume/edit" />}>
                <IconPencil />
                Edit profile
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
