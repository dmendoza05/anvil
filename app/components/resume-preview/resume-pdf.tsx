/**
 * The resume as a real PDF, laid out like ResumePreview. Text stays text, so
 * applicant tracking systems can read it. Loaded only when someone downloads
 * (see downloadResumePdf): the PDF library is large and browser-only.
 */
import { Document, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer"

import type { CustomField, Profile } from "~/lib/db/profile.server"
import { skillsLabel } from "~/lib/resume-limits"
import { educationDetails } from "~/lib/education"
import { entryContext } from "~/lib/custom-entry-fields"
import { DEFAULT_RESUME_TEMPLATE, RESUME_TEMPLATE_INFO, RESUME_TEMPLATES, type ResumeTemplate } from "~/lib/resume-templates"

/** A react-pdf style (its types package isn't a direct dependency). */
type Style = Parameters<typeof StyleSheet.create>[0][string]

/** Classic's styles: the other templates change some of them (below). */
const base = {
  page: { paddingVertical: 40, paddingHorizontal: 48, fontFamily: "Helvetica", fontSize: 10, lineHeight: 1.4, color: "#171717" },
  name: { fontSize: 20, lineHeight: 1.2, fontFamily: "Helvetica-Bold", textAlign: "center" },
  headline: { fontSize: 11, textAlign: "center", color: "#404040", marginTop: 4 },
  contacts: { fontSize: 9, textAlign: "center", color: "#525252", marginTop: 4 },
  section: { marginTop: 12 },
  heading: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    // No letter spacing: text extraction (and so ATS parsing) would read "S U M M A R Y".
    textTransform: "uppercase",
    borderBottomWidth: 0.75,
    borderBottomColor: "#d4d4d4",
    paddingBottom: 2,
    marginBottom: 5,
  },
  bold: { fontFamily: "Helvetica-Bold" },
  muted: { color: "#525252" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  date: { fontSize: 9, color: "#525252" },
  role: { marginBottom: 8 },
  bullet: { flexDirection: "row", marginTop: 1.5 },
  dot: { width: 10 },
  bulletText: { flex: 1 },
  tech: { fontSize: 9, color: "#525252", fontFamily: "Helvetica-Oblique", marginTop: 2 },
  // The column layouts (RESUME_TEMPLATE_INFO's layout); unused by the single-column templates.
  /** One contact per line, in a sidebar. */
  contactLine: { fontSize: 9, color: "#334155", marginTop: 2 },
  /** The two columns' row. */
  columns: { flexDirection: "row" },
  aside: {},
  main: {},
  /** The sidebar's shading, behind its column on every page. */
  asideShade: {},
} satisfies Record<string, Style>

type Styles = Record<keyof typeof base, Style>

/** What each template changes from Classic. Keep in step with the preview's THEMES (resume-preview.tsx). */
const OVERRIDES: Record<ResumeTemplate, { [K in keyof typeof base]?: Style }> = {
  classic: {},
  modern: {
    name: { fontSize: 24, textAlign: "left", fontFamily: "Helvetica-Bold", color: "#075985" },
    headline: { fontSize: 12, textAlign: "left", marginTop: 5 },
    contacts: { textAlign: "left", marginTop: 5 },
    section: { marginTop: 15 },
    heading: {
      fontSize: 11,
      textTransform: "none",
      color: "#075985",
      borderBottomWidth: 1.5,
      borderBottomColor: "#bcd3e0",
      marginBottom: 6,
    },
    role: { marginBottom: 10 },
  },
  compact: {
    page: { paddingVertical: 30, paddingHorizontal: 40, fontSize: 9, lineHeight: 1.3 },
    name: { fontSize: 16 },
    headline: { fontSize: 10, marginTop: 2 },
    contacts: { fontSize: 8.5, marginTop: 2 },
    section: { marginTop: 8 },
    heading: { fontSize: 8.5, paddingBottom: 1, marginBottom: 3 },
    date: { fontSize: 8.5 },
    role: { marginBottom: 5 },
    bullet: { marginTop: 1 },
    tech: { fontSize: 8.5, marginTop: 1 },
  },
  serif: {
    page: { fontFamily: "Times-Roman", fontSize: 10.5 },
    name: { fontFamily: "Times-Bold", fontSize: 20 },
    headline: { fontFamily: "Times-Italic", fontSize: 11.5 },
    contacts: { color: "#404040" },
    heading: { fontFamily: "Times-Bold", fontSize: 10.5, color: "#171717", borderBottomColor: "#404040" },
    bold: { fontFamily: "Times-Bold" },
    tech: { fontFamily: "Times-Italic", fontSize: 9.5 },
  },
  sidebar: {
    // The page's own padding is top and bottom only: the columns pad their sides, so the shading reaches the edge.
    page: { paddingVertical: 36, paddingHorizontal: 0, flexDirection: "row" },
    name: { fontSize: 18, textAlign: "left", color: "#0f172a" },
    headline: { fontSize: 10, textAlign: "left", color: "#115e59", marginTop: 3 },
    contacts: { textAlign: "left", marginTop: 8 },
    section: { marginTop: 14 },
    heading: { fontSize: 8.5, color: "#115e59", borderBottomWidth: 0, paddingBottom: 0, marginBottom: 4 },
    aside: { width: "32%", paddingHorizontal: 18 },
    main: { width: "68%", paddingHorizontal: 26, marginTop: -14 },
    asideShade: { position: "absolute", top: 0, bottom: 0, left: 0, width: "32%", backgroundColor: "#f1f5f9" },
  },
  columns: {
    name: { fontSize: 24, textAlign: "left" },
    headline: { fontSize: 12, textAlign: "left", color: "#6d28d9", marginTop: 4 },
    contacts: { textAlign: "left", marginTop: 5, paddingBottom: 10, borderBottomWidth: 3, borderBottomColor: "#6d28d9" },
    heading: {
      fontSize: 10,
      color: "#5b21b6",
      borderBottomWidth: 0,
      paddingBottom: 0,
      marginBottom: 5,
    },
    main: { width: "66%", paddingRight: 14 },
    aside: { width: "34%", paddingLeft: 14, borderLeftWidth: 0.75, borderLeftColor: "#e5e5e5" },
  },
}

const STYLES = Object.fromEntries(
  RESUME_TEMPLATES.map((template) => {
    const merged = Object.fromEntries(
      Object.entries(base).map(([key, style]) => [
        key,
        { ...style, ...OVERRIDES[template][key as keyof typeof base] },
      ]),
    ) as Styles
    return [template, StyleSheet.create(merged)]
  }),
) as Record<ResumeTemplate, Styles>

function Section({ s, title, children }: { s: Styles; title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.heading} minPresenceAhead={30}>
        {title}
      </Text>
      {children}
    </View>
  )
}

