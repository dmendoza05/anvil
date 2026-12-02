"use client"

import * as React from "react"
import { Link } from "react-router"

import { AppLogo } from "~/components/app-logo"
import { NavMain } from "~/components/nav-main"
import { NavUser } from "~/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "~/components/ui/sidebar"
import {
  IconBriefcase,
  IconLayoutDashboard,
  IconUser,
} from "@tabler/icons-react"

const data = {
  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: <IconLayoutDashboard />,
    },
    {
      title: "Job Applications",
      url: "/applications",
      icon: <IconBriefcase />,
      isActive: true,
      items: [
        { title: "Pending", url: "/applications/pending" },
        { title: "Approved", url: "/applications/approved" },
        { title: "Declined", url: "/applications/declined" },
      ],
    },
    {
      title: "Your details",
      url: "/user",
      icon: <IconUser />,
      items: [
        { title: "Skills", url: "/user#skills" },
        { title: "Experience", url: "/user#experience" },
        { title: "Projects", url: "/user#projects" },
        { title: "Education", url: "/user#education" },
        { title: "Languages", url: "/user#languages" },
      ],
    },
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link to="/dashboard" />}>
              {/* size-8! beats the menu button's 16px icon rule, so the logo is 32px expanded and collapsed. */}
              <AppLogo className="size-8! shrink-0" decorative />
              <span className="truncate font-semibold">Anvil</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
