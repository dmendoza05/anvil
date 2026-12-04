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
import { useT, type Translator } from "~/lib/i18n";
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

/** The sidebar's links, with their text in the interface language. */
function navigation(t: Translator) {
  return {
    navMain: [{ title: t("nav.dashboard"), url: "/dashboard", icon: <IconLayoutDashboard /> }],
    applications: [
      {
        title: t("nav.overview"),
        url: "/applications",
        icon: <IconBriefcase />,
        isActive: true,
        items: [
          { title: t("nav.wip"), url: "/applications?status=wip" },
          { title: t("nav.pending"), url: "/applications?status=pending" },
          { title: t("nav.rejected"), url: "/applications?status=rejected" },
          { title: t("nav.archived"), url: "/applications/archived" },
        ],
      },
    ],
    /** The master resume, where its contact details and summary are edited. */
    resumeOverview: { title: t("nav.resume"), url: "/resume", icon: <IconFileCv />, dividerAfter: true },
    /** The master resume's sections. Each has its own page for editing it. */
    forge: [
      { title: t("nav.skills"), url: "/skills", icon: <IconTools /> },
      { title: t("nav.experience"), url: "/experience", icon: <IconTimeline /> },
      { title: t("nav.projects"), url: "/projects", icon: <IconCode /> },
      { title: t("nav.education"), url: "/education", icon: <IconSchool /> },
      { title: t("nav.languages"), url: "/languages", icon: <IconLanguage /> },
    ],
  };
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const t = useT();
  const data = navigation(t);
  // Each part of the resume shows how many diagnostics it has (issues and recommendations
  // together), marked as needing a fix when any is an issue.
  const diagnostics = useRouteLoaderData<typeof rootLoader>("root")?.diagnostics ?? {};
  const withBadge = <T extends { url: string }>(item: T) => {
    const counts = diagnostics[item.url];
    const total = counts ? counts.issues + counts.recommendations : 0;
    return total > 0 ? { ...item, badge: total, badgeIssue: counts.issues > 0 } : item;
  };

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
        <SidebarMain label={t("nav.jobApplications")} items={data.applications} />
        <SidebarMain label={t("nav.forge")} items={[data.resumeOverview, ...data.forge].map(withBadge)} />
      </SidebarContent>
      <SidebarFooter>
        <SidebarSettings />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
