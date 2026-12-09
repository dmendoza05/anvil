"use client";

import * as React from "react";
import { useRouteLoaderData } from "react-router";

import { AddSectionDialog } from "~/components/add-section-dialog";
import { SidebarMain } from "~/components/app-shell/sidebar/sidebar-main";
import { SidebarProfiles } from "~/components/app-shell/sidebar/sidebar-profiles";
import { SidebarSettings } from "~/components/app-shell/sidebar/sidebar-settings";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "~/components/ui/sidebar";
import { useT, type Translator } from "~/lib/i18n";
import type { loader as rootLoader } from "~/root";
import {
  IconBriefcase,
  IconCode,
  IconFileCv, IconMail,
  IconLayoutDashboard,
  IconLayoutList,
  IconPlus,
  IconSchool,
  IconTimeline,
  IconTools,
} from "@tabler/icons-react";

/** The sidebar's links, with their text in the interface language. */
function navigation(t: Translator, customSections: { id: string; title: string }[], projectsLink: boolean) {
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
    /** The resume, where its contact details and summary are edited. */
    resumeOverview: { title: t("nav.resume"), url: "/resume", icon: <IconFileCv /> },
    /** The other document. Below the divider is what both draw from. */
    coverLetter: { title: t("nav.coverLetter"), url: "/cover-letter", icon: <IconMail />, dividerAfter: true },
    /** The resume's sections. Each has its own page for editing it. */
    forge: [
      { title: t("nav.skills"), url: "/skills", icon: <IconTools /> },
      { title: t("nav.experience"), url: "/experience", icon: <IconTimeline /> },
      { title: t("nav.education"), url: "/education", icon: <IconSchool /> },
      // Gone once the user removes the Projects section.
      ...(projectsLink ? [{ title: t("nav.projects"), url: "/projects", icon: <IconCode /> }] : []),
      // The sections the user added, named as they named them.
      ...customSections.map((s) => ({ title: s.title, url: `/sections/${s.id}`, icon: <IconLayoutList /> })),
    ],
  };
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const t = useT();
  const root = useRouteLoaderData<typeof rootLoader>("root");
  const data = navigation(t, root?.customSections ?? [], root?.projectsLink ?? true);
  // Each part of the resume shows how many diagnostics it has (issues and recommendations
  // together), marked as needing a fix when any is an issue.
  const diagnostics = root?.diagnostics ?? {};
  const withBadge = <T extends { url: string }>(item: T) => {
    const counts = diagnostics[item.url];
    const total = counts ? counts.issues + counts.recommendations : 0;
    return total > 0 ? { ...item, badge: total, badgeIssue: counts.issues > 0 } : item;
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarProfiles />
      </SidebarHeader>
      <SidebarContent>
        <SidebarMain items={data.navMain} />
        <SidebarMain label={t("nav.jobApplications")} items={data.applications} />
        <SidebarMain
          label={t("nav.forge")}
          items={[data.resumeOverview, data.coverLetter, ...data.forge].map(withBadge)}
          footer={
            <SidebarMenuItem>
              <AddSectionDialog
                taken={(root?.customSections ?? []).map((s) => s.title)}
                projectsRemoved={root?.projectsRemoved ?? false}
                trigger={({ full, reason }) => (
                  <SidebarMenuButton tooltip={reason ?? t("nav.addSection")} disabled={full} className="text-sidebar-foreground/70">
                    <IconPlus />
                    <span>{t("nav.addSection")}</span>
                  </SidebarMenuButton>
                )}
              />
            </SidebarMenuItem>
          }
        />
      </SidebarContent>
      <SidebarFooter>
        <SidebarSettings />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
