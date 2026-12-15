/** Text with each [blank] greyed, in the base letter and the Cover letter tab's preview. */
export function WithBlanks({ text }: { text: string }) {
  return text.split(/(\[[^\]\n]{1,80}\])/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="text-neutral-500">
        {part}
      </span>
    ) : (
      part
    ),
  )
}
