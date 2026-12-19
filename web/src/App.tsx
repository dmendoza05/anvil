import { useEffect, useState, type ReactNode } from "react";
import {
  IconArrowRight,
  IconBrandGithub,
  IconBriefcase,
  IconCloudOff,
  IconDatabase,
  IconFileText,
  IconFileUpload,
  IconKey,
  IconLicense,
  IconMessageChatbot,
  IconShieldCheck,
  IconSparkles,
  IconTerminal2,
} from "@tabler/icons-react";
import { Logo } from "./components/logo";
import { HeroBackground } from "./components/hero-background";
import { Section } from "./components/section";
import { Reveal } from "./components/reveal";
import { CodeBlock } from "./components/code-block";
import { ResumeCheckDemo } from "./components/resume-check-demo";
import { MatchScoreDemo } from "./components/match-score-demo";
import { ApplicationDemo } from "./components/application-demo";
import { TemplateDemo } from "./components/template-demo";
import { InstallCommand } from "./components/install-command";
import { GITHUB_URL, INSTALL_COMMANDS } from "./lib";

export function App() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Install />
        <Promises />
        <HowItWorks />
        <Features />
        <AiHelp />
        <GetStarted />
      </main>
      <Footer />
    </>
  );
}

const NAV_LINKS = [
  ["How it works", "#how-it-works"],
  ["Features", "#features"],
  ["AI help", "#ai"],
  ["Get started", "#get-started"],
] as const;

