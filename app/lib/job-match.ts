import type { Profile } from "~/lib/db/profile.server"

/**
 * Keyword match between a resume and a job description: the share of the
 * posting's skills and terms that the resume also contains.
 *
 * This is how recruiters find candidates in an ATS: they search and filter by
 * keywords, and some systems rank applicants by overlap with the posting
 * (.claude/skills/resume-builder/references/ats-and-keywords.md). Most ATS do
 * not reject anyone automatically, so the score is a guide to which keywords
 * are missing, not a pass or fail.
 *
 * Runs locally with a fixed vocabulary plus the terms in the user's own
 * profile; no AI model or API key is involved.
 */

export type Keyword = {
  /** Display name, e.g. "Node.js". */
  term: string
  /** "required" counts fully, "preferred" (nice-to-have sections) counts half. */
  importance: "required" | "preferred"
  /** How many times the posting mentions it. */
  mentions: number
}

export type MatchedKeyword = Keyword & {
  /** True when the resume names it only in the skills list, not in any role or project. */
  skillsOnly: boolean
}

export type JobMatch = {
  /** 0–100. */
  score: number
  band: "strong" | "good" | "fair" | "low"
  matched: MatchedKeyword[]
  missing: Keyword[]
}

// ---------- vocabulary ----------

type Term = {
  term: string
  /** Other spellings; the term itself is always included. */
  aliases?: string[]
  /** Match case exactly: for names that are also everyday words (REST, Go, Lit). */
  caseSensitive?: boolean
  /**
   * Ignore it as the first word of a line or sentence, where postings put
   * ordinary verbs: "Adjust priorities" isn't the Adjust analytics tool.
   */
  notFirstWord?: boolean
}

const t = (term: string, aliases: string[] = [], caseSensitive = false): Term => ({ term, aliases, caseSensitive })

