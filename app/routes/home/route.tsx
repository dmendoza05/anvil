import { Link } from "react-router";
import { IconBrandGithub } from "@tabler/icons-react";
import type { Route } from "./+types/route";
import { AppLogo } from "~/components/app-logo";
import { Button } from "~/components/ui/button";
import { GITHUB_URL } from "~/lib/links";
import { hasAnyUserData } from "~/lib/db/index.server";
import { FarewellDialog } from "./components/farewell-dialog";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Anvil" },
    {
      name: "description",
      content: "Anvil tailors your resume to every job you apply for.",
    },
  ];
}

export function loader() {
  // On a fresh (or just reset) Anvil the button starts onboarding; otherwise it goes straight to the dashboard.
  return { onboarded: hasAnyUserData() };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  return (
    <main className="flex min-h-svh flex-col overflow-x-hidden">
      <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 pt-12 text-center text-white">
        <div className="flex flex-col items-center gap-5">
          <AppLogo className="size-20 drop-shadow-lg [view-transition-name:anvil-logo] sm:size-24" decorative />
          <h1 className="text-5xl font-bold tracking-tight drop-shadow-sm min-[400px]:text-6xl sm:text-8xl">
            Anvil
          </h1>
        </div>
        <Button
          size="lg"
          nativeButton={false}
          render={<Link to={loaderData.onboarded ? "/dashboard" : "/welcome"} viewTransition />}
          className="h-12 max-w-full rounded-full bg-white px-6 text-base whitespace-normal text-[#144a67] hover:bg-white/90"
        >
          Let&apos;s customize your resume
        </Button>
      </div>
      <footer className="flex shrink-0 justify-center p-6">
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full bg-black/20 px-4 py-2 text-sm font-medium text-white/90 ring-1 ring-white/20 backdrop-blur-sm transition-colors hover:bg-black/30 hover:text-white"
        >
          <IconBrandGithub className="size-4" aria-hidden />
          View on GitHub
        </a>
      </footer>
      {/* After Settings → Delete all data: a goodbye, once. */}
      <FarewellDialog />
    </main>
  );
}
