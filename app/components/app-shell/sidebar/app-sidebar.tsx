"use client";

import * as React from "react";
import { Link, useRouteLoaderData } from "react-router";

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
import type { loader as rootLoader } from "~/root";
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
      title: "Overview",
      url: "/applications",
      icon: <IconBriefcase />,
      isActive: true,
      items: [
        { title: "Work In Progress", url: "/applications/wip" },
        { title: "Pending", url: "/applications/pending" },
        { title: "Rejected", url: "/applications/rejected" },
        { title: "Archived", url: "/applications/archived" },
      ],
    },
  ],
  /** The master resume. Its diagnostics (Issues, Recommendations) are its sub-items. */
  resumeOverview: { title: "Resume Overview", url: "/resume", icon: <IconFileCv />, dividerAfter: true },
  /** The master resume's sections. Skills has its own page (ratings and explanations); the rest link into the Master Resume page. */
  forge: [
    { title: "Skills", url: "/skills", icon: <IconTools /> },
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
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  // Counts from the master resume's diagnostics; an item shows only when there's something to see.
  const { issues = 0, recommendations = 0 } = useRouteLoaderData<typeof rootLoader>("root")?.diagnostics ?? {};
  const diagnostics = [
    issues > 0 && { title: "Issues", url: "/resume#issues", badge: issues },
    recommendations > 0 && { title: "Recommendations", url: "/resume#recommendations", badge: recommendations },
  ].filter((item) => item !== false);
  // Resume Overview opens to show its diagnostics as sub-items.
  const overview = { ...data.resumeOverview, isActive: true, items: diagnostics };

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
        <SidebarMain label="Job Applications"  items={data.applications} />
        <SidebarMain label="The Forge" items={[overview, ...data.forge]} />
      </SidebarContent>
      <SidebarFooter>
        <SidebarSettings />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