/** Technologies and practices that show up in software job postings. */
const VOCABULARY: Term[] = [
  // languages
  t("TypeScript", ["TS"]),
  t("JavaScript", ["JS", "ES6", "ECMAScript"]),
  t("Python"),
  t("Java"),
  t("Kotlin"),
  t("Swift"),
  t("Objective-C"),
  t("C#", [".NET C#"]),
  t("C++"),
  t("Go", ["Golang"], true),
  t("Rust"),
  t("Ruby"),
  t("PHP"),
  t("Scala"),
  t("Elixir"),
  t("Dart"),
  t("SQL"),
  t("HTML", ["HTML5"]),
  t("CSS", ["CSS3"]),
  t("Sass", ["SCSS"]),
  t("GraphQL"),
  t("Bash", ["shell scripting"]),

  // frontend
  t("React", ["React.js", "ReactJS"]),
  t("React Native"),
  t("Next.js", ["NextJS"]),
  t("Remix"),
  t("React Router"),
  t("Redux"),
  t("Vue", ["Vue.js", "VueJS"]),
  t("Nuxt", ["Nuxt.js"]),
  t("Angular"),
  t("AngularJS"),
  t("Svelte"),
  t("SvelteKit"),
  t("Lit", [], true),
  t("Web Components"),
  t("Tailwind", ["Tailwind CSS", "TailwindCSS"]),
  t("Storybook"),
  t("Vite"),
  t("Webpack"),
  t("D3.js", ["D3"]),
  t("Chart.js"),
  t("WebGL"),
  t("Three.js"),
  t("Canvas", ["HTML5 Canvas"], true),
  t("Flutter"),
  t("Unity"),
  t("iOS"),
  t("Android"),

  // backend
  t("Node.js", ["Node", "NodeJS"]),
  t("Express", ["Express.js"]),
  t("NestJS"),
  t("Deno"),
  t("Django"),
  t("Flask"),
  t("FastAPI"),
  t("Rails", ["Ruby on Rails"]),
  t("Spring Boot"),
  t(".NET", ["ASP.NET", "dotnet"]),
  t("Laravel"),
  t("REST", ["RESTful", "REST API", "REST APIs"], true),
  t("gRPC"),
  t("WebSockets", ["WebSocket"]),
  t("Microservices", ["microservice"]),
  t("Serverless"),

  // data
  t("PostgreSQL", ["Postgres"]),
  t("MySQL"),
  t("SQLite"),
  t("SQL Server", ["MSSQL"]),
  t("MongoDB", ["Mongo"]),
  t("Redis"),
  t("DynamoDB"),
  t("Elasticsearch", ["OpenSearch"]),
  t("Snowflake"),
  t("BigQuery"),
  t("Kafka"),
  t("RabbitMQ"),
  t("Spark", ["Apache Spark"], true),
  t("Airflow"),
  t("dbt", [], true),
  t("Prisma"),

  // cloud and infrastructure
  t("AWS", ["Amazon Web Services"]),
  t("S3", [], true),
  t("Lambda", ["AWS Lambda"], true),
  t("EC2"),
  t("CloudFront"),
  t("GCP", ["Google Cloud"]),
  t("Azure"),
  t("Cloudflare"),
  t("Vercel"),
  t("Docker"),
  t("Kubernetes", ["k8s"]),
  t("Terraform"),
  t("CI/CD", ["continuous integration", "continuous delivery", "continuous deployment"]),
  t("GitHub Actions"),
  t("GitLab CI", ["GitLab CI/CD"]),
  t("Jenkins"),
  t("Git"),
  t("Linux"),

  // quality and observability
  t("Unit testing", ["unit tests", "unit test"]),
  t("End-to-end testing", ["end-to-end tests", "E2E", "e2e tests"]),
  t("Test-driven development", ["TDD"]),
  t("Jest"),
  t("Vitest"),
  t("Playwright"),
  t("Cypress"),
  t("Testing Library", ["React Testing Library"]),
  t("Selenium"),
  t("Datadog"),
  t("Sentry"),
  t("Grafana"),
  t("Prometheus"),
  t("OpenTelemetry"),
  t("Observability", ["monitoring"]),

  // AI
  t("LLMs", ["LLM", "large language models", "large language model"]),
  t("Generative AI", ["GenAI", "gen AI"]),
  t("Machine learning", ["ML"]),
  t("OpenAI"),
  t("Claude"),
  t("Prompt engineering"),
  t("RAG", ["retrieval-augmented generation"], true),
  t("AI-assisted development", ["AI coding tools", "AI-assisted coding", "Copilot", "Cursor"]),

  // analytics and growth
  t("Google Analytics", ["GA4"]),
  t("Amplitude"),
  t("Mixpanel"),
  t("Segment", [], true),
  t("A/B testing", ["A/B tests", "experimentation", "split testing"]),
  t("SEO"),
  t("Data visualization", ["data visualisation", "dashboards", "dashboard"]),

  // practices
  t("Accessibility", ["a11y", "WCAG", "accessible"]),
  t("Responsive design", ["responsive", "mobile-first"]),
  t("Performance optimization", ["web performance", "Core Web Vitals", "performance tuning"]),
  t("Design systems", ["design system", "component library", "component libraries", "shared UI components"]),
  t("Internationalization", ["i18n", "localization", "localized", "l10n"]),
  t("Security", ["OWASP", "authentication", "OAuth"]),
  t("System design", ["architecture", "architected"]),
  t("Code review", ["code reviews"]),
  t("Mentoring", ["mentor", "mentored", "mentorship", "mentors"]),
  t("Technical leadership", ["tech lead", "team lead", "leadership", "led a"]),
  t("Cross-functional collaboration", ["cross-functional", "product and design", "design and product"]),
  t("Agile", ["Scrum", "Kanban"]),
  t("Figma"),
  t("Payments", ["checkout", "subscription", "subscriptions", "Stripe", "billing"]),
  t("Education technology", ["edtech", "ed-tech", "learning platform", "e-learning"]),
  t("Healthcare", ["HIPAA", "health tech", "healthtech"]),
  t("Fintech", ["financial services"]),
]

// ---------- text matching ----------

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/**
 * A term must stand on its own: "Java" doesn't match "JavaScript", "Go" doesn't
 * match "Google", "JS" doesn't match "Next.js", and "C#" and "Node.js" keep
 * their punctuation. A trailing period is allowed, since a term can end a sentence.
 */
