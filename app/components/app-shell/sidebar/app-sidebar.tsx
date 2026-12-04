"use client";

import * as React from "react";
import { Link } from "react-router";

import { AppLogo } from "~/components/app-logo";
import { SidebarMain } from "~/components/app-shell/sidebar/sidebar-main";
import { SidebarSettings } from "~/components/app-shell/sidebar/sidebar-settings";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "~/components/ui/sidebar";
import {
  IconBriefcase,
  IconCode,
  IconFileCv,
  IconLanguage,
  IconLayoutDashboard,
  IconSchool,
  IconTimeline,
  IconTools,
} from "@tabler/icons-react";

const data = {
  navMain: [
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: <IconLayoutDashboard />,
    },
  ],
  applications: [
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
  ],
  /** The master resume's sections, each a link to it on the Master Resume page. */
  forge: [
    {
      title: "Master Resume",
      url: "/resume",
      icon: <IconFileCv />,
      items: [
        { title: "Skills", url: "/resume#skills", icon: <IconTools /> },
        {
          title: "Experience",
          url: "/resume#experience",
          icon: <IconTimeline />,
        },
        { title: "Projects", url: "/resume#projects", icon: <IconCode /> },
        { title: "Education", url: "/resume#education", icon: <IconSchool /> },
        {
          title: "Languages",
          url: "/resume#languages",
          icon: <IconLanguage />,
        },
      ],
    },
  ],
};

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
        <SidebarMain items={data.navMain} />
        <SidebarMain label="Applications"  items={data.applications} />
        <SidebarMain label="The Forge" items={data.forge} />
      </SidebarContent>
      <SidebarFooter>
        <SidebarSettings />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
