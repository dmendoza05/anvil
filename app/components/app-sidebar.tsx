"use client"

import * as React from "react"
import { Link } from "react-router"

import { AppLogo } from "~/components/app-logo"
import { NavMain } from "~/components/nav-main"
import { NavSettings } from "~/components/nav-settings"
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
  IconCode,
  IconFileCv,
  IconLanguage,
  IconLayoutDashboard,
  IconSchool,
  IconTimeline,
  IconTools,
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
        { title: "Archived", url: "/applications/archived" },
      ],
    },
    {
      title: "Master Resume",
      url: "/user",
      icon: <IconFileCv />,
    },
  ],
  /** The master resume's sections, each a link to it on the Master Resume page. */
  forge: [
    { title: "Skills", url: "/user#skills", icon: <IconTools /> },
    { title: "Experience", url: "/user#experience", icon: <IconTimeline /> },
    { title: "Projects", url: "/user#projects", icon: <IconCode /> },
    { title: "Education", url: "/user#education", icon: <IconSchool /> },
    { title: "Languages", url: "/user#languages", icon: <IconLanguage /> },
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
        <NavMain label="The Forge" items={data.forge} />
      </SidebarContent>
      <SidebarFooter>
        <NavSettings />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