function pattern(alias: string, { caseSensitive = false, notFirstWord = false }: Term) {
  const firstWord = notFirstWord ? "(?<!(?:^|[-*•·.!?:;])\\s*)" : ""
  return new RegExp(
    `${firstWord}(?<![\\p{L}\\p{N}+#.])${escape(alias)}(?![\\p{L}\\p{N}+#]|\\.[\\p{L}\\p{N}])`,
    caseSensitive ? "gmu" : "gimu",
  )
}

/** A term's patterns for the posting, and for the resume (where "first word" doesn't apply). */
type Compiled = { term: string; posting: RegExp[]; resume: RegExp[] }

function compile(term: Term): Compiled {
  const aliases = [term.term, ...(term.aliases ?? [])]
  return {
    term: term.term,
    posting: aliases.map((a) => pattern(a, term)),
    resume: aliases.map((a) => pattern(a, { ...term, notFirstWord: false })),
  }
}

function count(text: string, c: Compiled) {
  return c.posting.reduce((n, re) => n + (text.match(re)?.length ?? 0), 0)
}

/** Whether the resume text names the term. */
function found(text: string, c: Compiled) {
  return c.resume.some((re) => {
    re.lastIndex = 0 // the patterns are global, so test() would resume from the last match
    return re.test(text)
  })
}

/**
 * Terms from the user's own skills and technologies lines, so a niche skill
 * ("Lit", "Snowflake", "Adjust") is recognized in the posting even if the
 * built-in vocabulary doesn't know it. "AWS (S3, CloudFront)" yields three.
 */
function profileTerms(resume: Profile): Term[] {
  const items = [
    ...(resume.skills ?? []).flatMap((g) => g.items),
    ...(resume.experience ?? []).flatMap((e) => e.technologies ?? []),
    ...(resume.projects ?? []).flatMap((p) => p.technologies ?? []),
  ]
  const terms: Term[] = []
  for (const item of items) {
    for (const part of item.split(/[(),]/)) {
      const term = part.trim()
      // Skip blanks and long phrases: they're descriptions, not keywords.
      if (!term || term.split(/\s+/).length > 3) continue
      // Many tool names are also everyday words ("Lit", "Adjust"): match the case as
      // written, and not as the first word of a sentence, where verbs go.
      terms.push({ term, caseSensitive: true, notFirstWord: true })
    }
  }
  return terms
}

/** The built-in vocabulary plus the profile's own terms, without duplicates. */
function vocabularyFor(resume: Profile): Compiled[] {
  const known = VOCABULARY.map(compile)
  const extra: Compiled[] = []
  for (const term of profileTerms(resume)) {
    const c = compile(term)
    // A profile term already covered by a known term ("REST APIs" → REST) isn't added again.
    if ([...known, ...extra].some((k) => found(term.term, k) || found(k.term, c))) continue
    extra.push(c)
  }
  return [...known, ...extra]
}

// ---------- job description ----------

/** A line that marks itself as optional ("GraphQL is a plus"). */
const PREFERRED =
  /\b(nice[- ]to[- ]haves?|preferred|bonus|a plus|desired|ideally|good to have|extra credit|not required)\b/i
/** Section headings: they set the section for the lines below them. */
const PREFERRED_HEADING =
  /^\W*(nice[- ]to[- ]haves?|preferred|bonus|pluses|extra credit|good to have|desired)\b/i
const REQUIRED_HEADING =
  /^\W*(requirements|required|qualifications|minimum qualifications|basic qualifications|must[- ]haves?|what you('ll)? (need|bring)|you have|you bring|responsibilities|what you('ll)? do|about (the role|you)|who you are)\b/i

/**
 * Split the posting into lines and mark the ones in a nice-to-have section, or
 * that say "preferred" or "a plus" themselves. A heading is a short line; it
 * sets the section until the next heading.
 */
