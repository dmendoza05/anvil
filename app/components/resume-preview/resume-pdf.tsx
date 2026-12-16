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

const s = StyleSheet.create({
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
})

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.heading} minPresenceAhead={30}>
        {title}
      </Text>
      {children}
    </View>
  )
}

function ResumeDocument({ profile }: { profile: Profile }) {
  const contacts = [
    profile.location,
    profile.email,
    profile.website,
    profile.linkedin,
    profile.github,
    ...(profile.customFields ?? []).map((f) => f.value),
  ].filter(Boolean)
  const education = profile.education ?? []

  return (
    <Document title={`${profile.name} – Resume`} author={profile.name}>
      <Page size="LETTER" style={s.page}>
        <Text style={s.name}>{profile.name}</Text>
        {profile.headline && <Text style={s.headline}>{profile.headline}</Text>}
        {contacts.length > 0 && <Text style={s.contacts}>{contacts.join("  |  ")}</Text>}

        {profile.summary && (
          <Section title="Summary">
            <Text>{profile.summary}</Text>
          </Section>
        )}

        {profile.skills.length > 0 && (
          <Section title="Skills">
            {profile.skills.map((group, i) => (
              <Text key={i}>
                <Text style={s.bold}>{group.label}: </Text>
                {group.items.join(", ")}
              </Text>
            ))}
          </Section>
        )}

        {profile.experience.length > 0 && (
          <Section title="Experience">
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
                <CustomFieldTexts fields={exp.customFields} />
              </View>
            ))}
          </Section>
        )}

        {profile.projects.length > 0 && !profile.projectsSection && (
          <Section title="Projects">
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
                <CustomFieldTexts fields={project.customFields} />
              </View>
            ))}
          </Section>
        )}

        {(profile.customSections ?? [])
          .filter((section) => section.entries.length > 0 && !section.hidden)
          .map((section) => (
            <Section key={section.id} title={section.title}>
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
                  <CustomFieldTexts fields={entry.customFields} />
                </View>
              ))}
            </Section>
          ))}

        {education.length > 0 && (
          <Section title="Education">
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
      </Page>
    </Document>
  )
}

/** An entry's custom fields, one "Label: value" line each, like its Technologies line. */
function CustomFieldTexts({ fields }: { fields?: CustomField[] }) {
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

/** Builds the PDF in the browser and saves it as `fileName`. */
export async function saveResumePdf(profile: Profile, fileName: string) {
  const blob = await pdf(<ResumeDocument profile={profile} />).toBlob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = fileName
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
