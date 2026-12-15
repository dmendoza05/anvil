/**
 * Background agent runs for the "Ask Claude" buttons: the run store, the tasks,
 * and who may start one. The agents themselves live next to this file:
 * Claude Code (claude-code.server.ts) and the API providers (providers.server.ts).
 *
 * Only for the local user, and locked down: the server picks the prompt, and
 * each task gets only the Anvil tools it needs (TOOLS). Tailoring and cover
 * letter runs have no update_profile, so they can only save to the
 * application, never change the resume.
 */
import { randomUUID } from "node:crypto";

import { agentsOffFromCookie } from "~/lib/agent-settings";
import {
  COVER_LETTER_SKILL,
  draftBaseLetterPrompt,
  importResumePrompt,
  reviseCoverLetterParagraphPrompt,
  SKILL,
  type ParagraphRevision,
  suggestCoverLetterHintsPrompt,
  tailorResumePrompt,
  writeCoverLetterPrompt,
} from "~/lib/claude-prompts";
import { getCurrentUser } from "~/lib/current-user.server";
import { getAllowEstimates, getLanguage } from "~/lib/db/index.server";
import { DEFAULT_LANGUAGE, LANGUAGE_INFO } from "~/lib/i18n/languages";
import type { AnvilToolName } from "~/lib/anvil-tools.server";
import { getClaudeInstall, runClaudeCode } from "./claude-code.server";
import { isModelId, isProviderId, PROVIDER_IDS, PROVIDERS, type ProviderId } from "./providers";
import { getProviderConfig, runProviderAgent } from "./providers.server";

export type AgentTask =
  | { kind: "import" }
  | { kind: "tailor"; applicationId: number }
  | { kind: "cover-letter"; applicationId: number }
  /** The Cover letter page's base letter, drafted from the achievements and About you. */
  | { kind: "cover-letter-base"; piece?: string; request?: string }
  /** The cover-letter questionnaire's suggestions: runs on its own when the Cover letter tab opens. */
  | { kind: "cover-letter-hints"; applicationId: number }
  /** One paragraph of the letter, rewritten for an issue the user asked about in the editor. */
  | ({ kind: "cover-letter-revise"; applicationId: number } & ParagraphRevision);
export type AgentChoice = { kind: "claude" } | { kind: "provider"; provider: ProviderId; model: string };

export type AgentJob = {
  id: string;
  key: string;
  /** Who's doing the work, for the progress panel: "Claude Code" or the model id. */
  agent: string;
  status: "running" | "done" | "failed";
  /** Short, human labels for what the agent has done so far. */
  steps: string[];
  /** The agent's final message, or why the run failed. */
  result: string | null;
  startedAt: number;
};

/** What a runner reports back while it works. */
export type JobReporter = {
  step: (label: string) => void;
  finish: (status: "done" | "failed", result: string) => void;
  /** Aborted when the run times out. */
  signal: AbortSignal;
};

export const TIMEOUT_MS = 10 * 60 * 1000;
const KEEP_FINISHED_MS = 60 * 60 * 1000;

// Kept on globalThis so dev-server reloads don't lose runs in progress.
const store = ((globalThis as { __anvilAgentJobs?: Map<string, AgentJob> }).__anvilAgentJobs ??= new Map());

export function isLocalUser(request: Request): boolean {
  return getCurrentUser(request).kind === "local";
}

export type AvailableProvider = { id: ProviderId; name: string; defaultModel: string };

export type AgentAvailability = {
  claude: boolean;
  /** The providers that are set up and turned on, in PROVIDER_IDS order. */
  providers: AvailableProvider[];
};

export type AgentState = { ready: boolean; enabled: boolean };

export type AgentSetup = {
  /** Anvil is open on the computer it runs on: the only place agents can run. */
  local: boolean;
  /** Installed (Claude Code) or configured (a key, or Ollama's model), and whether Settings has it turned on. */
  claude: AgentState;
  providers: Record<ProviderId, AgentState>;
};

/** What Settings shows: each agent's setup, whether or not it's turned on. */
export async function getAgentSetup(request: Request): Promise<AgentSetup> {
  const off = agentsOffFromCookie(request.headers.get("Cookie"));
  const local = isLocalUser(request);
  return {
    local,
    claude: { ready: local && (await getClaudeInstall()).installed, enabled: !off.has("claude") },
    providers: Object.fromEntries(
      PROVIDER_IDS.map((id) => [id, { ready: local && getProviderConfig(id) !== null, enabled: !off.has(id) }]),
    ) as Record<ProviderId, AgentState>,
  };
}

/**
 * Which agents this browser may run: none unless Anvil is open on this computer,
 * and none that Settings turned off.
 */