function preferredLines(jobDescription: string): { text: string; preferred: boolean }[] {
  let section: "required" | "preferred" = "required"
  return jobDescription.split(/\r?\n/).map((raw) => {
    const text = raw.trim()
    const isHeading = text.length > 0 && text.length <= 60 && !/^[-*•·]/.test(text)
    if (isHeading && PREFERRED_HEADING.test(text)) section = "preferred"
    else if (isHeading && REQUIRED_HEADING.test(text)) section = "required"
    return { text, preferred: section === "preferred" || PREFERRED.test(text) }
  })
}

/** The keywords a posting asks for, most mentioned first. */
export function extractKeywords(jobDescription: string, resume: Profile): Keyword[] {
  const lines = preferredLines(jobDescription)
  const keywords: Keyword[] = []
  for (const c of vocabularyFor(resume)) {
    let required = 0
    let preferred = 0
    for (const line of lines) {
      const n = count(line.text, c)
      if (line.preferred) preferred += n
      else required += n
    }
    if (required + preferred === 0) continue
    keywords.push({ term: c.term, importance: required > 0 ? "required" : "preferred", mentions: required + preferred })
  }
  return keywords.sort((a, b) =>
    a.importance === b.importance ? b.mentions - a.mentions : a.importance === "required" ? -1 : 1,
  )
}

// ---------- resume ----------

function resumeText(resume: Profile) {
  const body = [
    resume.headline,
    resume.summary,
    ...(resume.experience ?? []).flatMap((e) => [e.title, ...e.bullets, (e.technologies ?? []).join(", ")]),
    // Hidden sections don't print, so they don't count.
    ...(resume.projectsSection ? [] : (resume.projects ?? [])).flatMap((p) => [p.name, p.description, (p.technologies ?? []).join(", ")]),
    ...(resume.education ?? []).map((e) => e.degree),
    ...(resume.customSections ?? [])
      .filter((s) => !s.hidden)
      .flatMap((s) => s.entries.flatMap((e) => [e.title, e.subtitle, e.description])),
  ]
  const skills = (resume.skills ?? []).flatMap((g) => [g.label, ...g.items])
  return { body: body.filter(Boolean).join("\n"), skills: skills.join("\n") }
}

/**
 * The technologies a piece of text names: the built-in vocabulary, plus the
 * profile's own terms when there is one. For spotting tool lists in a letter.
 */
export function techTerms(text: string, resume?: Profile | null): string[] {
  const vocabulary = resume ? vocabularyFor(resume) : VOCABULARY.map(compile)
  return vocabulary.filter((c) => count(text, c) > 0).map((c) => c.term)
}

/**
 * The vocabulary terms one line of a posting names, and whether the resume
 * shows each (in a role, project or the skills list). For turning a
 * requirement ("Proficiency in Python, such as Django or Flask") into what's
 * missing from it.
 */
export function termsInLine(line: string, resume: Profile): { term: string; inResume: boolean }[] {
  const { body, skills } = resumeText(resume)
  return vocabularyFor(resume)
    .filter((c) => count(line, c) > 0)
    .map((c) => ({ term: c.term, inResume: found(body, c) || found(skills, c) }))
}

// ---------- score ----------

const WEIGHT = { required: 1, preferred: 0.5 } as const

function band(score: number): JobMatch["band"] {
  if (score >= 80) return "strong"
  if (score >= 60) return "good"
  if (score >= 40) return "fair"
  return "low"
}

/**
 * Score a resume against a job description. Returns null when the posting
 * names none of the known keywords (too short, or not a software role), since
 * a score would mean nothing.
 */
export function matchJob(resume: Profile, jobDescription: string): JobMatch | null {
  const vocabulary = new Map(vocabularyFor(resume).map((c) => [c.term, c]))
  const keywords = extractKeywords(jobDescription, resume)
  if (keywords.length === 0) return null

  const { body, skills } = resumeText(resume)
  const matched: MatchedKeyword[] = []
  const missing: Keyword[] = []
  for (const keyword of keywords) {
    const c = vocabulary.get(keyword.term)!
    const inBody = found(body, c)
    if (inBody || found(skills, c)) matched.push({ ...keyword, skillsOnly: !inBody })
    else missing.push(keyword)
  }

  const total = keywords.reduce((sum, k) => sum + WEIGHT[k.importance], 0)
  const got = matched.reduce((sum, k) => sum + WEIGHT[k.importance], 0)
  const score = Math.round((got / total) * 100)
  return { score, band: band(score), matched, missing }
}

