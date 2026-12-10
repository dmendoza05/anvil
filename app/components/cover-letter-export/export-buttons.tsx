import { useState } from "react"
import { IconCheck, IconCopy, IconDownload, IconFileText, IconLoader2 } from "@tabler/icons-react"

import { Button } from "~/components/ui/button"
import { useT } from "~/lib/i18n"
import { letterAsText, letterFileName, saveBlob, type LetterExport } from "~/lib/letter-export"

/**
 * A cover letter's export buttons: copy the letter, download it as .txt, or as a PDF in the
 * business-letter format. Used by an application's letter editor and the Cover letter page's base
 * letter. `company` names the files ("Jane Doe Cover Letter - Acme.pdf").
 */
export function ExportButtons({
  build,
  text,
  name,
  company,
}: {
  build: () => LetterExport
  /** What Copy puts on the clipboard: the letter, greeting to signature. */
  text: string
  name: string
  company: string
}) {
  const t = useT()
  const [pdfState, setPdfState] = useState<"idle" | "busy" | "failed">("idle")
  const [copied, setCopied] = useState(false)

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        aria-label={copied ? t("coverLetter.editor.copied") : t("coverLetter.editor.copyLetter")}
        onClick={async () => {
          await navigator.clipboard.writeText(text.trim())
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
      >
        {copied ? <IconCheck /> : <IconCopy />}
        {copied ? t("coverLetter.editor.copied") : t("coverLetter.editor.copy")}
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() =>
          saveBlob(
            new Blob([letterAsText(build())], { type: "text/plain;charset=utf-8" }),
            letterFileName(name, company, "txt"),
          )
        }
      >
        <IconFileText />
        .txt
      </Button>
      <Button
        size="sm"
        disabled={pdfState === "busy"}
        onClick={async () => {
          setPdfState("busy")
          try {
            const { letterPdfBlob } = await import("./letter-pdf")
            saveBlob(await letterPdfBlob(build()), letterFileName(name, company, "pdf"))
            setPdfState("idle")
          } catch (error) {
            console.error(error)
            setPdfState("failed")
          }
        }}
      >
        {pdfState === "busy" ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
        {pdfState === "failed" ? t("coverLetter.editor.pdfFailed") : t("coverLetter.editor.pdf")}
      </Button>
    </>
  )
}