export async function getAvailableAgents(request: Request): Promise<AgentAvailability> {
  if (!isLocalUser(request)) return { claude: false, providers: [] };
  const off = agentsOffFromCookie(request.headers.get("Cookie"));
  const providers: AvailableProvider[] = [];
  for (const id of PROVIDER_IDS) {
    const config = off.has(id) ? null : getProviderConfig(id);
    if (config) providers.push({ id, name: PROVIDERS[id].name, defaultModel: config.defaultModel });
  }
  return { claude: !off.has("claude") && (await getClaudeInstall()).installed, providers };
}

/**
 * Refuses requests made by other websites. A page elsewhere can make your browser
 * POST to localhost, but the browser always says where the request came from.
 */
export function isSameOrigin(request: Request): boolean {
  const site = request.headers.get("Sec-Fetch-Site");
  if (site && site !== "same-origin") return false;
  const origin = request.headers.get("Origin");
  return origin !== null && origin === new URL(request.url).origin;
}

/**
 * The agent a form asked for: agent=<provider id> (openai, ollama…) with an
 * optional model, else Claude Code. Throws a message the user can act on when
 * that agent can't run here.
 */
export async function agentFromForm(form: FormData, request: Request): Promise<AgentChoice> {
  const available = await getAvailableAgents(request);
  const requested = form.get("agent");
  if (isProviderId(requested)) {
    const provider = available.providers.find((p) => p.id === requested);
    if (!provider) throw new AgentUnavailableError(`${PROVIDERS[requested].name} isn't set up.`);
    const model = String(form.get("model") ?? "").trim() || provider.defaultModel;
    if (!isModelId(model)) throw new AgentUnavailableError("That model id doesn't look right.");
    return { kind: "provider", provider: requested, model };
  }
  if (!available.claude) throw new AgentUnavailableError("Claude Code isn't installed.");
  return { kind: "claude" };
}

export class AgentUnavailableError extends Error {}

const HEADLESS_NOTE = [
  "",
  "You are running from a button in the Anvil app, not in a chat: I can't answer questions until you finish.",
  "Don't ask me anything. Where you would ask, make the safe choice (keep what's already there; for a number I haven't given, follow the rule on numbers above instead of asking) and list what you need from me in your final message.",
  "Save your work with the tools before you finish. Keep the final message short: what you changed and what's left for me.",
  "Anvil shows the final message as plain text, so write it without Markdown (no **bold**, no # headings); simple \"- \" lists are fine.",
  "I can't reply to you here: phrase what you need from me as things I can add in Anvil myself.",
].join("\n");

/**
 * The interface language (Settings menu → Language) as an instruction, so agents
 * write in it too; null for English. `who` is whom the agent's own messages go to,
 * `content` what it saves.
 */
export function languageInstruction(
  who: "final message" | "replies",
  content: "resume" | "cover letter" | "suggestions" = "resume",
): string | null {
  const code = getLanguage();
  if (code === DEFAULT_LANGUAGE) return null;
  const language = LANGUAGE_INFO[code].english;
  return [
    content === "cover letter"
      ? `Write the cover letter you save in ${language}, whatever language my answers, my resume or the posting are in.`
      : content === "suggestions"
        ? `Write the suggestions you save (duties, gaps, bullet labels, the career-change chip) in ${language}, whatever language the posting or my resume are in; copy each \`bullet\` exactly as it is.`
        : `Write all resume content you save (headline, summary, bullets, descriptions) in ${language}, translating from the source where it's in another language.`,
    "Keep names of people, companies, schools, products and technologies as they are, and don't change facts while translating.",
    who === "replies" ? `Reply to the user in ${language} too.` : `Write your final message in ${language} too.`,
  ].join(" ");
}

export function promptFor(task: AgentTask): string {
  const base =
    task.kind === "tailor"
      ? tailorResumePrompt(String(task.applicationId), getAllowEstimates())
      : task.kind === "cover-letter"
        ? writeCoverLetterPrompt(String(task.applicationId))
        : task.kind === "cover-letter-hints"
          ? suggestCoverLetterHintsPrompt(String(task.applicationId))
          : task.kind === "cover-letter-revise"
            ? reviseCoverLetterParagraphPrompt(String(task.applicationId), task)
            : task.kind === "cover-letter-base"
              ? draftBaseLetterPrompt(task.piece, task.request)
              : importResumePrompt();
  const language = languageInstruction(
    "final message",
    task.kind === "cover-letter" || task.kind === "cover-letter-revise" || task.kind === "cover-letter-base"
      ? "cover letter"
      : task.kind === "cover-letter-hints"
        ? "suggestions"
        : "resume",
  );
  return [base, HEADLESS_NOTE, ...(language ? ["", language] : [])].join("\n");
}

/** The skill folder a task's instructions point the agent to. */
export function skillFor(task: AgentTask): string {
  return task.kind.startsWith("cover-letter") ? COVER_LETTER_SKILL : SKILL;
}