// ---------- tailoring ----------

/**
 * A starting point for a tailored resume: the same facts, reordered so what
 * the posting asks for comes first. Skill groups, the skills in each group,
 * the bullets and technologies in each role, and projects are sorted by how
 * many of the posting's keywords they name (required ones count double).
 * Roles keep their order, since recruiters expect most recent first. Nothing
 * is added or reworded, so the keyword score doesn't change: what changes is
 * what a recruiter sees in the first few seconds.
 */
export function prioritizeForJob(resume: Profile, jobDescription: string): Profile {
  const vocabulary = new Map(vocabularyFor(resume).map((c) => [c.term, c]))
  const keywords = extractKeywords(jobDescription, resume).map((k) => ({
    c: vocabulary.get(k.term)!,
    weight: WEIGHT[k.importance] + Math.min(k.mentions, 5) / 10,
  }))
  if (keywords.length === 0) return resume

  const relevance = (text: string) => keywords.reduce((sum, k) => (found(text, k.c) ? sum + k.weight : sum), 0)
  // Array.prototype.sort is stable, so items that tie keep their original order.
  const byRelevance = <T>(items: T[], text: (item: T) => string) =>
    items
      .map((item) => ({ item, score: relevance(text(item)) }))
      .sort((a, b) => b.score - a.score)
      .map(({ item }) => item)

  return {
    ...resume,
    skills: byRelevance(
      (resume.skills ?? []).map((g) => ({ ...g, items: byRelevance(g.items, (s) => s) })),
      (g) => g.items.join("\n"),
    ),
    experience: (resume.experience ?? []).map((e) => ({
      ...e,
      bullets: byRelevance(e.bullets, (b) => b),
      technologies: e.technologies && byRelevance(e.technologies, (s) => s),
    })),
    projects: byRelevance(
      (resume.projects ?? []).map((p) => ({ ...p, technologies: p.technologies && byRelevance(p.technologies, (s) => s) })),
      (p) => [p.name, p.description, ...(p.technologies ?? [])].filter(Boolean).join("\n"),
    ),
  }
}

export type RankedBullet = {
  text: string
  /** Where it's from: "Senior Engineer, Acme" or "Project: Anvil". */
  source: string
  /** The role's position in the profile (0: the first listed, usually the latest); null for a project. */
  roleIndex: number | null
  /** The posting's keywords it names. */
  terms: string[]
  score: number
}

/**
 * Every role bullet and project description, the ones that name most of the
 * posting's keywords first (required ones count double), for picking a cover
 * letter's strongest match. A bullet with a number gets a small bonus: the
 * letter needs a specific result. Ties keep the resume's order.
 */
export function rankBulletsForJob(resume: Profile, jobDescription: string): RankedBullet[] {
  const vocabulary = new Map(vocabularyFor(resume).map((c) => [c.term, c]))
  const keywords = extractKeywords(jobDescription, resume).map((k) => ({
    term: k.term,
    c: vocabulary.get(k.term)!,
    weight: WEIGHT[k.importance] + Math.min(k.mentions, 5) / 10,
  }))
  const items = [
    ...(resume.experience ?? []).flatMap((e, roleIndex) =>
      e.bullets.map((text) => ({ text, source: `${e.title}, ${e.company}`, roleIndex })),
    ),
    ...(resume.projects ?? [])
      .filter((p) => p.description)
      .map((p) => ({ text: p.description!, source: `Project: ${p.name}`, roleIndex: null })),
  ]
  return items
    .map((item) => {
      const hits = keywords.filter((k) => found(item.text, k.c))
      const score = hits.reduce((sum, k) => sum + k.weight, 0) + (/\d/.test(item.text) ? 0.25 : 0)
      return { ...item, terms: hits.map((k) => k.term), score }
    })
    .sort((a, b) => b.score - a.score)
}
