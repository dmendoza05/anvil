import { useCallback, useRef, useState } from "react"
import { IconFileText, IconFileUpload, IconPaperclip, IconX } from "@tabler/icons-react"

import { cn } from "cn"

import { Button } from "~/components/ui/button"
import { ACCEPTED_FILE_TYPES, MAX_CHAT_FILES, MAX_UPLOAD_BYTES } from "~/lib/import/limits"

const EXTENSIONS = ACCEPTED_FILE_TYPES.split(",")

function accepted(file: File): boolean {
  const name = file.name.toLowerCase()
  return EXTENSIONS.some((ext) => name.endsWith(ext))
}

/** Whether a drag carries files (and not text or a link dragged from the page). */
function hasFiles(e: React.DragEvent): boolean {
  return Array.from(e.dataTransfer.types).includes("Files")
}

/**
 * Files attached to the chat's next message: dropped anywhere on the conversation (`dropProps`)
 * or picked with the paperclip. They're sent with the message, and the server gives Claude
 * their text (PDF, Word .docx, text or Markdown, like a resume upload).
 */
export function useChatAttachments() {
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  // dragenter and dragleave fire for every child the pointer crosses: count them.
  const depth = useRef(0)

  const add = useCallback((list: FileList | File[]) => {
    const incoming = Array.from(list)
    if (incoming.length === 0) return
    setFiles((current) => {
      const next = [...current]
      let problem: string | null = null
      for (const file of incoming) {
        if (!accepted(file)) problem = `${file.name}: attach a PDF, Word (.docx), text or Markdown file.`
        else if (file.size > MAX_UPLOAD_BYTES) problem = `${file.name} is over 5 MB.`
        else if (next.some((f) => f.name === file.name && f.size === file.size)) continue
        else if (next.length >= MAX_CHAT_FILES) problem = `A message can carry at most ${MAX_CHAT_FILES} files.`
        else next.push(file)
      }
      setError(problem)
      return next
    })
  }, [])

  const remove = useCallback((index: number) => {
    setFiles((current) => current.filter((_, i) => i !== index))
    setError(null)
  }, [])

  const clear = useCallback(() => {
    setFiles([])
    setError(null)
  }, [])

  const dropProps = {
    onDragEnter: (e: React.DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth.current++
      setDragging(true)
    },
    onDragOver: (e: React.DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = "copy"
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!hasFiles(e)) return
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setDragging(false)
    },
    onDrop: (e: React.DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth.current = 0
      setDragging(false)
      add(e.dataTransfer.files)
    },
  }

  return { files, error, dragging, add, remove, clear, dropProps }
}

export type ChatAttachments = ReturnType<typeof useChatAttachments>

/** Covers the conversation while files are dragged over it. */
export function DropOverlay({ show }: { show: boolean }) {
  if (!show) return null
  return (
    <div className="pointer-events-none absolute inset-2 z-10 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary bg-background/90 text-center text-sm">
      <IconFileUpload className="size-8 text-primary" aria-hidden />
      <p className="font-medium">Drop to attach</p>
      <p className="text-xs text-muted-foreground">PDF, Word (.docx), text or Markdown, up to 5 MB</p>
    </div>
  )
}

/** The files waiting to go with the next message, each with a button to take it off. */
export function AttachmentChips({ attachments, disabled }: { attachments: ChatAttachments; disabled?: boolean }) {
  const { files, error, remove } = attachments
  if (files.length === 0 && !error) return null
  return (
    <div className="flex flex-col gap-1.5">
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Attached files">
          {files.map((file, i) => (
            <li
              key={`${file.name}-${file.size}`}
              className="flex max-w-full items-center gap-1 rounded-md border bg-muted/50 py-0.5 ps-2 pe-0.5 text-xs"
            >
              <IconFileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 truncate">{file.name}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={disabled}
                aria-label={`Remove ${file.name}`}
                title="Remove"
                onClick={() => remove(i)}
              >
                <IconX />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

/** The paperclip: picks files the way dropping them does, for those who can't drag. */
export function AttachButton({
  attachments,
  disabled,
  className,
}: {
  attachments: ChatAttachments
  disabled?: boolean
  className?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPTED_FILE_TYPES}
        className="hidden"
        tabIndex={-1}
        onChange={(e) => {
          if (e.target.files) attachments.add(e.target.files)
          e.target.value = ""
        }}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={cn("text-muted-foreground", className)}
        disabled={disabled || attachments.files.length >= MAX_CHAT_FILES}
        aria-label="Attach a file"
        title="Attach a file (or drop it on the chat)"
        onClick={() => input.current?.click()}
      >
        <IconPaperclip />
      </Button>
    </>
  )
}

/** The message and its files as the form `/api/chat` takes them (intent=send). */
export function sendForm(fields: Record<string, string>, files: File[]): FormData {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) form.append(key, value)
  for (const file of files) form.append("file", file)
  return form
}