function Nav() {
  // Over the hero the bar is clear with white text; past it, it turns solid.
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > window.innerHeight * 0.75);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        solid ? "border-b border-line bg-page/85 text-ink backdrop-blur-md" : "text-white"
      }`}
    >
      {/* Over the hero, a shade from the top keeps the white text readable on light parts
          of the background. It fades out when the bar turns solid. */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-28 bg-gradient-to-b from-black/55 via-black/25 to-transparent transition-opacity duration-300 ${
          solid ? "opacity-0" : "opacity-100"
        }`}
      />
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
        <a href="#top" className="flex items-center gap-2.5 font-bold tracking-tight">
          <Logo className="size-8" decorative />
          Anvil
        </a>
        <div className="hidden items-center gap-7 text-sm font-medium md:flex">
          {NAV_LINKS.map(([label, href]) => (
            <a
              key={href}
              href={href}
              className={`transition-opacity hover:opacity-100 ${solid ? "opacity-80" : "opacity-90 drop-shadow-sm"}`}
            >
              {label}
            </a>
          ))}
        </div>
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
            solid ? "bg-ink text-on-ink hover:bg-ink/85" : "bg-white/15 ring-1 ring-white/25 backdrop-blur-sm hover:bg-white/25"
          }`}
        >
          <IconBrandGithub className="size-4" aria-hidden />
          GitHub
        </a>
      </nav>
    </header>
  );
}

function Hero() {
  return (
    <section id="top" className="relative isolate flex min-h-svh flex-col overflow-hidden text-white">
      <HeroBackground className="absolute inset-0 -z-10" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-black/20" aria-hidden />
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-8 px-6 pt-24 pb-16 text-center">
        <Logo className="size-20 drop-shadow-lg sm:size-24" decorative />
        <h1 className="text-5xl font-bold tracking-tight drop-shadow-sm sm:text-7xl">
          Tailor your resume to every job you apply for
        </h1>
        <p className="max-w-2xl text-lg text-white/90 drop-shadow-sm sm:text-xl">
          Anvil keeps one resume, reshapes it for each posting, scores how well it matches, and tracks where every
          application stands. It runs on your own computer, free and open source.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <a
            href="#get-started"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-base font-semibold text-navy shadow-lg transition-colors hover:bg-white/90"
          >
            Get started
            <IconArrowRight className="size-4" aria-hidden />
          </a>
          <a
            href="#how-it-works"
            className="inline-flex h-12 items-center rounded-full bg-black/20 px-6 text-base font-medium ring-1 ring-white/25 backdrop-blur-sm transition-colors hover:bg-black/30"
          >
            See how it works
          </a>
        </div>
      </div>
    </section>
  );
}

function Install() {
  return (
    <section aria-labelledby="install-title" className="border-b border-line px-6 py-14">
      <Reveal className="mx-auto flex max-w-3xl flex-col gap-5 text-center">
        <div>
          <h2 id="install-title" className="text-2xl font-bold tracking-tight">
            Install with one command
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-muted">
            Downloads Anvil, installs it and opens it in your browser. Needs Node.js 22.13 or newer and pnpm.
          </p>
        </div>
        <InstallCommand />
        <p className="text-sm text-muted">
          <a href="#get-started" className="font-medium text-primary hover:underline">
            What it does, and how to update
          </a>
        </p>
      </Reveal>
    </section>
  );
}

function Promises() {
  const items: [ReactNode, string, string][] = [
    [<IconCloudOff />, "Runs on your computer", "No cloud service holds your resume."],
    [<IconDatabase />, "One SQLite file", "Everything lives in data/anvil.sqlite. Back it up by copying it."],
    [<IconKey />, "No account, no API key", "Install, run, and start. AI is optional."],
    [<IconLicense />, "Free and open source", "MIT licensed. Read it, change it, keep it."],
  ];
  return (
    <section className="border-b border-line bg-wash/60 px-6 py-12">
      <div className="mx-auto grid max-w-6xl gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(([icon, title, body], i) => (
          <Reveal key={title} delay={i * 80} className="flex gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface text-primary shadow-sm ring-1 ring-line [&>svg]:size-5">
              {icon}
            </span>
            <div>
              <p className="font-semibold">{title}</p>
              <p className="mt-0.5 text-sm text-muted">{body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps: [ReactNode, string, ReactNode][] = [
    [
      <IconFileUpload />,
      "Bring your resume",
      <>Upload a PDF, Word or text file, import a public online resume, or type it in. It becomes your profile: skills, work history, projects, education and languages.</>,
    ],
    [
      <IconBriefcase />,
      "Add the jobs you want",
      <>Paste a posting's link and description. Anvil reads the skills and terms it asks for and tracks the application from saved to offer.</>,
    ],
    [
      <IconFileText />,
      "Tailor and download",
      <>Open a copy of your resume for that job with the matching skills, bullets and projects moved up. Edit it next to a live preview, pick a template and download the PDF.</>,
    ],
  ];
  return (
    <Section
      id="how-it-works"
      eyebrow="How it works"
      title="One resume in, a tailored one for every job out"
      intro="Keep your resume up to date in one place. Anvil makes a copy for each application, so tailoring for one job never changes another."
    >
      <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {steps.map(([icon, title, body], i) => (
          <Reveal key={title} delay={i * 100}>
            <li className="relative h-full rounded-2xl border border-line bg-surface p-6">
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-navy text-lime [&>svg]:size-5">{icon}</span>
                <span className="text-4xl font-bold text-line tabular-nums">{i + 1}</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-muted">{body}</p>
            </li>
          </Reveal>
        ))}
      </ol>
      <Reveal className="mt-14">
        <ApplicationDemo />
        <p className="mt-3 text-center text-sm text-muted">Try the tabs: this is an application's page in Anvil.</p>
      </Reveal>
    </Section>
  );
}

function Features() {
  return (
    <Section
      id="features"
      eyebrow="Features"
      title="Write a stronger resume, then aim it"
      className="bg-wash/60"
    >
      <div className="space-y-20">
        <Feature
          title="A resume check that catches what recruiters notice"
          body={
            <>
              Anvil flags weak verbs like “Responsible for”, pronouns, periods at the end of bullets, numbers written as
              words, bullets without a number, “Current” instead of “Present”, positions without a technologies line, and
              more. The rules come from Harvard Career Services, r/EngineeringResumes and <em>The Tech Resume Inside Out</em>.
            </>
          }
          demo={<ResumeCheckDemo />}
        />
        <Feature
          flip
          title="A keyword match score, computed on your computer"
          body={
            <>
              See the share of a posting's skills and terms your resume also contains, with what you have and what's
              missing. It mirrors how recruiters search an applicant tracking system, but it isn't pass or fail: treat
              a low score as a list of gaps to check, and add a keyword only where it describes your real experience. No
              AI model involved.
            </>
          }
          demo={<MatchScoreDemo />}
        />
        <Feature
          title="Choose a template for each resume"
          body={
            <>
              Pick how each application's resume looks: Classic, Modern, Compact or Serif, all a single column of plain
              text that applicant tracking systems read well. Or go stylized with Sidebar and Columns for a resume you
              hand to a person; Anvil marks them as less ATS-friendly and tells you why. The preview and the PDF switch
              as soon as you pick.
            </>
          }
          demo={<TemplateDemo />}
        />
      </div>
    </Section>
  );
}

function Feature({ title, body, demo, flip = false }: { title: string; body: ReactNode; demo: ReactNode; flip?: boolean }) {
  return (
    <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <Reveal className={flip ? "lg:order-2" : ""}>
        <h3 className="text-2xl font-bold tracking-tight">{title}</h3>
        <p className="mt-4 text-lg text-muted">{body}</p>
      </Reveal>
      <Reveal delay={120}>{demo}</Reveal>
    </div>
  );
}

const SERVICES = ["OpenRouter", "OpenAI", "Anthropic API", "Google Gemini", "xAI Grok", "DeepSeek", "Mistral", "Ollama"];

function AiHelp() {
  return (
    <Section
      id="ai"
      eyebrow="AI help, optional"
      title="Let Claude do the rewriting, without making things up"
      intro="Anvil works on its own. Add AI when you want a hand filling in your profile from an upload, improving your bullets, or rewriting a resume for a job."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Reveal className="lg:col-span-2">
          <div className="h-full rounded-2xl bg-navy p-6 text-white sm:p-8 dark:ring-1 dark:ring-white/10">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-white/10 text-lime">
                <IconTerminal2 className="size-5" aria-hidden />
              </span>
              <h3 className="text-xl font-semibold">Built for Claude Code</h3>
            </div>
            <p className="mt-4 text-white/80">
              Anvil comes with an MCP server, so Claude Code can read your profile and applications and save a resume
              tailored to each job. It uses your existing Claude Code login: no API key. Prefer buttons? <strong className="text-white">Fill in with Claude</strong> and{" "}
              <strong className="text-white">Tailor with Claude</strong> run the same tasks from the app.
            </p>
            <div className="mt-6">
              <CodeBlock
                title="claude"
                code={[
                  "/mcp__anvil__import_resume        # turn an uploaded resume into your profile",
                  "/mcp__anvil__improve_resume       # review and rewrite your profile",
                  "/mcp__anvil__tailor_resume Acme   # tailor your profile to an application",
                ].join("\n")}
              />
            </div>
          </div>
        </Reveal>
        <div className="grid gap-6">
          <Reveal delay={100}>
            <AiCard icon={<IconShieldCheck />} title="Only your facts">
              The AI reorders, selects and rewords what's in your profile. It never invents experience, employers or
              dates, and it asks you for a missing number instead of guessing one.
            </AiCard>
          </Reveal>
          <Reveal delay={180}>
            <AiCard icon={<IconMessageChatbot />} title="Chat about any page">
              <strong className="text-ink">Chat with Claude</strong> opens a conversation about the page you're on, and
              asks you before Claude changes anything.
            </AiCard>
          </Reveal>
        </div>
      </div>
      <Reveal className="mt-6">
        <div className="rounded-2xl border border-line p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <IconSparkles className="size-5 text-primary" aria-hidden />
            <h3 className="font-semibold">No Claude account? Use another model</h3>
          </div>
          <p className="mt-2 text-muted">
            Any model with tool calling runs the same tasks. Paste a key in Settings, or run a model on your computer with
            Ollama so your resume never leaves it.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {SERVICES.map((s) => (
              <span key={s} className="rounded-full bg-wash px-3 py-1 text-sm font-medium">
                {s}
              </span>
            ))}
          </div>
        </div>
      </Reveal>
    </Section>
  );
}

function AiCard({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="h-full rounded-2xl border border-line p-6">
      <span className="grid size-10 place-items-center rounded-lg bg-primary-soft text-primary [&>svg]:size-5">{icon}</span>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm text-muted">{children}</p>
    </div>
  );
}

function GetStarted() {
  return (
    <Section
      id="get-started"
      eyebrow="Get started"
      title="Running in a minute"
      intro={<>You need Node.js 22.13 or newer and pnpm (<code className="rounded bg-wash px-1.5 py-0.5 text-base">npm install -g pnpm</code>). Then one command downloads Anvil, installs it and opens it in your browser.</>}
      className="bg-wash/60"
    >
      <Reveal className="mx-auto flex max-w-2xl flex-col gap-4">
        <CodeBlock
          title="macOS / Linux: terminal"
          code={INSTALL_COMMANDS.unix}
        />
        <CodeBlock
          title="Windows: PowerShell"
          code={INSTALL_COMMANDS.windows}
        />
        <p className="text-center text-sm text-muted">
          Run it again to update. After that, start Anvil with{" "}
          <code className="rounded bg-wash px-1.5 py-0.5">pnpm dev</code> in the{" "}
          <code className="rounded bg-wash px-1.5 py-0.5">Anvil</code> folder.
        </p>
        <div className="mt-4 flex justify-center">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-navy px-6 font-semibold text-white shadow-lg shadow-navy/20 transition-colors hover:bg-navy-deep"
          >
            <IconBrandGithub className="size-5" aria-hidden />
            View Anvil on GitHub
          </a>
        </div>
      </Reveal>
    </Section>
  );
}

function Footer() {
  return (
    <footer className="bg-navy-deep px-6 py-10 text-white/70 dark:border-t dark:border-line">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm sm:flex-row">
        <div className="flex items-center gap-2.5 font-semibold text-white">
          <Logo className="size-7" decorative />
          Anvil
        </div>
        <p className="text-center">
          MIT licensed. Built with React Router, Tailwind CSS, shadcn/ui, SQLite and the Model Context Protocol.
        </p>
        <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-white">
          <IconBrandGithub className="size-4" aria-hidden />
          Source
        </a>
      </div>
    </footer>
  );
}
