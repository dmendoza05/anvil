/**
 * The cover letter as a real PDF, with the same header as the resume PDF
 * (app/components/resume-preview/resume-pdf.tsx) so the two match. Loaded only
 * when someone downloads: the PDF library is large and browser-only.
 */
import { Document, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer"

import type { LetterExport } from "~/lib/letter-export"

const s = StyleSheet.create({
  page: { paddingVertical: 56, paddingHorizontal: 64, fontFamily: "Helvetica", fontSize: 10.5, lineHeight: 1.45, color: "#171717" },
  // The resume's header.
  name: { fontSize: 20, lineHeight: 1.2, fontFamily: "Helvetica-Bold", textAlign: "center" },
  contacts: { fontSize: 9, textAlign: "center", color: "#525252", marginTop: 4 },
  rule: { borderBottomWidth: 0.75, borderBottomColor: "#d4d4d4", marginTop: 10, marginBottom: 24 },
  block: { marginBottom: 14 },
  paragraph: { marginBottom: 11 },
})

function LetterDocument({ letter }: { letter: LetterExport }) {
  return (
    <Document title={`${letter.sender.name} – Cover Letter`} author={letter.sender.name}>
      <Page size="LETTER" style={s.page}>
        <Text style={s.name}>{letter.sender.name}</Text>
        {letter.contacts.length > 0 && <Text style={s.contacts}>{letter.contacts.join("  |  ")}</Text>}
        <View style={s.rule} />

        <Text style={s.block}>{letter.date}</Text>
        {letter.recipient.length > 0 && (
          <View style={s.block}>
            {letter.recipient.map((line, i) => (
              <Text key={i}>{line}</Text>
            ))}
          </View>
        )}

        {letter.paragraphs.map((p, i) => (
          // Lines inside a paragraph (the signature under "Sincerely,") stay as written.
          <Text key={i} style={s.paragraph} orphans={2} widows={2}>
            {p}
          </Text>
        ))}
      </Page>
    </Document>
  )
}

export async function letterPdfBlob(letter: LetterExport): Promise<Blob> {
  return pdf(<LetterDocument letter={letter} />).toBlob()
}