function ResumeDocument({ profile, template }: { profile: Profile; template: ResumeTemplate }) {
  const s = STYLES[template]
  const contacts = [
    profile.location,
    profile.email,
    profile.website,
    profile.linkedin,
    profile.github,
    ...(profile.customFields ?? []).map((f) => f.value),
  ].filter(Boolean)
  const education = profile.education ?? []
  const { layout } = RESUME_TEMPLATE_INFO[template]

  // Each part on its own, so a template can place it in either column.
  const header = (
    <>
      <Text style={s.name}>{profile.name}</Text>
      {profile.headline && <Text style={s.headline}>{profile.headline}</Text>}
      {contacts.length > 0 &&
        (layout === "sidebar" ? (
          <View style={s.contacts}>
            {contacts.map((c, i) => (
              <Text key={i} style={s.contactLine}>
                {c}
              </Text>
            ))}
          </View>
        ) : (
          <Text style={s.contacts}>{contacts.join("  |  ")}</Text>
        ))}
    </>
  )
  const summary = (
    <>
      {profile.summary && (
        <Section s={s} title="Summary">
          <Text>{profile.summary}</Text>
        </Section>
      )}
    </>
  )
  const skills = (
    <>
      {profile.skills.length > 0 && (
        <Section s={s} title="Skills">
          {profile.skills.map((group, i) => (
            <Text key={i}>
              <Text style={s.bold}>{group.label}: </Text>
              {group.items.join(", ")}
            </Text>
          ))}
        </Section>
      )}
    </>
  )
  const experience = (
    <>
      {profile.experience.length > 0 && (
        <Section s={s} title="Experience">
          {profile.experience.map((exp, i) => (
            <View key={i} style={s.role}>
              <View style={s.row} wrap={false}>
                <Text>
                  <Text style={s.bold}>{exp.title}</Text>, {exp.company}
                  {exp.location ? <Text style={s.muted}> – {exp.location}</Text> : null}
                </Text>
                {(exp.start || exp.end) && <Text style={s.date}>{[exp.start, exp.end].filter(Boolean).join(" – ")}</Text>}
              </View>
              {exp.bullets.map((b, j) => (
                <View key={j} style={s.bullet} wrap={false}>
                  <Text style={s.dot}>•</Text>
                  <Text style={s.bulletText}>{b}</Text>
                </View>
              ))}
              {exp.technologies && exp.technologies.length > 0 && (
                <Text style={s.tech}>{skillsLabel(exp)}: {exp.technologies.join(", ")}</Text>
              )}
              <CustomFieldTexts s={s} fields={exp.customFields} />
            </View>
          ))}
        </Section>
      )}
    </>
  )
  const projects = (
    <>
      {profile.projects.length > 0 && !profile.projectsSection && (
        <Section s={s} title="Projects">
          {profile.projects.map((project, i) => (
            <View key={i} style={{ marginBottom: 5 }} wrap={false}>
              <Text>
                <Text style={s.bold}>{project.name}</Text>
                {project.url ? <Text style={s.muted}> | {project.url}</Text> : null}
              </Text>
              {project.description && <Text>{project.description}</Text>}
              {project.technologies && project.technologies.length > 0 && (
                <Text style={s.tech}>Technologies: {project.technologies.join(", ")}</Text>
              )}
              <CustomFieldTexts s={s} fields={project.customFields} />
            </View>
          ))}
        </Section>
      )}
    </>
  )
  const custom = (
    <>
      {(profile.customSections ?? [])
        .filter((section) => section.entries.length > 0 && !section.hidden)
        .map((section) => (
          <Section s={s} key={section.id} title={section.title}>
            {section.entries.map((entry, i) => (
              <View key={i} style={{ marginBottom: 5 }} wrap={false}>
                <View style={s.row}>
                  <Text>
                    <Text style={s.bold}>{entry.title}</Text>
                    {entryContext(entry) ? <Text style={s.muted}> – {entryContext(entry)}</Text> : null}
                    {entry.url ? <Text style={s.muted}> | {entry.url}</Text> : null}
                  </Text>
                  {entry.date && <Text style={s.date}>{entry.date}</Text>}
                </View>
                {entry.description && <Text>{entry.description}</Text>}
                {entry.technologies && entry.technologies.length > 0 ? (
                  <Text style={s.tech}>Technologies: {entry.technologies.join(", ")}</Text>
                ) : null}
                <CustomFieldTexts s={s} fields={entry.customFields} />
              </View>
            ))}
          </Section>
        ))}
    </>
  )
  const educationSection = (
    <>
      {education.length > 0 && (
        <Section s={s} title="Education">
          {education.map((ed, i) => (
            <View key={i} wrap={false}>
              <View style={s.row}>
                <Text>
                  <Text style={s.bold}>{ed.degree ?? ed.institution}</Text>
                  {ed.degree ? `, ${ed.institution}` : ""}
                  {ed.location ? <Text style={s.muted}> – {ed.location}</Text> : null}
                </Text>
                {ed.date && <Text style={s.date}>{ed.date}</Text>}
              </View>
              {educationDetails(ed).map((line) => (
                <Text key={line}>{line}</Text>
              ))}
              {ed.customFields?.map((f, j) => (
                <Text key={j}>
                  {f.label}: {f.value}
                </Text>
              ))}
            </View>
          ))}
        </Section>
      )}
    </>
  )

  return (
    <Document title={`${profile.name} – Resume`} author={profile.name}>
      <Page size="LETTER" style={s.page}>
        {layout === "sidebar" ? (
          <>
            <View fixed style={s.asideShade} />
            <View style={s.aside}>
              {header}
              {skills}
              {educationSection}
            </View>
            <View style={s.main}>
              {summary}
              {experience}
              {projects}
              {custom}
            </View>
          </>
        ) : layout === "columns" ? (
          <>
            {header}
            <View style={s.columns}>
              <View style={s.main}>
                {summary}
                {experience}
                {projects}
              </View>
              <View style={s.aside}>
                {skills}
                {educationSection}
                {custom}
              </View>
            </View>
          </>
        ) : (
          <>
            {header}
            {summary}
            {skills}
            {experience}
            {projects}
            {custom}
            {educationSection}
          </>
        )}
      </Page>
    </Document>
  )
}

/** An entry's custom fields, one "Label: value" line each, like its Technologies line. */
function CustomFieldTexts({ s, fields }: { s: Styles; fields?: CustomField[] }) {
  return (
    <>
      {fields?.map((f, i) => (
        <Text key={i} style={s.tech}>
          {f.label}: {f.value}
        </Text>
      ))}
    </>
  )
}

/** Builds the PDF in the browser, in the given template, and saves it as `fileName`. */
export async function saveResumePdf(
  profile: Profile,
  fileName: string,
  template: ResumeTemplate = DEFAULT_RESUME_TEMPLATE,
) {
  const blob = await pdf(<ResumeDocument profile={profile} template={template} />).toBlob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
