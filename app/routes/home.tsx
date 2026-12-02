import { Link } from "react-router";
import type { Route } from "./+types/home";
import { AppLogo } from "~/components/app-logo";
import { Button } from "~/components/ui/button";
import { ZippyBoulder } from "~/components/shaders/zippy-boulder";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Anvil" },
    {
      name: "description",
      content: "Anvil tailors your resume to every job you apply for.",
    },
  ];
}

export default function Home() {
  return (
    <main className="relative isolate flex min-h-svh items-center justify-center overflow-hidden">
      <ZippyBoulder className="absolute inset-0 -z-10 h-full w-full" />
      <div className="flex flex-col items-center gap-8 px-6 text-center text-white">
        <div className="flex flex-col items-center gap-5">
          <AppLogo className="size-20 drop-shadow-lg sm:size-24" decorative />
          <h1 className="text-6xl font-bold tracking-tight drop-shadow-sm sm:text-8xl">
            Anvil
          </h1>
        </div>
        <Button
          size="lg"
          nativeButton={false}
          render={<Link to="/dashboard" />}
          className="h-12 rounded-full bg-white px-6 text-base text-[#144a67] hover:bg-white/90"
        >
          Let&apos;s customize your resume
        </Button>
      </div>
    </main>
  );
}