/** The Anvil tools each run may use; everything else is refused. */
export const TOOLS: Record<AgentTask["kind"], AnvilToolName[]> = {
  import: ["get_resume_import", "get_profile", "update_profile", "finish_resume_import", "check_resume"],
  tailor: ["list_applications", "get_application", "get_profile", "get_skills", "match_job", "check_resume", "save_tailored_resume"],
  "cover-letter": [
    "list_applications",
    "get_application",
    "get_profile",
    "get_skills",
    "match_job",
    "get_cover_letter",
    "check_cover_letter",
    "save_cover_letter",
  ],
  "cover-letter-hints": ["get_application", "get_profile", "get_cover_letter_hints", "save_cover_letter_hints"],
  "cover-letter-base": ["get_base_letter", "get_profile", "save_base_letter_draft"],
  "cover-letter-revise": [
    "get_application",
    "get_profile",
    "get_skills",
    "get_cover_letter",
    "check_cover_letter",
    "revise_cover_letter_paragraph",
  ],
};

const STEP_LABELS: Record<string, string> = {
  get_resume_import: "Reading your uploaded resume",
  get_profile: "Reading your profile",
  get_skills: "Reading your skill ratings",
  update_skill_note: "Saving a skill note",
  update_profile: "Saving your profile",
  finish_resume_import: "Finishing the import",
  check_resume: "Checking the resume",
  find_bullets_missing_numbers: "Finding bullets without numbers",
  analyze_job_posting: "Analyzing the job posting",
  list_applications: "Finding the application",
  get_application: "Reading the job description",
  match_job: "Scoring keyword match",
  save_tailored_resume: "Saving the tailored resume",
  get_cover_letter: "Reading your cover letter answers",
  check_cover_letter: "Checking the cover letter",
  save_cover_letter: "Saving the cover letter",
  get_cover_letter_hints: "Reading the current suggestions",
  save_cover_letter_hints: "Saving the suggestions",
  revise_cover_letter_paragraph: "Saving the paragraph",
  get_base_letter: "Reading your achievements",
  save_base_letter_draft: "Saving the draft",
  update_application: "Updating the application",
  create_application: "Adding the application",
  read_guide: "Reading the writing guide",
  Read: "Reading the writing guide",
};

export function stepLabel(tool: string): string {
  const name = tool.replace(/^mcp__anvil__/, "");
  return STEP_LABELS[name] ?? name.replace(/_/g, " ");
}

function taskKey(task: AgentTask): string {
  return task.kind === "import" || task.kind === "cover-letter-base" ? task.kind : `${task.kind}:${task.applicationId}`;
}

function prune() {
  const now = Date.now();
  for (const [id, job] of store) {
    if (job.status !== "running" && now - job.startedAt > KEEP_FINISHED_MS) store.delete(id);
  }
}

export function getAgentJob(id: string): AgentJob | undefined {
  return store.get(id);
}

/** Whether any run is in progress (switching profiles waits for it). */
export function isAnyAgentJobRunning(): boolean {
  for (const job of store.values()) if (job.status === "running") return true;
  return false;
}

/** The run in progress for this task, with any agent. */
export function findRunningJob(task: AgentTask): AgentJob | undefined {
  const key = taskKey(task);
  for (const job of store.values()) {
    if (job.key === key && job.status === "running") return job;
  }
}

/** The paragraph rewrite running for an application, whichever paragraph it is. */
export function findRevisionJob(applicationId: number): AgentJob | undefined {
  return findRunningJob({ kind: "cover-letter-revise", applicationId, paragraph: 0, issue: "", excerpt: null, answer: null });
}

/** Starts a run, or returns the one already running for the same task (whichever agent it uses). */
export function startAgentJob(task: AgentTask, agent: AgentChoice): AgentJob {
  prune();
  const running = findRunningJob(task);
  if (running) return running;

  const job: AgentJob = {
    id: randomUUID(),
    key: taskKey(task),
    agent: agent.kind === "claude" ? "Claude Code" : agent.model,
    status: "running",
    steps: [],
    result: null,
    startedAt: Date.now(),
  };
  store.set(job.id, job);

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
    finish("failed", `${job.agent} took longer than 10 minutes, so Anvil stopped it. Try again.`);
  }, TIMEOUT_MS);

  function finish(status: "done" | "failed", result: string) {
    if (job.status !== "running") return;
    job.status = status;
    job.result = result;
    clearTimeout(timer);
  }

  const reporter: JobReporter = {
    step: (label) => {
      if (job.status === "running" && job.steps.at(-1) !== label) job.steps.push(label);
    },
    finish,
    signal: controller.signal,
  };

  const run =
    agent.kind === "claude" ? runClaudeCode(task, reporter) : runProviderAgent(task, agent.provider, agent.model, reporter);
  run.catch((error: unknown) => finish("failed", `Something went wrong: ${error instanceof Error ? error.message : String(error)}`));
  return job;
}
